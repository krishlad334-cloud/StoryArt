import crypto from 'crypto';
import { Router, Request } from 'express';
import { Types } from 'mongoose';
import { z } from 'zod';
import { authenticate, AuthenticatedRequest, optionalAuth } from '../../middlewares/auth';
import { validateRequest } from '../../middlewares/validateRequest';
import { Cart } from '../../models/Cart';
import { Order } from '../../models/Order';
import { Payment } from '../../models/Payment';
import { confirmPaidOrder } from '../../services/orderLifecycleService';
import {
  createGatewayOrder,
  verifyRazorpayPaymentSignature,
  verifyRazorpayWebhookSignature,
} from '../../services/razorpayService';
import { AppError } from '../../utils/AppError';
import { sendSuccess } from '../../utils/apiResponse';
import { asyncHandler } from '../../utils/asyncHandler';

const router = Router();

const createPaymentSchema = z.object({
  orderId: z.string().min(1),
  idempotencyKey: z.string().min(6).max(120).optional(),
});

const verifyPaymentSchema = z.object({
  orderId: z.string().min(1),
  razorpay_order_id: z.string().min(4),
  razorpay_payment_id: z.string().min(4),
  razorpay_signature: z.string().min(8),
});

router.post(
  '/create',
  optionalAuth,
  validateRequest({ body: createPaymentSchema }),
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const { orderId, idempotencyKey } = req.body;
    const order = await Order.findById(orderId);

    if (!order) {
      throw new AppError('Order not found', 404, 'ORDER_NOT_FOUND');
    }

    if (order.user && (!req.user || String(order.user) !== String(req.user._id))) {
      throw new AppError('You are not authorized to pay for this order', 403, 'FORBIDDEN');
    }

    if (order.paymentStatus === 'paid') {
      throw new AppError('This order has already been paid', 409, 'ALREADY_PAID');
    }

    if (order.fulfillmentStatus === 'cancelled') {
      throw new AppError('Cannot pay for a cancelled order', 400, 'ORDER_CANCELLED');
    }

    const key = idempotencyKey || `pay-${order.orderNumber}`;
    const existingPayment = await Payment.findOne({ idempotencyKey: key });
    if (existingPayment && existingPayment.gatewayOrderId) {
      return sendSuccess(res, {
        gatewayConfigured: true,
        paymentId: existingPayment._id,
        gatewayOrderId: existingPayment.gatewayOrderId,
        amountPaise: Math.round(existingPayment.amount * 100),
        currency: existingPayment.currency,
      });
    }

    // Backend always calculates authoritative payable amount
    const gatewayOrder = await createGatewayOrder({
      amountInr: order.pricing.grandTotal,
      receipt: order.orderNumber,
      notes: {
        orderId: String(order._id),
        orderNumber: order.orderNumber,
      },
    });

    if (!gatewayOrder.configured) {
      return sendSuccess(
        res,
        {
          gatewayConfigured: false,
          gatewayStatus: 'pending_configuration',
          orderId: order._id,
          orderNumber: order.orderNumber,
          amountInr: order.pricing.grandTotal,
          message: gatewayOrder.message,
        },
        'Razorpay integration pending configuration',
        200
      );
    }

    const payment = await Payment.findOneAndUpdate(
      { idempotencyKey: key },
      {
        $setOnInsert: {
          order: order._id,
          user: order.user || null,
          amount: order.pricing.grandTotal,
          currency: 'INR',
          paymentMethod: 'razorpay',
          gateway: 'razorpay',
          gatewayOrderId: gatewayOrder.gatewayOrderId,
          idempotencyKey: key,
          status: 'created',
        },
      },
      { upsert: true, new: true }
    );

    order.paymentRef = payment._id as Types.ObjectId;
    await order.save();

    return sendSuccess(
      res,
      {
        gatewayConfigured: true,
        paymentId: payment._id,
        gatewayOrderId: gatewayOrder.gatewayOrderId,
        amountPaise: gatewayOrder.amountPaise,
        currency: gatewayOrder.currency,
        keyId: gatewayOrder.keyId,
        orderNumber: order.orderNumber,
      },
      'Razorpay payment order created',
      201
    );
  })
);

router.post(
  '/verify',
  optionalAuth,
  validateRequest({ body: verifyPaymentSchema }),
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const { orderId, razorpay_order_id, razorpay_payment_id, razorpay_signature } = req.body;

    const order = await Order.findById(orderId);
    if (!order) throw new AppError('Order not found', 404, 'ORDER_NOT_FOUND');

    if (order.user && (!req.user || String(order.user) !== String(req.user._id))) {
      throw new AppError('Unauthorized order verification', 403, 'FORBIDDEN');
    }

    const payment = await Payment.findOne({
      order: order._id,
      gatewayOrderId: razorpay_order_id,
    });

    if (!payment) {
      throw new AppError('Matching payment record not found for order', 404, 'PAYMENT_NOT_FOUND');
    }

    // Idempotency: if already captured with same payment id, return confirmed order cleanly
    if (payment.status === 'captured' && order.paymentStatus === 'paid') {
      return sendSuccess(res, { order, payment, idempotent: true }, 'Payment already verified');
    }

    const validSig = verifyRazorpayPaymentSignature(
      razorpay_order_id,
      razorpay_payment_id,
      razorpay_signature
    );

    if (!validSig) {
      payment.status = 'failed';
      payment.failureReason = 'Invalid Razorpay payment signature';
      await payment.save();
      throw new AppError('Payment signature verification failed', 400, 'INVALID_PAYMENT_SIGNATURE');
    }

    payment.gatewayPaymentId = razorpay_payment_id;
    payment.gatewaySignature = razorpay_signature;
    payment.status = 'captured';
    await payment.save();

    const confirmedOrder = await confirmPaidOrder({
      orderId: order._id as Types.ObjectId,
      paymentId: payment._id as Types.ObjectId,
      gatewayPaymentId: razorpay_payment_id,
      actorId: req.user?._id,
    });

    // Clear user/guest cart once verified payment succeeds
    if (order.user) {
      await Cart.updateOne(
        { user: order.user },
        { $set: { items: [] }, $unset: { appliedCouponCode: 1 } }
      );
    }

    return sendSuccess(
      res,
      { order: confirmedOrder, payment },
      'Payment verified and order confirmed'
    );
  })
);

router.post(
  '/webhook',
  asyncHandler(async (req: Request & { rawBody?: Buffer }, res) => {
    const signature = String(req.headers['x-razorpay-signature'] || '');
    const eventId = String(
      req.headers['x-razorpay-event-id'] ||
        crypto.createHash('sha256').update(JSON.stringify(req.body || {})).digest('hex')
    );

    const raw = req.rawBody || Buffer.from(JSON.stringify(req.body || {}));
    const isValid = verifyRazorpayWebhookSignature(raw, signature);
    if (!isValid) {
      throw new AppError('Invalid Razorpay webhook signature', 401, 'INVALID_WEBHOOK_SIGNATURE');
    }

    const eventType = String(req.body?.event || '');
    const paymentEntity = req.body?.payload?.payment?.entity;
    const gatewayOrderId = paymentEntity?.order_id as string | undefined;
    const gatewayPaymentId = paymentEntity?.id as string | undefined;

    if (!gatewayOrderId) {
      return sendSuccess(res, { received: true, ignored: true });
    }

    const payment = await Payment.findOne({ gatewayOrderId });
    if (!payment) {
      return sendSuccess(res, { received: true, unmatched: true });
    }

    // Duplicate webhook event protection
    if (payment.webhookEventIds.includes(eventId)) {
      return sendSuccess(res, { received: true, duplicate: true });
    }

    payment.webhookEventIds.push(eventId);
    payment.rawGatewayPayload = req.body as Record<string, unknown>;

    if (eventType === 'payment.captured' || eventType === 'order.paid') {
      payment.status = 'captured';
      if (gatewayPaymentId) payment.gatewayPaymentId = gatewayPaymentId;
      payment.paymentMethod = paymentEntity?.method || payment.paymentMethod;
      await payment.save();

      await confirmPaidOrder({
        orderId: payment.order,
        paymentId: payment._id as Types.ObjectId,
        gatewayPaymentId,
      });
    } else if (eventType === 'payment.failed') {
      if (payment.status !== 'captured') {
        payment.status = 'failed';
        payment.failureReason =
          paymentEntity?.error_description || 'Payment failed at gateway';
        await payment.save();

        await Order.findByIdAndUpdate(payment.order, {
          $set: { paymentStatus: 'failed' },
        });
      }
    } else {
      await payment.save();
    }

    return sendSuccess(res, { received: true, event: eventType });
  })
);

router.get(
  '/my-history',
  authenticate,
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const payments = await Payment.find({ user: req.user!._id })
      .populate('order', 'orderNumber pricing.grandTotal fulfillmentStatus createdAt')
      .sort({ createdAt: -1 })
      .lean();
    return sendSuccess(res, payments);
  })
);

export default router;
