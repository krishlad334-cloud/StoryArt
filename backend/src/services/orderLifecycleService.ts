import { Types } from 'mongoose';
import { Auction } from '../models/Auction';
import { FulfillmentStatus, IOrder, Order } from '../models/Order';
import { Payment } from '../models/Payment';
import { User } from '../models/User';
import { AppError } from '../utils/AppError';
import { releaseDigitalDownloadsForOrder } from './digitalGrantService';
import { finalizeOrderStock, releaseOrderStock } from './inventoryService';
import { dispatchNotification } from './notificationService';
import { env } from '../config/env';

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
  const order = await Order.findById(params.orderId);
  if (!order) {
    throw new AppError('Order not found', 404, 'ORDER_NOT_FOUND');
  }

  const wasAlreadyPaid = order.paymentStatus === 'paid';

  order.paymentStatus = 'paid';
  if (params.paymentId) {
    order.paymentRef = new Types.ObjectId(params.paymentId);
  }

  if (order.fulfillmentStatus === 'order_placed') {
    order.fulfillmentStatus = order.orderType === 'digital' ? 'delivered' : 'payment_confirmed';
    order.statusHistory.push({
      status: order.fulfillmentStatus,
      note: 'Payment verified and confirmed',
      updatedBy: params.actorId ? new Types.ObjectId(params.actorId) : undefined,
      timestamp: new Date(),
    });
  }

  await order.save();

  // Finalize reserved stock idempotently
  await finalizeOrderStock(order, params.actorId);

  // Release digital downloads strictly after verified payment
  await releaseDigitalDownloadsForOrder(order);

  // If this order settles an auction, mark the auction completed
  if (order.orderType === 'auction' && order.auctionRef) {
    await Auction.findByIdAndUpdate(order.auctionRef, {
      $set: {
        status: 'completed',
        paymentStatus: 'paid',
        paymentOrder: order._id,
      },
    });
  }

  if (!wasAlreadyPaid && order.user) {
    const user = await User.findById(order.user).select('email name');
    if (user) {
      await dispatchNotification({
        userId: user._id,
        type: 'payment',
        title: `Payment Confirmed — ${order.orderNumber}`,
        message: `Your payment of ₹${order.pricing.grandTotal.toLocaleString('en-IN')} has been verified.`,
        link: `/account/orders/${order._id}`,
        emailTo: user.email,
        emailSubject: `Order Confirmed — ${order.orderNumber}`,
        emailBodyHtml: `<p>Hi ${user.name}, thank you for collecting with STORY ART. Your order <strong>${order.orderNumber}</strong> (₹${order.pricing.grandTotal.toLocaleString('en-IN')}) is confirmed.</p>`,
        ctaLabel: 'View Order Details',
        ctaUrl: `${env.frontendUrl}/account/orders/${order._id}`,
      });
    }
  }

  return (await Order.findById(order._id)) || order;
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
    await releaseOrderStock(
      order,
      'release',
      `Stock reservation expired for unpaid order ${order.orderNumber}`
    );
    order.paymentStatus = 'failed';
    order.fulfillmentStatus = 'cancelled';
    order.cancellationReason = 'Payment reservation window expired';
    order.statusHistory.push({
      status: 'cancelled',
      note: 'Order auto-cancelled after unpaid reservation timeout',
      timestamp: now,
    });
    await order.save();

    await Payment.updateMany(
      { order: order._id, status: 'created' },
      { $set: { status: 'failed', failureReason: 'Reservation expired' } }
    );
    releasedCount++;
  }

  return releasedCount;
};
