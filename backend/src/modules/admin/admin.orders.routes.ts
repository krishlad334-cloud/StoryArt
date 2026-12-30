import { Router } from 'express';
import { z } from 'zod';
import { AuthenticatedRequest, requireAdmin, requirePermission } from '../../middlewares/auth';
import { validateRequest } from '../../middlewares/validateRequest';
import { FulfillmentStatus, Order } from '../../models/Order';
import { Payment } from '../../models/Payment';
import { Shipment } from '../../models/Shipment';
import { User } from '../../models/User';
import { recordAuditLog } from '../../services/auditService';
import { releaseCouponUsageForOrder } from '../../services/couponService';
import { finalizeOrderStock, releaseOrderStock } from '../../services/inventoryService';
import { dispatchNotification } from '../../services/notificationService';
import { generateOrderInvoicePdf } from '../../services/orderInvoiceService';
import { assertValidOrderStatusTransition } from '../../services/orderLifecycleService';
import { initiateRazorpayRefund } from '../../services/razorpayService';
import { createShiprocketOrder } from '../../services/shiprocketService';
import { AppError } from '../../utils/AppError';
import { sendSuccess } from '../../utils/apiResponse';
import { asyncHandler } from '../../utils/asyncHandler';
import { hydrateOrderItemsWithValidImages } from '../../utils/orderImageHelper';
import { escapeHtml, sanitizeSearchTerm } from '../../utils/sanitize';

const router = Router();
router.use(requireAdmin);

const updateOrderStatusSchema = z.object({
  status: z.enum([
    'order_placed',
    'payment_confirmed',
    'processing',
    'packed',
    'shipped',
    'out_for_delivery',
    'delivered',
    'cancelled',
    'return_requested',
    'returned',
    'refund_initiated',
    'refunded',
  ]),
  note: z.string().trim().max(300).optional(),
});

const updateShipmentSchema = z.object({
  courierName: z.string().trim().min(1).max(120).optional(),
  awbNumber: z.string().trim().min(1).max(120).optional(),
  trackingUrl: z
    .string()
    .trim()
    .url('Invalid tracking URL')
    .refine((val) => /^https?:\/\//i.test(val), 'Tracking URL must use HTTP or HTTPS')
    .optional(),
  currentStatus: z.string().trim().min(1).max(80).optional(),
  location: z.string().trim().max(160).optional(),
  description: z.string().trim().max(300).optional(),
  orderFulfillmentStatus: z
    .enum([
      'order_placed',
      'payment_confirmed',
      'processing',
      'packed',
      'shipped',
      'out_for_delivery',
      'delivered',
      'cancelled',
      'return_requested',
      'returned',
      'refund_initiated',
      'refunded',
    ])
    .optional(),
});

router.get(
  '/orders',
  requirePermission('orders:read'),
  asyncHandler(async (req, res) => {
    const rawSearch = sanitizeSearchTerm(req.query.search);
    const paymentStatus = typeof req.query.paymentStatus === 'string' ? req.query.paymentStatus.trim() : undefined;
    const fulfillmentStatus =
      typeof req.query.fulfillmentStatus === 'string' ? req.query.fulfillmentStatus.trim() : undefined;
    const page = typeof req.query.page === 'string' ? req.query.page : '1';
    const limit = typeof req.query.limit === 'string' ? req.query.limit : '20';

    const filter: Record<string, unknown> = {};
    if (paymentStatus && paymentStatus !== 'all') filter.paymentStatus = paymentStatus;
    if (fulfillmentStatus && fulfillmentStatus !== 'all') filter.fulfillmentStatus = fulfillmentStatus;
    if (rawSearch) {
      const regex = new RegExp(rawSearch.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
      filter.$or = [{ orderNumber: regex }, { guestEmail: regex }];
    }

    const p = Math.max(1, Number(page));
    const l = Math.min(50, Number(limit));

    const [rawOrders, total] = await Promise.all([
      Order.find(filter)
        .populate('user', 'name email mobile')
        .populate('paymentRef')
        .populate('shipmentRef')
        .populate('items.product', 'slug images')
        .sort({ createdAt: -1 })
        .skip((p - 1) * l)
        .limit(l)
        .lean(),
      Order.countDocuments(filter),
    ]);

    const orders = await hydrateOrderItemsWithValidImages(rawOrders);

    return sendSuccess(res, orders, 'Orders fetched', 200, {
      page: p,
      limit: l,
      total,
      totalPages: Math.ceil(total / l),
    });
  })
);

router.get(
  '/orders/:id',
  requirePermission('orders:read'),
  asyncHandler(async (req, res) => {
    const order = await Order.findById(req.params.id)
      .populate('user', 'name email mobile')
      .populate('paymentRef')
      .populate('shipmentRef')
      .populate('items.product', 'slug images')
      .lean();
    if (!order) throw new AppError('Order not found', 404, 'ORDER_NOT_FOUND');
    const [hydrated] = await hydrateOrderItemsWithValidImages([order]);
    return sendSuccess(res, hydrated);
  })
);

router.get(
  '/orders/:id/invoice/pdf',
  requirePermission('orders:read'),
  asyncHandler(async (req, res) => {
    const order = await Order.findById(req.params.id);
    if (!order) throw new AppError('Order not found', 404, 'ORDER_NOT_FOUND');

    const payment = order.paymentRef
      ? await Payment.findById(order.paymentRef).lean()
      : await Payment.findOne({ order: order._id }).sort({ createdAt: -1 }).lean();
    const pdfBuffer = await generateOrderInvoicePdf(order, payment);

    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="STORYART-Invoice-${order.orderNumber}.pdf"`
    );
    return res.send(pdfBuffer);
  })
);

router.patch(
  '/orders/:id/status',
  requirePermission('orders:write'),
  validateRequest({ body: updateOrderStatusSchema }),
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const order = await Order.findById(req.params.id);
    if (!order) throw new AppError('Order not found', 404, 'ORDER_NOT_FOUND');

    const nextStatus = req.body.status as FulfillmentStatus;
    assertValidOrderStatusTransition(order.fulfillmentStatus, nextStatus);

    if (nextStatus === 'payment_confirmed' && order.paymentMethod === 'razorpay' && order.paymentStatus !== 'paid') {
      throw new AppError(
        'Unverified online Razorpay payments cannot be manually confirmed without gateway verification',
        400,
        'PAYMENT_VERIFICATION_REQUIRED'
      );
    }

    const previousStatus = order.fulfillmentStatus;
    order.fulfillmentStatus = nextStatus;

    if (nextStatus === 'delivered' && order.paymentMethod === 'cod' && order.paymentStatus !== 'paid') {
      order.paymentStatus = 'paid';
      await Payment.findOneAndUpdate(
        { order: order._id },
        { $set: { status: 'captured', paidAt: new Date() } }
      );
      await finalizeOrderStock(order, req.user!._id);
    }

    if (nextStatus === 'cancelled' || nextStatus === 'returned') {
      await releaseOrderStock(
        order,
        nextStatus === 'cancelled' ? 'cancellation' : 'return',
        `Admin marked ${order.orderNumber} as ${nextStatus}`,
        req.user!._id
      );
      if (nextStatus === 'cancelled' && order.pricing?.couponCode) {
        await releaseCouponUsageForOrder(order._id, order.pricing.couponCode);
      }
    }

    order.statusHistory.push({
      status: nextStatus,
      note: req.body.note || `Updated to ${nextStatus} by ${req.user!.name}`,
      updatedBy: req.user!._id,
      timestamp: new Date(),
    });
    await order.save();

    await recordAuditLog({
      actor: req.user!._id,
      actorRole: req.user!.role,
      action: 'ORDER_STATUS_UPDATED',
      resourceType: 'Order',
      resourceId: String(order._id),
      beforeSnapshot: { fulfillmentStatus: previousStatus },
      afterSnapshot: { fulfillmentStatus: nextStatus },
      ipAddress: req.ip,
    });

    if (order.user) {
      const customer = await User.findById(order.user).select('email name');
      if (customer) {
        await dispatchNotification({
          userId: customer._id,
          type: 'order',
          title: `Order ${order.orderNumber} — ${nextStatus.replace(/_/g, ' ')}`,
          message: req.body.note || `Your order status is now ${nextStatus.replace(/_/g, ' ')}.`,
          link: `/account/orders/${order._id}`,
          emailTo: customer.email,
          emailSubject: `Order Update — ${order.orderNumber}`,
          emailBodyHtml: `<p>Hi ${escapeHtml(customer.name)}, your order <strong>${escapeHtml(
            order.orderNumber
          )}</strong> status has updated to <strong>${escapeHtml(
            nextStatus.replace(/_/g, ' ')
          )}</strong>.</p>`,
        });
      }
    }

    return sendSuccess(res, order, 'Order status updated');
  })
);

router.post(
  '/orders/:id/refund',
  requirePermission('payments:refund'),
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const order = await Order.findById(req.params.id);
    if (!order) throw new AppError('Order not found', 404, 'ORDER_NOT_FOUND');

    const payment = await Payment.findOne({ order: order._id, status: 'captured' });
    if (!payment) {
      throw new AppError('No captured payment found for refund', 400, 'NO_CAPTURED_PAYMENT');
    }

    const refundAmount = Number(req.body?.amount || payment.amount);
    const reason = String(req.body?.reason || 'Refund issued by administrator');

    let gatewayRefundId: string | undefined;
    if (payment.gateway === 'razorpay' && payment.gatewayPaymentId) {
      const gatewayResult = await initiateRazorpayRefund(payment.gatewayPaymentId, refundAmount, {
        orderNumber: order.orderNumber,
        reason,
      });
      gatewayRefundId = gatewayResult.refundId;
    }

    payment.status = refundAmount >= payment.amount ? 'refunded' : 'partially_refunded';
    payment.refundDetails = {
      refundId: gatewayRefundId || `MANUAL-${Date.now()}`,
      amount: refundAmount,
      reason,
      status: 'processed',
      refundedAt: new Date(),
    };
    await payment.save();

    order.paymentStatus = payment.status;
    order.fulfillmentStatus = 'refunded';
    order.statusHistory.push({
      status: 'refunded',
      note: `Refunded ₹${refundAmount.toLocaleString('en-IN')}: ${reason}`,
      updatedBy: req.user!._id,
      timestamp: new Date(),
    });
    await order.save();

    await recordAuditLog({
      actor: req.user!._id,
      actorRole: req.user!.role,
      action: 'PAYMENT_REFUNDED',
      resourceType: 'Payment',
      resourceId: String(payment._id),
      afterSnapshot: { refundAmount, reason },
      ipAddress: req.ip,
    });

    return sendSuccess(res, { order, payment }, 'Refund recorded');
  })
);

// PAYMENTS (Registered Customer Payments Only; Guest Records Excluded)
router.get(
  '/payments',
  requirePermission('payments:read'),
  asyncHandler(async (req, res) => {
    const page = Math.max(1, Number(req.query.page || 1));
    const limit = Math.min(50, Number(req.query.limit || 25));

    const filter = { user: { $ne: null } };

    const [rawPayments, total] = await Promise.all([
      Payment.find(filter)
        .populate({
          path: 'order',
          select: 'orderNumber fulfillmentStatus items',
          populate: {
            path: 'items.product',
            select: 'slug images',
          },
        })
        .populate('user', 'name email')
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),
      Payment.countDocuments(filter),
    ]);

    const visiblePayments = rawPayments.filter((p) => {
      const popUser = p.user as { name?: string; email?: string } | null | undefined;
      return Boolean(popUser && (popUser.email || popUser.name));
    });

    const ordersToHydrate = visiblePayments
      .map((p) => p.order)
      .filter((o): o is NonNullable<typeof o> & Record<string, unknown> => Boolean(o && typeof o === 'object'));

    const hydratedOrders = await hydrateOrderItemsWithValidImages(ordersToHydrate);
    const hydratedById = new Map(
      hydratedOrders.map((o) => [String((o as { _id?: unknown })._id), o])
    );

    const payments = visiblePayments.map((p) => {
      const ordId =
        p.order && typeof p.order === 'object' && '_id' in p.order
          ? String((p.order as { _id: unknown })._id)
          : null;
      return {
        ...p,
        order: ordId ? hydratedById.get(ordId) || p.order : p.order,
      };
    });

    return sendSuccess(res, payments, 'Payments fetched', 200, {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit),
    });
  })
);

// SHIPMENTS & SHIPROCKET
router.get(
  '/shipments',
  requirePermission('shipping:read'),
  asyncHandler(async (_req, res) => {
    const shipments = await Shipment.find()
      .populate('order', 'orderNumber fulfillmentStatus pricing.grandTotal shippingAddressSnapshot')
      .sort({ createdAt: -1 })
      .limit(50)
      .lean();
    return sendSuccess(res, shipments);
  })
);

router.post(
  '/shipments/order/:orderId',
  requirePermission('shipping:write'),
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const order = await Order.findById(req.params.orderId);
    if (!order) throw new AppError('Order not found', 404, 'ORDER_NOT_FOUND');

    if (order.orderType === 'digital') {
      throw new AppError('Digital-only orders do not require physical shipment', 400, 'DIGITAL_NO_SHIPMENT');
    }

    let shipment = await Shipment.findOne({ order: order._id });
    if (shipment) {
      return sendSuccess(res, { shipment, existing: true }, 'Shipment already exists for order');
    }

    const sr = await createShiprocketOrder(order);

    const courierName = req.body?.courierName || sr.courierName || 'BlueDart Art Safe';
    const awbNumber = req.body?.awbNumber || sr.awbNumber || undefined;

    shipment = await Shipment.create({
      order: order._id,
      courierName,
      awbNumber,
      shiprocketOrderId: sr.shiprocketOrderId,
      shiprocketShipmentId: sr.shiprocketShipmentId,
      labelUrl: sr.labelUrl,
      currentStatus: awbNumber ? 'awb_generated' : 'manifested',
      estimatedDelivery: new Date(Date.now() + 5 * 24 * 60 * 60 * 1000),
      trackingHistory: [
        {
          status: 'manifested',
          location: 'STORY ART Surat Studio',
          description: sr.configured
            ? 'Synced with Shiprocket courier dispatch'
            : sr.message || 'Manual courier shipment created',
          timestamp: new Date(),
        },
      ],
    });

    order.shipmentRef = shipment._id as typeof order.shipmentRef;
    if (['order_placed', 'payment_confirmed', 'processing'].includes(order.fulfillmentStatus)) {
      order.fulfillmentStatus = 'packed';
      order.statusHistory.push({
        status: 'packed',
        note: `Shipment prepared (${courierName})`,
        updatedBy: req.user!._id,
        timestamp: new Date(),
      });
    }
    await order.save();

    return sendSuccess(
      res,
      {
        shipment,
        shiprocketConfigured: sr.configured,
        message: sr.message,
      },
      'Shipment created',
      201
    );
  })
);

router.patch(
  '/shipments/:id',
  requirePermission('shipping:write'),
  validateRequest({ body: updateShipmentSchema }),
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const shipment = await Shipment.findById(req.params.id);
    if (!shipment) throw new AppError('Shipment not found', 404, 'SHIPMENT_NOT_FOUND');

    if (req.body.courierName) shipment.courierName = req.body.courierName;
    if (req.body.awbNumber) shipment.awbNumber = req.body.awbNumber;
    if (req.body.trackingUrl) shipment.trackingUrl = req.body.trackingUrl;
    if (req.body.currentStatus) {
      shipment.currentStatus = req.body.currentStatus;
      shipment.trackingHistory.push({
        status: req.body.currentStatus,
        location: String(req.body.location || 'Transit Hub'),
        description: String(req.body.description || `Updated to ${req.body.currentStatus}`),
        timestamp: new Date(),
      });
    }
    await shipment.save();

    if (req.body.orderFulfillmentStatus) {
      const order = await Order.findById(shipment.order);
      if (order) {
        assertValidOrderStatusTransition(
          order.fulfillmentStatus,
          req.body.orderFulfillmentStatus as FulfillmentStatus
        );
        order.fulfillmentStatus = req.body.orderFulfillmentStatus;
        order.statusHistory.push({
          status: order.fulfillmentStatus,
          note: `Tracking updated: ${shipment.currentStatus}`,
          updatedBy: req.user!._id,
          timestamp: new Date(),
        });
        await order.save();
      }
    }

    return sendSuccess(res, shipment, 'Shipment tracking updated');
  })
);

export default router;
