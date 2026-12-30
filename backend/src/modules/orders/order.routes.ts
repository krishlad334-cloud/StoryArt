import crypto from 'crypto';
import { Router } from 'express';
import { Types } from 'mongoose';
import { env } from '../../config/env';
import { authenticate, AuthenticatedRequest } from '../../middlewares/auth';
import { validateRequest } from '../../middlewares/validateRequest';
import { Cart } from '../../models/Cart';
import { IOrder, Order, OrderType } from '../../models/Order';
import { Payment } from '../../models/Payment';
import { Product } from '../../models/Product';
import { Shipment } from '../../models/Shipment';
import {
  claimCouponUsageForOrder,
  releaseCouponUsageForOrder,
} from '../../services/couponService';
import { revokeDigitalDownloadsForOrder } from '../../services/digitalGrantService';
import { releaseOrderStock, reserveVariantStock } from '../../services/inventoryService';
import { dispatchNotification } from '../../services/notificationService';
import {
  buildOrderPaymentPresentation,
  dispatchOrderConfirmationWithInvoice,
  formatOrderDateTimeIst,
  generateOrderInvoicePdf,
} from '../../services/orderInvoiceService';
import { confirmPaidOrder } from '../../services/orderLifecycleService';
import { prepareCheckoutItems } from '../../services/orderPreparationService';
import { getStudioBillingProfile } from '../../services/pricingService';
import { initiateRazorpayRefund } from '../../services/razorpayService';
import { User } from '../../models/User';
import { AppError } from '../../utils/AppError';
import { sendSuccess } from '../../utils/apiResponse';
import { asyncHandler } from '../../utils/asyncHandler';
import { hydrateOrderItemsWithValidImages } from '../../utils/orderImageHelper';
import { isAdminRole } from '../../utils/permissions';
import { createOrderSchema } from '../../validators/commerce.validators';

const router = Router();
router.use(authenticate);

const generateOrderNumber = (): string => {
  const d = new Date();
  const datePart = `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(
    d.getDate()
  ).padStart(2, '0')}`;
  const rand = crypto.randomBytes(3).toString('hex').toUpperCase();
  return `SA-${datePart}-${rand}`;
};

const rollbackStockReservations = async (
  reservations: Array<{ productId: Types.ObjectId; variantId?: Types.ObjectId; quantity: number }>
): Promise<void> => {
  for (const item of reservations) {
    const product = await Product.findById(item.productId);
    const variant = product?.variants.find((v) => String(v._id) === String(item.variantId));
    if (product && variant) {
      await Product.findOneAndUpdate(
        { _id: product._id, 'variants._id': variant._id },
        {
          $inc: {
            'variants.$.availableStock': item.quantity,
            'variants.$.reservedStock': -Math.min(variant.reservedStock, item.quantity),
          },
        }
      );
    }
  }
};

router.post(
  '/',
  validateRequest({ body: createOrderSchema }),
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const {
      guestEmail,
      guestPhone,
      shippingAddress,
      billingAddress,
      shippingMethod,
      paymentMethod,
      couponCode,
      notes,
      directItems,
      idempotencyKey,
    } = req.body;

    if (!req.user) {
      throw new AppError('Authentication required to place an order', 401, 'AUTH_REQUIRED');
    }

    if (idempotencyKey) {
      const existingOrder = await Order.findOne({ idempotencyKey });
      if (existingOrder) {
        const sameOwner = String(existingOrder.user) === String(req.user._id);
        if (!sameOwner) {
          throw new AppError(
            'Idempotency key is already associated with another order',
            409,
            'IDEMPOTENCY_CONFLICT'
          );
        }
        existingOrder.guestSessionId = undefined;
        return sendSuccess(res, existingOrder, 'Existing order returned for checkout retry');
      }
    }

    const userCart = await Cart.findOne({ user: req.user._id });

    const sourceItems =
      directItems && directItems.length > 0
        ? directItems
        : (userCart?.items || []).map((i) => ({
            productId: String(i.product),
            variantId: i.variantId ? String(i.variantId) : undefined,
            quantity: i.quantity,
            customConfig: i.customConfig,
          }));

    if (sourceItems.length === 0) {
      throw new AppError('Your shopping cart is empty', 400, 'EMPTY_CART');
    }

    const effectiveCouponCode = couponCode || userCart?.appliedCouponCode;
    const prepared = await prepareCheckoutItems({
      sourceItems,
      couponCode: effectiveCouponCode,
      userId: req.user?._id,
      guestEmail,
      shippingMethod,
      strictCoupon: true,
    });

    const {
      orderItems,
      hasPhysical,
      hasDigital,
      appliedCouponId,
      verifiedCouponCode,
      pricing,
    } = prepared;

    if (hasDigital && paymentMethod === 'cod') {
      throw new AppError(
        'Cash on Delivery is not permitted for digital products or mixed orders containing digital downloads',
        400,
        'COD_NOT_ALLOWED_FOR_DIGITAL'
      );
    }

    if (paymentMethod === 'cod') {
      const studioProfile = await getStudioBillingProfile();
      if (studioProfile.codMaxOrderAmount > 0 && pricing.grandTotal > studioProfile.codMaxOrderAmount) {
        throw new AppError(
          `Cash on Delivery is available for orders up to ₹${studioProfile.codMaxOrderAmount.toLocaleString('en-IN')}. Please choose Online Payment (Razorpay / UPI / Card).`,
          400,
          'COD_LIMIT_EXCEEDED'
        );
      }
    }

    if (hasPhysical && !shippingAddress) {
      throw new AppError(
        'Delivery address is required for orders containing physical frames or artworks',
        400,
        'SHIPPING_ADDRESS_REQUIRED'
      );
    }

    if (hasDigital && !req.user) {
      throw new AppError(
        'Please sign in or register to purchase digital artworks so your download license can be securely issued',
        401,
        'AUTH_REQUIRED_FOR_DIGITAL'
      );
    }

    const orderType: OrderType =
      hasPhysical && hasDigital ? 'mixed' : hasDigital ? 'digital' : 'physical';

    const orderId = new Types.ObjectId();
    const reservedSoFar: Array<{ productId: Types.ObjectId; variantId?: Types.ObjectId; quantity: number }> = [];
    let claimedCoupon = false;

    try {
      for (const item of orderItems) {
        if (item.productType !== 'digital' && item.product) {
          await reserveVariantStock({
            productId: item.product,
            variantId: item.variantId,
            quantity: item.quantity,
            orderId,
            performedBy: req.user?._id,
          });
          reservedSoFar.push({
            productId: item.product,
            variantId: item.variantId,
            quantity: item.quantity,
          });
        }
      }

      if (appliedCouponId) {
        await claimCouponUsageForOrder({
          couponId: appliedCouponId,
          userId: req.user._id,
          orderId,
        });
        claimedCoupon = true;
      }
    } catch (err) {
      await rollbackStockReservations(reservedSoFar);
      if (claimedCoupon) {
        await releaseCouponUsageForOrder(orderId, verifiedCouponCode);
      }
      throw err;
    }

    const reservationExpiresAt =
      paymentMethod === 'razorpay'
        ? new Date(Date.now() + env.reservationTimeoutMinutes * 60 * 1000)
        : undefined;

    let order: IOrder;
    try {
      order = await Order.create({
        _id: orderId,
        orderNumber: generateOrderNumber(),
        idempotencyKey,
        user: req.user._id,
        guestEmail: guestEmail || req.user.email,
        guestPhone: guestPhone || req.user.mobile,
        orderType,
        items: orderItems,
        pricing: {
          ...pricing,
          couponCode: verifiedCouponCode,
        },
        shippingAddressSnapshot: shippingAddress,
        billingAddressSnapshot: billingAddress || shippingAddress,
        shippingMethod: orderType === 'digital' ? 'digital_instant' : shippingMethod,
        paymentMethod,
        paymentStatus: 'pending',
        fulfillmentStatus: 'order_placed',
        digitalFulfillmentStatus: hasDigital ? 'pending' : 'not_applicable',
        reservationExpiresAt,
        inventoryReserved: hasPhysical,
        inventoryFinalized: false,
        statusHistory: [
          {
            status: 'order_placed',
            note:
              paymentMethod === 'cod'
                ? 'Cash on Delivery order placed'
                : 'Order placed awaiting verified payment',
            updatedBy: req.user?._id,
            timestamp: new Date(),
          },
        ],
        notes,
      });
    } catch (error) {
      await rollbackStockReservations(reservedSoFar);
      if (claimedCoupon) {
        await releaseCouponUsageForOrder(orderId, verifiedCouponCode);
      }
      const mongoError = error as { code?: number; keyPattern?: Record<string, unknown> };
      if (idempotencyKey && mongoError.code === 11000 && mongoError.keyPattern?.idempotencyKey) {
        const existingOrder = await Order.findOne({ idempotencyKey });
        const sameOwner = existingOrder && String(existingOrder.user) === String(req.user._id);
        if (existingOrder && sameOwner) {
          existingOrder.guestSessionId = undefined;
          return sendSuccess(res, existingOrder, 'Existing order returned for checkout retry');
        }
        if (existingOrder) {
          throw new AppError(
            'Idempotency key is already associated with another order',
            409,
            'IDEMPOTENCY_CONFLICT'
          );
        }
      }
      throw error;
    }

    // For COD physical orders: record pending COD payment, finalize inventory, clear cart
    if (paymentMethod === 'cod') {
      const payment = await Payment.create({
        order: order._id,
        user: req.user?._id || null,
        amount: order.pricing.grandTotal,
        currency: 'INR',
        paymentMethod: 'cod',
        gateway: 'cod',
        idempotencyKey: `cod-${order.orderNumber}`,
        status: 'authorized',
      });

      order.paymentRef = payment._id as Types.ObjectId;
      order.fulfillmentStatus = 'processing';
      order.statusHistory.push({
        status: 'processing',
        note: 'COD order queued for gallery packing',
        timestamp: new Date(),
      });
      await order.save();

      // Clear cart if created from cart
      if (!directItems?.length && userCart) {
        userCart.items = [];
        userCart.appliedCouponCode = undefined;
        await userCart.save();
      }

      const invoiceTask = dispatchOrderConfirmationWithInvoice(order, {
        trigger: 'cod_placed',
      }).catch((err) => {
        console.error('[Order] Background invoice dispatch error:', err);
      });
      if (env.isTest) {
        await invoiceTask;
      }
    }

    if (!req.user) order.guestSessionId = undefined;
    return sendSuccess(res, order, 'Order created successfully', 201);
  })
);

router.post(
  '/track-lookup',
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const orderNumber = String(req.body?.orderNumber || '').trim().toUpperCase();
    const email = String(req.body?.email || '').trim().toLowerCase();

    if (!orderNumber || !email) {
      throw new AppError('Order number and email are required', 400, 'LOOKUP_FIELDS_REQUIRED');
    }

    const order = await Order.findOne({ orderNumber })
      .populate('paymentRef')
      .populate('shipmentRef')
      .populate('user', 'email')
      .lean();
    if (!order) {
      throw new AppError('Order not found', 404, 'ORDER_NOT_FOUND');
    }

    const populatedUser = order.user as { _id?: unknown; email?: string } | null;
    const isAdmin = isAdminRole(req.user!.role);
    const ownsOrder = Boolean(
      populatedUser?._id
        ? String(populatedUser._id) === String(req.user!._id)
        : order.user && String(order.user) === String(req.user!._id)
    );
    if (!isAdmin && !ownsOrder) {
      throw new AppError('You are not authorized to view this order tracking', 403, 'FORBIDDEN');
    }

    const matchesGuest = order.guestEmail?.toLowerCase() === email;
    const matchesShipping = order.shippingAddressSnapshot?.email?.toLowerCase() === email;
    const matchesAccount = populatedUser?.email?.toLowerCase() === email;
    if (!matchesGuest && !matchesShipping && !matchesAccount) {
      throw new AppError('Order email verification failed', 403, 'FORBIDDEN');
    }

    return sendSuccess(res, {
      _id: order._id,
      orderNumber: order.orderNumber,
      createdAt: order.createdAt,
      fulfillmentStatus: order.fulfillmentStatus,
      paymentStatus: order.paymentStatus,
      pricing: order.pricing,
      statusHistory: order.statusHistory,
      shipment: order.shipmentRef || null,
      items: order.items,
    });
  })
);

router.get(
  '/',
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const page = Math.max(1, Number(req.query.page || 1));
    const limit = Math.min(30, Math.max(1, Number(req.query.limit || 10)));

    const [rawOrders, total] = await Promise.all([
      Order.find({ user: req.user!._id })
        .populate('paymentRef')
        .populate('shipmentRef')
        .populate('items.product', 'slug images')
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),
      Order.countDocuments({ user: req.user!._id }),
    ]);

    const orders = await hydrateOrderItemsWithValidImages(rawOrders);

    return sendSuccess(res, orders, 'Orders fetched', 200, {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit),
    });
  })
);

router.get(
  '/:orderId',
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const order = await Order.findOne({
      _id: req.params.orderId,
      user: req.user!._id,
    })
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
  '/:orderId/tracking',
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const order = await Order.findOne({
      _id: req.params.orderId,
      user: req.user!._id,
    }).lean();

    if (!order) throw new AppError('Order not found', 404, 'ORDER_NOT_FOUND');
    const shipment = await Shipment.findOne({ order: order._id }).lean();

    return sendSuccess(res, {
      orderNumber: order.orderNumber,
      orderDate: order.createdAt,
      fulfillmentStatus: order.fulfillmentStatus,
      paymentStatus: order.paymentStatus,
      statusHistory: order.statusHistory,
      shipment,
    });
  })
);

router.get(
  '/:orderId/invoice',
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const order = await Order.findOne({
      _id: req.params.orderId,
      user: req.user!._id,
    }).lean();
    if (!order) throw new AppError('Order not found', 404, 'ORDER_NOT_FOUND');

    const payment = order.paymentRef
      ? await Payment.findById(order.paymentRef).lean()
      : await Payment.findOne({ order: order._id }).sort({ createdAt: -1 }).lean();
    const { dateLabel, timeLabel, fullLabel } = formatOrderDateTimeIst(order.createdAt);
    const paymentPresentation = buildOrderPaymentPresentation(order, payment);
    const studioProfile = await getStudioBillingProfile();

    return sendSuccess(res, {
      invoiceNumber: `INV-${order.orderNumber}`,
      issuedAt: order.createdAt,
      orderDate: dateLabel,
      orderTime: timeLabel,
      orderDateTime: fullLabel,
      seller: {
        brand: studioProfile.legalName,
        tagline: studioProfile.brandTagline,
        ...(studioProfile.gstin ? { gstin: studioProfile.gstin } : {}),
        ...(studioProfile.hsnCode ? { hsnCode: studioProfile.hsnCode } : {}),
        address: studioProfile.address,
      },
      buyer: order.billingAddressSnapshot || order.shippingAddressSnapshot,
      orderNumber: order.orderNumber,
      items: order.items,
      pricing: order.pricing,
      paymentMethod: order.paymentMethod,
      paymentStatus: order.paymentStatus,
      paymentDetails: paymentPresentation,
    });
  })
);

router.get(
  '/:orderId/invoice/pdf',
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const order = await Order.findOne({
      _id: req.params.orderId,
      user: req.user!._id,
    });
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

router.post(
  '/:orderId/cancel',
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    if (!Types.ObjectId.isValid(String(req.params.orderId))) {
      throw new AppError('Order not found', 404, 'ORDER_NOT_FOUND');
    }
    const reason = String(req.body?.reason || 'Cancelled by customer').trim().slice(0, 300);
    const cancellable = ['order_placed', 'payment_confirmed', 'processing'];

    const cancelledOrder = await Order.findOneAndUpdate(
      {
        _id: req.params.orderId,
        user: req.user!._id,
        fulfillmentStatus: { $in: cancellable },
      },
      {
        $set: {
          fulfillmentStatus: 'cancelled',
          cancellationReason: reason,
        },
        $push: {
          statusHistory: {
            status: 'cancelled',
            note: reason,
            updatedBy: req.user!._id,
            timestamp: new Date(),
          },
        },
      },
      { new: true }
    );

    if (!cancelledOrder) {
      const existing = await Order.findOne({ _id: req.params.orderId, user: req.user!._id }).lean();
      if (!existing) throw new AppError('Order not found', 404, 'ORDER_NOT_FOUND');
      throw new AppError(
        `Order cannot be cancelled once it is "${existing.fulfillmentStatus}"`,
        400,
        'CANNOT_CANCEL'
      );
    }

    await releaseOrderStock(
      cancelledOrder,
      'cancellation',
      `Order ${cancelledOrder.orderNumber} cancelled: ${reason}`,
      req.user!._id
    );
    if (cancelledOrder.pricing?.couponCode) {
      await releaseCouponUsageForOrder(cancelledOrder._id, cancelledOrder.pricing.couponCode);
    }

    if (cancelledOrder.paymentMethod === 'razorpay' && cancelledOrder.paymentStatus === 'paid') {
      await revokeDigitalDownloadsForOrder(
        cancelledOrder._id,
        `Order ${cancelledOrder.orderNumber} cancelled by customer`
      );
      const capturedPayment = await Payment.findOne({
        order: cancelledOrder._id,
        gateway: 'razorpay',
        status: 'captured',
      });
      if (capturedPayment) {
        let refundId: string | undefined;
        let refundSucceeded = false;
        if (capturedPayment.gatewayPaymentId) {
          try {
            const refundResult = await initiateRazorpayRefund(
              capturedPayment.gatewayPaymentId,
              cancelledOrder.pricing.grandTotal,
              { orderNumber: cancelledOrder.orderNumber, reason }
            );
            if (refundResult.configured && refundResult.refundId) {
              refundId = refundResult.refundId;
              refundSucceeded = true;
            }
          } catch (refundErr) {
            console.error('[OrderCancel] Razorpay auto-refund failed:', refundErr);
          }
        }

        if (refundSucceeded && refundId) {
          capturedPayment.status = 'refunded';
          capturedPayment.refundDetails = {
            refundId,
            amount: cancelledOrder.pricing.grandTotal,
            reason,
            status: 'processed',
            refundedAt: new Date(),
          };
          await capturedPayment.save();

          await Order.findByIdAndUpdate(cancelledOrder._id, {
            $set: { paymentStatus: 'refunded' },
            $push: {
              statusHistory: {
                status: 'cancelled',
                note: `Automatic Razorpay refund initiated (Ref: ${refundId})`,
                updatedBy: req.user!._id,
                timestamp: new Date(),
              },
            },
          });
        } else {
          capturedPayment.refundDetails = {
            amount: cancelledOrder.pricing.grandTotal,
            reason,
            status: 'pending_manual_review',
          };
          await capturedPayment.save();

          const superAdmins = await User.find({
            role: 'super_admin',
            accountStatus: 'active',
          })
            .select('_id')
            .lean();
          await Promise.all(
            superAdmins.map((adminUser) =>
              dispatchNotification({
                userId: adminUser._id,
                type: 'payment',
                title: `Refund Pending — ${cancelledOrder.orderNumber}`,
                message: `Paid order ${cancelledOrder.orderNumber} (₹${cancelledOrder.pricing.grandTotal}) was cancelled by the customer and requires refund reconciliation.`,
                link: '/admin/orders',
              }).catch(() => undefined)
            )
          );
        }
      }
    }

    const latestOrder = (await Order.findById(cancelledOrder._id)) || cancelledOrder;
    return sendSuccess(res, latestOrder, 'Order cancelled successfully');
  })
);

router.post(
  '/:orderId/return',
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const reason = String(req.body?.reason || '').trim();
    if (reason.length < 5) {
      throw new AppError('Please provide a valid reason for return request', 400, 'REASON_REQUIRED');
    }

    const order = await Order.findOne({ _id: req.params.orderId, user: req.user!._id });
    if (!order) throw new AppError('Order not found', 404, 'ORDER_NOT_FOUND');

    if (order.orderType === 'digital') {
      throw new AppError('Digital download orders are not eligible for physical return', 400, 'DIGITAL_NO_RETURN');
    }

    if (order.fulfillmentStatus !== 'delivered') {
      throw new AppError('Returns can only be requested after delivery', 400, 'NOT_DELIVERED');
    }

    order.fulfillmentStatus = 'return_requested';
    order.returnReason = reason;
    order.statusHistory.push({
      status: 'return_requested',
      note: `Customer requested return: ${reason}`,
      updatedBy: req.user!._id,
      timestamp: new Date(),
    });
    await order.save();

    return sendSuccess(res, order, 'Return request submitted');
  })
);

// Helper exported for auction settlement order confirmation
export { confirmPaidOrder };

export default router;
