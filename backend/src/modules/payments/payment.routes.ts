import crypto from 'crypto';
import { Router, Request } from 'express';
import { Types } from 'mongoose';
import { z } from 'zod';
import { authenticate, AuthenticatedRequest } from '../../middlewares/auth';
import { validateRequest } from '../../middlewares/validateRequest';
import { Cart } from '../../models/Cart';
import { IOrder, Order } from '../../models/Order';
import { Payment } from '../../models/Payment';
import { env, integrationStatus } from '../../config/env';
import { confirmPaidOrder } from '../../services/orderLifecycleService';
import {
  createGatewayOrder,
  getRazorpayPaymentMetadata,
  isRazorpayPaymentCaptured,
  verifyRazorpayPaymentSignature,
  verifyRazorpayWebhookSignature,
} from '../../services/razorpayService';
import { AppError } from '../../utils/AppError';
import { sendSuccess } from '../../utils/apiResponse';
import { asyncHandler } from '../../utils/asyncHandler';

const clearOrderCart = async (order: IOrder, guestSessionId?: string): Promise<void> => {
  const cartFilter = order.user
    ? { user: order.user }
    : order.guestSessionId || guestSessionId
    ? { guestSessionId: order.guestSessionId || guestSessionId }
    : null;

  if (cartFilter) {
    await Cart.updateOne(cartFilter, {
      $set: { items: [] },
      $unset: { appliedCouponCode: 1 },
    });
  }
};

const router = Router();

const formatGatewayCardLabel = (meta: {
  cardNetwork?: string;
  cardType?: string;
  cardLast4?: string;
  fallback?: string;
}): string => {
  if (meta.cardNetwork || meta.cardLast4) {
    const network = meta.cardNetwork || 'Card';
    const typeLabel = meta.cardType
      ? ` ${meta.cardType.charAt(0).toUpperCase()}${meta.cardType.slice(1).toLowerCase()}`
      : '';
    const last4 = meta.cardLast4 ? ` •••• ${meta.cardLast4}` : '';
    return `${network}${typeLabel}${last4}`;
  }
  return meta.fallback || 'Credit / Debit Card';
};

router.get(
  '/config',
  authenticate,
  asyncHandler(async (_req, res) => {
    return sendSuccess(res, {
      configured: integrationStatus.razorpayConfigured,
      mode: integrationStatus.razorpayMode,
      webhookConfigured: integrationStatus.razorpayWebhookConfigured,
    });
  })
);

const createPaymentSchema = z.object({
  orderId: z.string().min(1),
  idempotencyKey: z.string().min(6).max(120).optional(),
  preferredChannel: z.enum(['all', 'upi', 'card', 'netbanking', 'wallet']).optional(),
  paymentSubLabel: z.string().trim().max(80).optional(),
});

const verifyPaymentSchema = z.object({
  orderId: z.string().min(1),
  razorpay_order_id: z.string().min(4),
  razorpay_payment_id: z.string().min(4),
  razorpay_signature: z.string().min(8),
  preferredChannel: z.string().optional(),
  paymentSubLabel: z.string().trim().max(80).optional(),
});

const failurePaymentSchema = z.object({
  orderId: z.string().min(1),
  gatewayOrderId: z.string().optional(),
  reason: z.string().max(400).optional(),
  code: z.string().max(120).optional(),
  cancelledByCustomer: z.boolean().optional(),
});

router.post(
  '/create',
  authenticate,
  validateRequest({ body: createPaymentSchema }),
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const { orderId, idempotencyKey, preferredChannel, paymentSubLabel } = req.body;
    const order = await Order.findById(orderId).select('+guestSessionId');

    if (!order) {
      throw new AppError('Order not found', 404, 'ORDER_NOT_FOUND');
    }

    if (!order.user || String(order.user) !== String(req.user!._id)) {
      throw new AppError('You are not authorized to pay for this order', 403, 'FORBIDDEN');
    }

    if (order.paymentStatus === 'paid') {
      throw new AppError('This order has already been paid', 409, 'ALREADY_PAID');
    }

    if (order.paymentMethod !== 'razorpay') {
      throw new AppError('Online payment is not available for this order', 400, 'INVALID_PAYMENT_METHOD');
    }

    if (order.fulfillmentStatus === 'cancelled') {
      throw new AppError('Cannot pay for a cancelled order', 400, 'ORDER_CANCELLED');
    }

    const baseKey = idempotencyKey || `pay-${order.orderNumber}`;
    const expectedPaise = Math.round(order.pricing.grandTotal * 100);
    const activeGatewayMode = integrationStatus.razorpayMode;
    const requestedMethodLabel =
      paymentSubLabel ||
      (preferredChannel && preferredChannel !== 'all' ? preferredChannel : 'razorpay');

    const existingPayment = await Payment.findOne({ idempotencyKey: baseKey });
    if (existingPayment && String(existingPayment.order) !== String(order._id)) {
      throw new AppError(
        'Idempotency key is already associated with another order',
        409,
        'IDEMPOTENCY_CONFLICT'
      );
    }

    const matchesActiveMode = (rawPayload?: Record<string, unknown>): boolean => {
      const recordedMode = rawPayload?.gatewayKeyMode;
      return !recordedMode || recordedMode === activeGatewayMode;
    };

    if (
      existingPayment &&
      existingPayment.gatewayOrderId &&
      existingPayment.status !== 'failed' &&
      Math.round(existingPayment.amount * 100) === expectedPaise &&
      matchesActiveMode(existingPayment.rawGatewayPayload) &&
      integrationStatus.razorpayConfigured
    ) {
      if (paymentSubLabel && existingPayment.paymentMethod !== requestedMethodLabel) {
        existingPayment.paymentMethod = requestedMethodLabel;
        await existingPayment.save();
      }
      return sendSuccess(res, {
        gatewayConfigured: true,
        mode: activeGatewayMode,
        paymentId: existingPayment._id,
        gatewayOrderId: existingPayment.gatewayOrderId,
        amountPaise: Math.round(existingPayment.amount * 100),
        currency: existingPayment.currency,
        keyId: env.razorpayKeyId,
        orderNumber: order.orderNumber,
      });
    }

    // Check if there is still an open unpaid Razorpay attempt matching the current key mode & paise amount
    const activePendingPayment = await Payment.findOne({
      order: order._id,
      gateway: 'razorpay',
      status: { $in: ['created', 'authorized'] },
      gatewayOrderId: { $exists: true, $ne: null },
    }).sort({ createdAt: -1 });

    if (
      activePendingPayment &&
      Math.round(activePendingPayment.amount * 100) === expectedPaise &&
      matchesActiveMode(activePendingPayment.rawGatewayPayload) &&
      integrationStatus.razorpayConfigured
    ) {
      if (paymentSubLabel && activePendingPayment.paymentMethod !== requestedMethodLabel) {
        activePendingPayment.paymentMethod = requestedMethodLabel;
        await activePendingPayment.save();
      }
      return sendSuccess(res, {
        gatewayConfigured: true,
        mode: activeGatewayMode,
        paymentId: activePendingPayment._id,
        gatewayOrderId: activePendingPayment.gatewayOrderId,
        amountPaise: Math.round(activePendingPayment.amount * 100),
        currency: activePendingPayment.currency,
        keyId: env.razorpayKeyId,
        orderNumber: order.orderNumber,
      });
    }

    const effectiveKey = existingPayment ? `${baseKey}-retry-${Date.now()}` : baseKey;

    // Backend always calculates authoritative payable amount
    const gatewayOrder = await createGatewayOrder({
      amountInr: order.pricing.grandTotal,
      receipt: order.orderNumber,
      notes: {
        orderId: String(order._id),
        orderNumber: order.orderNumber,
        preferredChannel: preferredChannel || 'all',
      },
    });

    if (!gatewayOrder.configured) {
      return sendSuccess(
        res,
        {
          gatewayConfigured: false,
          mode: activeGatewayMode,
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
      { idempotencyKey: effectiveKey },
      {
        $setOnInsert: {
          order: order._id,
          user: order.user || null,
          amount: order.pricing.grandTotal,
          currency: 'INR',
          paymentMethod: requestedMethodLabel,
          gateway: 'razorpay',
          gatewayOrderId: gatewayOrder.gatewayOrderId,
          idempotencyKey: effectiveKey,
          status: 'created',
          rawGatewayPayload: {
            gatewayKeyMode: activeGatewayMode,
          },
        },
      },
      { upsert: true, new: true }
    ).catch(async (error: { code?: number }) => {
      if (error.code !== 11000) throw error;
      const concurrentPayment = await Payment.findOne({ idempotencyKey: effectiveKey });
      if (!concurrentPayment) throw error;
      return concurrentPayment;
    });

    if (String(payment.order) !== String(order._id)) {
      throw new AppError(
        'Idempotency key is already associated with another order',
        409,
        'IDEMPOTENCY_CONFLICT'
      );
    }

    order.paymentRef = payment._id as Types.ObjectId;
    if (order.paymentStatus === 'failed') {
      order.paymentStatus = 'pending';
    }
    await order.save();

    return sendSuccess(
      res,
      {
        gatewayConfigured: true,
        mode: activeGatewayMode,
        paymentId: payment._id,
        gatewayOrderId: payment.gatewayOrderId,
        amountPaise: Math.round(payment.amount * 100),
        currency: payment.currency,
        keyId: env.razorpayKeyId,
        orderNumber: order.orderNumber,
      },
      'Razorpay payment order created',
      201
    );
  })
);

router.post(
  '/verify',
  authenticate,
  validateRequest({ body: verifyPaymentSchema }),
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const { orderId, razorpay_order_id, razorpay_payment_id, razorpay_signature } = req.body;

    const order = await Order.findById(orderId).select('+guestSessionId');
    if (!order) throw new AppError('Order not found', 404, 'ORDER_NOT_FOUND');

    if (!order.user || String(order.user) !== String(req.user!._id)) {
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

    // Prevent replay of a captured gatewayPaymentId across different orders before external API lookup
    const replayedPayment = await Payment.findOne({
      gatewayPaymentId: razorpay_payment_id,
      order: { $ne: order._id },
      status: { $in: ['captured', 'refunded', 'partially_refunded'] },
    })
      .select('_id')
      .lean();
    if (replayedPayment) {
      throw new AppError(
        'This payment reference is already linked to another order',
        409,
        'PAYMENT_REPLAY_DETECTED'
      );
    }

    const captured = await isRazorpayPaymentCaptured({
      orderId: razorpay_order_id,
      paymentId: razorpay_payment_id,
      amountPaise: Math.round(payment.amount * 100),
      currency: payment.currency,
    });
    if (
      !captured ||
      Math.round(payment.amount * 100) !== Math.round(order.pricing.grandTotal * 100)
    ) {
      throw new AppError(
        'Razorpay has not confirmed a captured payment matching this order',
        400,
        'PAYMENT_NOT_CAPTURED'
      );
    }

    const gatewayMeta = await getRazorpayPaymentMetadata(razorpay_payment_id);
    payment.gatewayPaymentId = razorpay_payment_id;
    payment.gatewaySignature = razorpay_signature;
    payment.status = 'captured';
    if (gatewayMeta?.method) {
      payment.upiVpa = gatewayMeta.vpa || payment.upiVpa;
      payment.upiReferenceNumber = gatewayMeta.rrn || payment.upiReferenceNumber;
      payment.paymentMethod =
        gatewayMeta.method === 'upi' && gatewayMeta.vpa
          ? `upi (${gatewayMeta.vpa})`
          : gatewayMeta.method === 'card'
            ? formatGatewayCardLabel({
                cardNetwork: gatewayMeta.cardNetwork,
                cardType: gatewayMeta.cardType,
                cardLast4: gatewayMeta.cardLast4,
                fallback: req.body.paymentSubLabel || 'card',
              })
            : gatewayMeta.method;
      payment.paymentSubMethod =
        gatewayMeta.method === 'upi'
          ? gatewayMeta.vpa
            ? `UPI (${gatewayMeta.vpa})`
            : req.body.paymentSubLabel || 'UPI / Google Pay'
          : gatewayMeta.method === 'card'
            ? formatGatewayCardLabel({
                cardNetwork: gatewayMeta.cardNetwork,
                cardType: gatewayMeta.cardType,
                cardLast4: gatewayMeta.cardLast4,
                fallback: req.body.paymentSubLabel || 'Credit / Debit Card',
              })
            : gatewayMeta.method === 'netbanking'
              ? gatewayMeta.bank
                ? `Net Banking (${gatewayMeta.bank})`
                : req.body.paymentSubLabel || 'Net Banking'
              : gatewayMeta.wallet
                ? `Wallet (${gatewayMeta.wallet})`
                : req.body.paymentSubLabel || gatewayMeta.method;
      payment.rawGatewayPayload = {
        ...(payment.rawGatewayPayload || {}),
        gatewayMeta,
      };
    } else if (req.body.paymentSubLabel) {
      payment.paymentMethod = req.body.paymentSubLabel;
      payment.paymentSubMethod = req.body.paymentSubLabel;
    }
    try {
      await payment.save();
    } catch (err: unknown) {
      if ((err as { code?: number })?.code === 11000) {
        throw new AppError(
          'This payment reference has already been settled for another order',
          409,
          'PAYMENT_REPLAY_DETECTED'
        );
      }
      throw err;
    }

    const confirmedOrder = await confirmPaidOrder({
      orderId: order._id as Types.ObjectId,
      paymentId: payment._id as Types.ObjectId,
      gatewayPaymentId: razorpay_payment_id,
      actorId: req.user?._id,
    });

    const guestSessionId =
      typeof req.headers['x-guest-session-id'] === 'string'
        ? req.headers['x-guest-session-id']
        : undefined;
    await clearOrderCart(order, guestSessionId);

    return sendSuccess(
      res,
      { order: confirmedOrder, payment },
      'Payment verified and order confirmed'
    );
  })
);

router.post(
  '/failure',
  authenticate,
  validateRequest({ body: failurePaymentSchema }),
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const { orderId, gatewayOrderId, reason, code, cancelledByCustomer } = req.body;
    const order = await Order.findById(orderId);
    if (!order) {
      throw new AppError('Order not found', 404, 'ORDER_NOT_FOUND');
    }

    if (!order.user || String(order.user) !== String(req.user!._id)) {
      throw new AppError('Unauthorized payment status update', 403, 'FORBIDDEN');
    }

    if (order.paymentStatus === 'paid') {
      return sendSuccess(res, {
        orderNumber: order.orderNumber,
        paymentStatus: order.paymentStatus,
        alreadyPaid: true,
      });
    }

    const paymentFilter = gatewayOrderId
      ? { order: order._id, gatewayOrderId }
      : { order: order._id, gateway: 'razorpay' };
    const payment = await Payment.findOne(paymentFilter).sort({ createdAt: -1 });

    if (payment && payment.status !== 'captured') {
      const failureNote = reason || (cancelledByCustomer ? 'Checkout cancelled by customer' : 'Gateway payment failed');
      if (!cancelledByCustomer) {
        payment.status = 'failed';
      }
      payment.failureReason = code ? `${code}: ${failureNote}` : failureNote;
      await payment.save();
    }

    if (!cancelledByCustomer && order.paymentStatus === 'pending') {
      order.paymentStatus = 'failed';
      await order.save();
    }

    return sendSuccess(res, {
      orderNumber: order.orderNumber,
      paymentStatus: order.paymentStatus,
      retryAvailable: true,
      reservationExpiresAt: order.reservationExpiresAt,
    });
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

    if (eventType === 'payment.captured' || eventType === 'order.paid') {
      if (
        !gatewayPaymentId ||
        Number(paymentEntity?.amount) !== Math.round(payment.amount * 100) ||
        paymentEntity?.currency !== payment.currency ||
        paymentEntity?.status !== 'captured'
      ) {
        throw new AppError(
          'Webhook payment does not match the recorded order amount',
          400,
          'PAYMENT_MISMATCH'
        );
      }

      const duplicatePayment = await Payment.findOne({
        gatewayPaymentId,
        order: { $ne: payment.order },
        status: { $in: ['captured', 'refunded', 'partially_refunded'] },
      })
        .select('_id')
        .lean();
      if (duplicatePayment) {
        throw new AppError(
          'Webhook payment ID is already bound to another order',
          409,
          'PAYMENT_REPLAY_DETECTED'
        );
      }

      const duplicate = payment.webhookEventIds.includes(eventId);
      if (!duplicate) payment.webhookEventIds.push(eventId);
      const acquirerData = paymentEntity?.acquirer_data as
        | { rrn?: string; upi_transaction_id?: string; bank_transaction_id?: string; auth_code?: string }
        | undefined;
      const webhookCard = paymentEntity?.card as
        | { last4?: string; network?: string; type?: string }
        | undefined;
      payment.rawGatewayPayload = req.body as Record<string, unknown>;
      payment.status = 'captured';
      payment.gatewayPaymentId = gatewayPaymentId;
      payment.upiVpa = paymentEntity?.vpa ? String(paymentEntity.vpa) : payment.upiVpa;
      payment.upiReferenceNumber =
        acquirerData?.rrn ||
        acquirerData?.upi_transaction_id ||
        acquirerData?.bank_transaction_id ||
        acquirerData?.auth_code ||
        payment.upiReferenceNumber;
      payment.paymentMethod =
        paymentEntity?.method === 'upi' && payment.upiVpa
          ? `upi (${payment.upiVpa})`
          : paymentEntity?.method === 'card'
            ? formatGatewayCardLabel({
                cardNetwork: webhookCard?.network,
                cardType: webhookCard?.type,
                cardLast4: webhookCard?.last4,
                fallback: payment.paymentMethod,
              })
            : paymentEntity?.method || payment.paymentMethod;
      payment.paymentSubMethod =
        paymentEntity?.method === 'upi'
          ? payment.upiVpa
            ? `UPI (${payment.upiVpa})`
            : 'UPI'
          : paymentEntity?.method === 'card'
            ? formatGatewayCardLabel({
                cardNetwork: webhookCard?.network,
                cardType: webhookCard?.type,
                cardLast4: webhookCard?.last4,
                fallback: payment.paymentSubMethod || 'Credit / Debit Card',
              })
            : paymentEntity?.method === 'netbanking' && paymentEntity?.bank
              ? `Net Banking (${String(paymentEntity.bank)})`
              : paymentEntity?.method === 'wallet' && paymentEntity?.wallet
                ? `Wallet (${String(paymentEntity.wallet)})`
                : paymentEntity?.method || payment.paymentSubMethod;
      await payment.save();

      const order = await Order.findById(payment.order).select('+guestSessionId');
      if (order && order.paymentStatus !== 'paid') {
        await confirmPaidOrder({
          orderId: payment.order,
          paymentId: payment._id as Types.ObjectId,
          gatewayPaymentId,
        });
      }
      if (order) await clearOrderCart(order);

      return sendSuccess(res, { received: true, duplicate, event: eventType });
    }

    // Duplicate webhook event protection
    if (payment.webhookEventIds.includes(eventId)) {
      return sendSuccess(res, { received: true, duplicate: true });
    }

    payment.webhookEventIds.push(eventId);
    payment.rawGatewayPayload = req.body as Record<string, unknown>;

    if (eventType === 'payment.failed') {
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
