import crypto from 'crypto';
import { Router } from 'express';
import { Types } from 'mongoose';
import { z } from 'zod';
import { env } from '../../config/env';
import { authenticate, AuthenticatedRequest, optionalAuth } from '../../middlewares/auth';
import { validateRequest } from '../../middlewares/validateRequest';
import { Cart } from '../../models/Cart';
import { Coupon } from '../../models/Coupon';
import { IOrderItem, Order, OrderType } from '../../models/Order';
import { Payment } from '../../models/Payment';
import { Product } from '../../models/Product';
import { Shipment } from '../../models/Shipment';
import { validateAndComputeCoupon } from '../../services/couponService';
import { releaseOrderStock, reserveVariantStock } from '../../services/inventoryService';
import { dispatchNotification } from '../../services/notificationService';
import { confirmPaidOrder } from '../../services/orderLifecycleService';
import { calculateCustomFrameExtra, calculateOrderTotals } from '../../services/pricingService';
import { AppError } from '../../utils/AppError';
import { sendSuccess } from '../../utils/apiResponse';
import { asyncHandler } from '../../utils/asyncHandler';

const router = Router();

const addressInputSchema = z.object({
  fullName: z.string().trim().min(2).max(100),
  phone: z.string().trim().min(8).max(20),
  email: z
    .string()
    .trim()
    .email()
    .optional()
    .or(z.literal(''))
    .transform((v) => (v === '' ? undefined : v)),
  line1: z.string().trim().min(3).max(200),
  line2: z
    .string()
    .trim()
    .max(200)
    .optional()
    .or(z.literal(''))
    .transform((v) => (v === '' ? undefined : v)),
  city: z.string().trim().min(2).max(80),
  state: z.string().trim().min(2).max(80),
  postalCode: z.string().trim().min(4).max(15),
  country: z.string().trim().default('India'),
});

const createOrderSchema = z.object({
  guestEmail: z.string().trim().email().optional(),
  guestPhone: z.string().trim().min(8).max(20).optional(),
  shippingAddress: addressInputSchema.optional(),
  billingAddress: addressInputSchema.optional(),
  shippingMethod: z.enum(['standard', 'express', 'digital_instant']).default('standard'),
  paymentMethod: z.enum(['razorpay', 'cod']),
  couponCode: z.string().trim().optional(),
  notes: z.string().trim().max(500).optional(),
  directItems: z
    .array(
      z.object({
        productId: z.string().min(1),
        variantId: z.string().optional(),
        quantity: z.number().int().min(1).max(20),
        customConfig: z
          .object({
            frameDesign: z.string(),
            size: z.string(),
            material: z.string(),
            frameColor: z.string(),
            matOption: z.string(),
            uploadedImageUrl: z.string().optional(),
            uploadedImageFilename: z.string().optional(),
          })
          .optional(),
      })
    )
    .optional(),
});

const generateOrderNumber = (): string => {
  const d = new Date();
  const datePart = `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(
    d.getDate()
  ).padStart(2, '0')}`;
  const rand = crypto.randomBytes(3).toString('hex').toUpperCase();
  return `SA-${datePart}-${rand}`;
};

router.post(
  '/',
  optionalAuth,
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
    } = req.body;

    if (!req.user && !guestEmail) {
      throw new AppError(
        'Please sign in or provide a guest email address to place an order',
        400,
        'CUSTOMER_INFO_REQUIRED'
      );
    }

    const guestSessionId =
      typeof req.headers['x-guest-session-id'] === 'string'
        ? req.headers['x-guest-session-id']
        : req.cookies?.guestSessionId;

    const userCart = req.user
      ? await Cart.findOne({ user: req.user._id })
      : guestSessionId
      ? await Cart.findOne({ guestSessionId })
      : null;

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

    let hasPhysical = false;
    let hasDigital = false;
    let subtotal = 0;
    let physicalSubtotal = 0;

    const orderItems: IOrderItem[] = [];
    const couponItems = [];

    for (const reqItem of sourceItems) {
      const product = await Product.findOne({ _id: reqItem.productId, status: 'published' });
      if (!product) {
        throw new AppError('One or more items in your order are no longer available', 404, 'PRODUCT_NOT_FOUND');
      }

      const variant =
        (reqItem.variantId
          ? product.variants.find((v) => String(v._id) === reqItem.variantId)
          : product.variants[0]) || undefined;

      if (product.productType !== 'digital' && !variant) {
        throw new AppError(`Variant unavailable for ${product.title}`, 400, 'VARIANT_UNAVAILABLE');
      }

      const baseUnit = variant
        ? variant.discountPrice ?? variant.price
        : product.discountPrice ?? product.basePrice;

      const customExtra = reqItem.customConfig
        ? calculateCustomFrameExtra(reqItem.customConfig)
        : 0;
      const effectiveUnitPrice = baseUnit + customExtra;
      const lineTotal = effectiveUnitPrice * reqItem.quantity;

      subtotal += lineTotal;

      if (product.productType === 'digital') {
        hasDigital = true;
      } else {
        hasPhysical = true;
        physicalSubtotal += lineTotal;
      }

      couponItems.push({
        productId: String(product._id),
        categoryId: String(product.category),
        lineTotal,
      });

      orderItems.push({
        product: product._id,
        variantId: variant?._id,
        title: product.title,
        slug: product.slug,
        sku: variant?.sku || product.sku,
        image: reqItem.customConfig?.uploadedImageUrl || variant?.image || product.images[0]?.url,
        productType: product.productType,
        variantLabel: variant?.label || 'Digital Edition',
        quantity: reqItem.quantity,
        unitPrice: variant ? variant.price : product.basePrice,
        discountPrice: variant?.discountPrice ?? product.discountPrice,
        effectiveUnitPrice,
        lineTotal,
        weightGrams: variant?.weightGrams ?? 0,
        customConfig: reqItem.customConfig
          ? {
              ...reqItem.customConfig,
              calculatedExtraPrice: customExtra,
            }
          : undefined,
        digitalAsset: product.digitalAsset || undefined,
      });
    }

    if (hasDigital && paymentMethod === 'cod') {
      throw new AppError(
        'Cash on Delivery is not permitted for digital products or mixed orders containing digital downloads',
        400,
        'COD_NOT_ALLOWED_FOR_DIGITAL'
      );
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

    const effectiveCouponCode = couponCode || userCart?.appliedCouponCode;
    let discountTotal = 0;
    let appliedCouponId: Types.ObjectId | null = null;
    let verifiedCouponCode: string | undefined;

    if (effectiveCouponCode) {
      const result = await validateAndComputeCoupon({
        code: effectiveCouponCode,
        userId: req.user?._id,
        guestEmail,
        subtotal,
        items: couponItems,
      });
      discountTotal = result.discountAmount;
      appliedCouponId = result.coupon._id as Types.ObjectId;
      verifiedCouponCode = result.coupon.code;
    }

    const orderType: OrderType =
      hasPhysical && hasDigital ? 'mixed' : hasDigital ? 'digital' : 'physical';

    const pricing = calculateOrderTotals({
      subtotal,
      discountTotal,
      hasPhysicalItems: hasPhysical,
      physicalSubtotal,
      shippingMethod: orderType === 'digital' ? 'digital_instant' : shippingMethod,
    });

    const orderId = new Types.ObjectId();
    const reservedSoFar: Array<{ productId: Types.ObjectId; variantId?: Types.ObjectId; quantity: number }> = [];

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
    } catch (err) {
      // Roll back partial stock reservations safely
      for (const item of reservedSoFar) {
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
      throw err;
    }

    const reservationExpiresAt =
      paymentMethod === 'razorpay'
        ? new Date(Date.now() + env.reservationTimeoutMinutes * 60 * 1000)
        : undefined;

    const order = await Order.create({
      _id: orderId,
      orderNumber: generateOrderNumber(),
      user: req.user?._id || null,
      guestEmail: guestEmail || req.user?.email,
      guestPhone: guestPhone || req.user?.mobile,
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

    if (appliedCouponId) {
      await Coupon.findByIdAndUpdate(appliedCouponId, { $inc: { usedCount: 1 } });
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

      if (req.user) {
        await dispatchNotification({
          userId: req.user._id,
          type: 'order',
          title: `Order Placed — ${order.orderNumber}`,
          message: `Your Cash on Delivery order of ₹${order.pricing.grandTotal.toLocaleString('en-IN')} has been received.`,
          link: `/account/orders/${order._id}`,
          emailTo: req.user.email,
          emailSubject: `Order Received — ${order.orderNumber}`,
          emailBodyHtml: `<p>Thank you, ${req.user.name}. Your order <strong>${order.orderNumber}</strong> is being prepared at our framing atelier.</p>`,
          ctaLabel: 'Track Order',
          ctaUrl: `${env.frontendUrl}/orders/${order._id}/track`,
        });
      }
    }

    return sendSuccess(res, order, 'Order created successfully', 201);
  })
);

router.post(
  '/track-lookup',
  asyncHandler(async (req, res) => {
    const orderNumber = String(req.body?.orderNumber || '').trim().toUpperCase();
    const email = String(req.body?.email || '').trim().toLowerCase();

    if (!orderNumber || !email) {
      throw new AppError('Order number and email are required', 400, 'LOOKUP_FIELDS_REQUIRED');
    }

    const order = await Order.findOne({ orderNumber }).populate('shipmentRef').lean();
    if (!order) {
      throw new AppError('Order not found', 404, 'ORDER_NOT_FOUND');
    }

    const matchesGuest = order.guestEmail?.toLowerCase() === email;
    const matchesShipping = order.shippingAddressSnapshot?.email?.toLowerCase() === email;
    if (!matchesGuest && !matchesShipping) {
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

router.use(authenticate);

router.get(
  '/',
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const page = Math.max(1, Number(req.query.page || 1));
    const limit = Math.min(30, Math.max(1, Number(req.query.limit || 10)));

    const [orders, total] = await Promise.all([
      Order.find({ user: req.user!._id })
        .populate('shipmentRef')
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),
      Order.countDocuments({ user: req.user!._id }),
    ]);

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
      .lean();

    if (!order) throw new AppError('Order not found', 404, 'ORDER_NOT_FOUND');
    return sendSuccess(res, order);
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

    return sendSuccess(res, {
      invoiceNumber: `INV-${order.orderNumber}`,
      issuedAt: order.createdAt,
      seller: {
        brand: 'STORY ART Gallery & Framing Atelier',
        tagline: 'Every Frame Tells a Story',
        gstin: '27AABCS1429B1Z5',
        address: 'Kala Ghoda Art Precinct, Mumbai, Maharashtra 400001, India',
      },
      buyer: order.billingAddressSnapshot || order.shippingAddressSnapshot,
      orderNumber: order.orderNumber,
      items: order.items,
      pricing: order.pricing,
      paymentMethod: order.paymentMethod,
      paymentStatus: order.paymentStatus,
    });
  })
);

router.post(
  '/:orderId/cancel',
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const reason = String(req.body?.reason || 'Cancelled by customer').trim();
    const order = await Order.findOne({ _id: req.params.orderId, user: req.user!._id });
    if (!order) throw new AppError('Order not found', 404, 'ORDER_NOT_FOUND');

    const cancellable = ['order_placed', 'payment_confirmed', 'processing'];
    if (!cancellable.includes(order.fulfillmentStatus)) {
      throw new AppError(
        `Order cannot be cancelled once it is "${order.fulfillmentStatus}"`,
        400,
        'CANNOT_CANCEL'
      );
    }

    await releaseOrderStock(order, 'cancellation', `Order ${order.orderNumber} cancelled: ${reason}`, req.user!._id);
    order.fulfillmentStatus = 'cancelled';
    order.cancellationReason = reason;
    order.statusHistory.push({
      status: 'cancelled',
      note: reason,
      updatedBy: req.user!._id,
      timestamp: new Date(),
    });
    await order.save();

    return sendSuccess(res, order, 'Order cancelled successfully');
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
