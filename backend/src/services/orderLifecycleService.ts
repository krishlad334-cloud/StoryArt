import { Types } from 'mongoose';
import { env } from '../config/env';
import { Auction } from '../models/Auction';
import { FulfillmentStatus, IOrder, Order } from '../models/Order';
import { Payment } from '../models/Payment';
import { AppError } from '../utils/AppError';
import { releaseCouponUsageForOrder } from './couponService';
import { releaseDigitalDownloadsForOrder } from './digitalGrantService';
import { finalizeOrderStock, releaseOrderStock } from './inventoryService';
import { dispatchOrderConfirmationWithInvoice } from './orderInvoiceService';

const ALLOWED_STATUS_TRANSITIONS: Record<FulfillmentStatus, FulfillmentStatus[]> = {
  order_placed: ['payment_confirmed', 'processing', 'cancelled'],
  payment_confirmed: ['processing', 'packed', 'cancelled'],
  processing: ['packed', 'shipped', 'cancelled'],
  packed: ['shipped', 'cancelled'],
  shipped: ['out_for_delivery', 'delivered', 'return_requested'],
  out_for_delivery: ['delivered', 'return_requested'],
  delivered: ['return_requested'],
  return_requested: ['returned', 'refund_initiated'],
  returned: ['refund_initiated', 'refunded'],
  refund_initiated: ['refunded'],
  refunded: [],
  cancelled: ['refund_initiated', 'refunded'],
};

export const assertValidOrderStatusTransition = (
  current: FulfillmentStatus,
  next: FulfillmentStatus
): void => {
  if (current === next) return;
  const allowed = ALLOWED_STATUS_TRANSITIONS[current] || [];
  if (!allowed.includes(next)) {
    throw new AppError(
      `Invalid fulfillment status transition from "${current}" to "${next}"`,
      400,
      'INVALID_STATUS_TRANSITION'
    );
  }
};

export const confirmPaidOrder = async (params: {
  orderId: Types.ObjectId | string;
  paymentId?: Types.ObjectId | string;
  gatewayPaymentId?: string;
  actorId?: Types.ObjectId | string;
}): Promise<IOrder> => {
  const claimedPaid = await Order.findOneAndUpdate(
    { _id: params.orderId, paymentStatus: { $ne: 'paid' } },
    {
      $set: {
        paymentStatus: 'paid',
        ...(params.paymentId ? { paymentRef: new Types.ObjectId(params.paymentId) } : {}),
      },
    },
    { new: true }
  );

  const order = claimedPaid || (await Order.findById(params.orderId));
  if (!order) {
    throw new AppError('Order not found', 404, 'ORDER_NOT_FOUND');
  }

  const nextFulfillmentStatus: FulfillmentStatus =
    order.orderType === 'digital' ? 'delivered' : 'payment_confirmed';

  const advanced = await Order.findOneAndUpdate(
    { _id: order._id, fulfillmentStatus: 'order_placed' },
    {
      $set: { fulfillmentStatus: nextFulfillmentStatus },
      $push: {
        statusHistory: {
          status: nextFulfillmentStatus,
          note: 'Payment verified and confirmed',
          updatedBy: params.actorId ? new Types.ObjectId(params.actorId) : undefined,
          timestamp: new Date(),
        },
      },
    },
    { new: true }
  );

  const workingOrder = advanced || order;

  // Finalize reserved stock idempotently
  await finalizeOrderStock(workingOrder, params.actorId);

  // Release digital downloads strictly after verified payment
  await releaseDigitalDownloadsForOrder(workingOrder);

  // If this order settles an auction, mark the auction completed
  if (workingOrder.orderType === 'auction' && workingOrder.auctionRef) {
    await Auction.findByIdAndUpdate(workingOrder.auctionRef, {
      $set: {
        status: 'completed',
        paymentStatus: 'paid',
        paymentOrder: workingOrder._id,
      },
    });
  }

  if (claimedPaid) {
    const invoiceTask = dispatchOrderConfirmationWithInvoice(workingOrder._id, {
      trigger: 'payment_confirmed',
    }).catch((err) => {
      console.error('[Order] Background paid invoice dispatch error:', err);
    });
    if (env.isTest) {
      await invoiceTask;
    }
  }

  return (await Order.findById(workingOrder._id)) || workingOrder;
};

export const releaseExpiredOrderReservations = async (): Promise<number> => {
  const now = new Date();
  const expiredOrders = await Order.find({
    paymentMethod: 'razorpay',
    paymentStatus: 'pending',
    inventoryReserved: true,
    reservationExpiresAt: { $lte: now },
    fulfillmentStatus: 'order_placed',
  });

  let releasedCount = 0;
  for (const order of expiredOrders) {
    const cancelled = await Order.findOneAndUpdate(
      { _id: order._id, fulfillmentStatus: 'order_placed', paymentStatus: 'pending' },
      {
        $set: {
          paymentStatus: 'failed',
          fulfillmentStatus: 'cancelled',
          cancellationReason: 'Payment reservation window expired',
        },
        $push: {
          statusHistory: {
            status: 'cancelled',
            note: 'Order auto-cancelled after unpaid reservation timeout',
            timestamp: now,
          },
        },
      },
      { new: true }
    );
    if (!cancelled) continue;

    await releaseOrderStock(
      cancelled,
      'release',
      `Stock reservation expired for unpaid order ${cancelled.orderNumber}`
    );
    if (cancelled.pricing?.couponCode) {
      await releaseCouponUsageForOrder(cancelled._id, cancelled.pricing.couponCode);
    }

    await Payment.updateMany(
      { order: cancelled._id, status: 'created' },
      { $set: { status: 'failed', failureReason: 'Reservation expired' } }
    );
    releasedCount++;
  }

  return releasedCount;
};
