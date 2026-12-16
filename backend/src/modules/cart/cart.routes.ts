import { Router } from 'express';
import { Types } from 'mongoose';
import { z } from 'zod';
import { authenticate, AuthenticatedRequest, optionalAuth } from '../../middlewares/auth';
import { validateRequest } from '../../middlewares/validateRequest';
import { Cart, ICart } from '../../models/Cart';
import { IProduct, Product } from '../../models/Product';
import { validateAndComputeCoupon } from '../../services/couponService';
import { calculateCustomFrameExtra, calculateOrderTotals } from '../../services/pricingService';
import { AppError } from '../../utils/AppError';
import { sendSuccess } from '../../utils/apiResponse';
import { asyncHandler } from '../../utils/asyncHandler';

const router = Router();
router.use(optionalAuth);

const addItemSchema = z.object({
  productId: z.string().min(1),
  variantId: z.string().optional(),
  quantity: z.number().int().min(1).max(20).default(1),
  customConfig: z
    .object({
      frameDesign: z.string().min(1),
      size: z.string().min(1),
      material: z.string().min(1),
      frameColor: z.string().min(1),
      matOption: z.string().min(1),
      uploadedImageUrl: z.string().optional(),
      uploadedImageFilename: z.string().optional(),
      previewSummary: z.string().optional(),
    })
    .optional(),
});

const updateItemSchema = z.object({
  quantity: z.number().int().min(1).max(20).optional(),
  variantId: z.string().optional(),
});

const getGuestSessionId = (req: AuthenticatedRequest): string | null => {
  const headerId = req.headers['x-guest-session-id'];
  if (typeof headerId === 'string' && headerId.trim().length >= 8) {
    return headerId.trim();
  }
  const cookieId = req.cookies?.guestSessionId;
  if (typeof cookieId === 'string' && cookieId.trim().length >= 8) {
    return cookieId.trim();
  }
  return null;
};

const getOrCreateCart = async (req: AuthenticatedRequest): Promise<ICart | null> => {
  if (req.user) {
    let cart = await Cart.findOne({ user: req.user._id });
    if (!cart) {
      cart = await Cart.create({ user: req.user._id, items: [] });
    }
    return cart;
  }
  const guestSessionId = getGuestSessionId(req);
  if (!guestSessionId) return null;

  let cart = await Cart.findOne({ guestSessionId });
  if (!cart) {
    cart = await Cart.create({ guestSessionId, items: [] });
  }
  return cart;
};

export const hydrateCartSummary = async (
  cart: ICart | null,
  userId?: Types.ObjectId | string | null,
  shippingMethod = 'standard'
) => {
  if (!cart || cart.items.length === 0) {
    return {
      items: [],
      appliedCouponCode: cart?.appliedCouponCode || null,
      couponError: null,
      hasPhysicalItems: false,
      hasDigitalItems: false,
      codEligible: false,
      pricing: {
        subtotal: 0,
        discountTotal: 0,
        shippingFee: 0,
        taxRatePercent: 12,
        taxTotal: 0,
        grandTotal: 0,
        currency: 'INR',
      },
    };
  }

  const productIds = cart.items.map((item) => item.product);
  const products = await Product.find({ _id: { $in: productIds }, status: 'published' }).lean();
  const productMap = new Map(products.map((p) => [String(p._id), p]));

  let subtotal = 0;
  let physicalSubtotal = 0;
  let hasPhysicalItems = false;
  let hasDigitalItems = false;

  const hydratedItems = [];
  const couponItems = [];

  for (const item of cart.items) {
    const product = productMap.get(String(item.product)) as (IProduct & { _id: Types.ObjectId }) | undefined;
    if (!product) continue;

    const variant =
      product.variants.find((v) => String(v._id) === String(item.variantId)) ||
      product.variants[0];

    const baseUnit = variant
      ? variant.discountPrice ?? variant.price
      : product.discountPrice ?? product.basePrice;

    const customExtra = item.customConfig
      ? calculateCustomFrameExtra(item.customConfig)
      : 0;

    const effectiveUnitPrice = baseUnit + customExtra;
    const lineTotal = effectiveUnitPrice * item.quantity;
    subtotal += lineTotal;

    if (product.productType === 'digital') {
      hasDigitalItems = true;
    } else {
      hasPhysicalItems = true;
      physicalSubtotal += lineTotal;
    }

    couponItems.push({
      productId: String(product._id),
      categoryId: String(product.category),
      lineTotal,
    });

    hydratedItems.push({
      _id: item._id,
      productId: product._id,
      slug: product.slug,
      title: product.title,
      image: item.customConfig?.uploadedImageUrl || variant?.image || product.images[0]?.url,
      productImage: variant?.image || product.images[0]?.url,
      productType: product.productType,
      variantId: variant?._id,
      variantLabel: variant?.label || 'Standard',
      availableStock: product.productType === 'digital' ? 999 : variant?.availableStock ?? 0,
      quantity: item.quantity,
      unitPrice: baseUnit,
      customExtra,
      effectiveUnitPrice,
      lineTotal,
      customConfig: item.customConfig || null,
    });
  }

  let discountTotal = 0;
  let validCouponCode: string | null = cart.appliedCouponCode || null;
  let couponError: string | null = null;

  if (cart.appliedCouponCode && hydratedItems.length > 0) {
    try {
      const couponResult = await validateAndComputeCoupon({
        code: cart.appliedCouponCode,
        userId,
        subtotal,
        items: couponItems,
      });
      discountTotal = couponResult.discountAmount;
    } catch (err) {
      validCouponCode = null;
      couponError = err instanceof Error ? err.message : 'Coupon invalid';
    }
  }

  const pricing = calculateOrderTotals({
    subtotal,
    discountTotal,
    hasPhysicalItems,
    physicalSubtotal,
    shippingMethod,
  });

  return {
    items: hydratedItems,
    appliedCouponCode: validCouponCode,
    couponError,
    hasPhysicalItems,
    hasDigitalItems,
    codEligible: hasPhysicalItems && !hasDigitalItems && hydratedItems.length > 0,
    pricing,
  };
};

router.get(
  '/',
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const cart = req.user
      ? await Cart.findOne({ user: req.user._id })
      : getGuestSessionId(req)
      ? await Cart.findOne({ guestSessionId: getGuestSessionId(req) })
      : null;

    const shippingMethod = String(req.query.shippingMethod || 'standard');
    const summary = await hydrateCartSummary(cart, req.user?._id, shippingMethod);
    return sendSuccess(res, summary);
  })
);

router.post(
  '/items',
  validateRequest({ body: addItemSchema }),
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const { productId, variantId, quantity, customConfig } = req.body;
    const cart = await getOrCreateCart(req);
    if (!cart) {
      throw new AppError(
        'Missing guest session identifier (x-guest-session-id)',
        400,
        'GUEST_SESSION_REQUIRED'
      );
    }

    const product = await Product.findOne({ _id: productId, status: 'published' });
    if (!product) {
      throw new AppError('Product not found or unavailable', 404, 'PRODUCT_NOT_FOUND');
    }

    const selectedVariant =
      (variantId
        ? product.variants.find((v) => String(v._id) === variantId)
        : product.variants[0]) || undefined;

    if (product.productType !== 'digital') {
      if (!selectedVariant) {
        throw new AppError('No active variant available for this product', 400, 'NO_VARIANT');
      }
      if (selectedVariant.availableStock < quantity) {
        throw new AppError(
          `Only ${selectedVariant.availableStock} unit(s) currently available`,
          409,
          'INSUFFICIENT_STOCK'
        );
      }
    }

    const computedCustomConfig = customConfig
      ? {
          ...customConfig,
          calculatedExtraPrice: calculateCustomFrameExtra(customConfig),
        }
      : undefined;

    const existingIdx = cart.items.findIndex((item) => {
      const sameProduct = String(item.product) === String(product._id);
      const sameVariant = String(item.variantId || '') === String(selectedVariant?._id || '');
      const hasCustom = Boolean(item.customConfig || computedCustomConfig);
      return sameProduct && sameVariant && !hasCustom;
    });

    if (existingIdx > -1) {
      const nextQty = cart.items[existingIdx].quantity + quantity;
      if (product.productType !== 'digital' && selectedVariant && nextQty > selectedVariant.availableStock) {
        throw new AppError(
          `Only ${selectedVariant.availableStock} unit(s) currently available`,
          409,
          'INSUFFICIENT_STOCK'
        );
      }
      cart.items[existingIdx].quantity = nextQty;
    } else {
      cart.items.push({
        product: product._id,
        variantId: selectedVariant?._id,
        productType: product.productType,
        quantity,
        customConfig: computedCustomConfig,
        addedAt: new Date(),
      } as never);
    }

    await cart.save();
    const summary = await hydrateCartSummary(cart, req.user?._id);
    return sendSuccess(res, summary, 'Added to cart', 201);
  })
);

router.patch(
  '/items/:itemId',
  validateRequest({ body: updateItemSchema }),
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const cart = await getOrCreateCart(req);
    if (!cart) throw new AppError('Cart not found', 404, 'CART_NOT_FOUND');

    const item = cart.items.find((i) => String(i._id) === req.params.itemId);
    if (!item) throw new AppError('Cart item not found', 404, 'ITEM_NOT_FOUND');

    const product = await Product.findById(item.product);
    if (!product) throw new AppError('Product not found', 404, 'PRODUCT_NOT_FOUND');

    if (req.body.variantId) {
      const v = product.variants.find((vr) => String(vr._id) === req.body.variantId);
      if (!v) throw new AppError('Variant not found', 404, 'VARIANT_NOT_FOUND');
      item.variantId = v._id;
    }

    const activeVariant =
      product.variants.find((v) => String(v._id) === String(item.variantId)) ||
      product.variants[0];

    if (req.body.quantity !== undefined) {
      if (
        product.productType !== 'digital' &&
        activeVariant &&
        req.body.quantity > activeVariant.availableStock
      ) {
        throw new AppError(
          `Only ${activeVariant.availableStock} unit(s) available`,
          409,
          'INSUFFICIENT_STOCK'
        );
      }
      item.quantity = req.body.quantity;
    }

    await cart.save();
    const summary = await hydrateCartSummary(cart, req.user?._id);
    return sendSuccess(res, summary, 'Cart updated');
  })
);

router.delete(
  '/items/:itemId',
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const cart = await getOrCreateCart(req);
    if (!cart) throw new AppError('Cart not found', 404, 'CART_NOT_FOUND');

    cart.items = cart.items.filter((i) => String(i._id) !== req.params.itemId) as typeof cart.items;
    await cart.save();

    const summary = await hydrateCartSummary(cart, req.user?._id);
    return sendSuccess(res, summary, 'Item removed from cart');
  })
);

router.post(
  '/coupon',
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const code = String(req.body?.code || '').trim().toUpperCase();
    if (!code) throw new AppError('Coupon code is required', 400, 'COUPON_REQUIRED');

    const cart = await getOrCreateCart(req);
    if (!cart || cart.items.length === 0) {
      throw new AppError('Add items to your cart before applying a coupon', 400, 'EMPTY_CART');
    }

    cart.appliedCouponCode = code;
    const summary = await hydrateCartSummary(cart, req.user?._id);
    if (summary.couponError) {
      cart.appliedCouponCode = undefined;
      await cart.save();
      throw new AppError(summary.couponError, 400, 'INVALID_COUPON');
    }

    await cart.save();
    return sendSuccess(res, summary, `Coupon ${code} applied`);
  })
);

router.delete(
  '/coupon',
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const cart = await getOrCreateCart(req);
    if (cart) {
      cart.appliedCouponCode = undefined;
      await cart.save();
    }
    const summary = await hydrateCartSummary(cart, req.user?._id);
    return sendSuccess(res, summary, 'Coupon removed');
  })
);

router.post(
  '/merge',
  authenticate,
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const guestSessionId = req.body?.guestSessionId || getGuestSessionId(req);
    let userCart = await Cart.findOne({ user: req.user!._id });
    if (!userCart) {
      userCart = await Cart.create({ user: req.user!._id, items: [] });
    }

    if (guestSessionId) {
      const guestCart = await Cart.findOne({ guestSessionId });
      if (guestCart && guestCart.items.length > 0) {
        for (const gItem of guestCart.items) {
          const product = await Product.findOne({ _id: gItem.product, status: 'published' });
          if (!product) continue;

          const variant =
            product.variants.find((v) => String(v._id) === String(gItem.variantId)) ||
            product.variants[0];

          const maxQty = product.productType === 'digital' ? 20 : variant?.availableStock ?? 0;
          if (maxQty <= 0) continue;

          const existing = userCart.items.find(
            (uItem) =>
              String(uItem.product) === String(gItem.product) &&
              String(uItem.variantId || '') === String(variant?._id || '') &&
              !uItem.customConfig &&
              !gItem.customConfig
          );

          if (existing) {
            existing.quantity = Math.min(maxQty, existing.quantity + gItem.quantity);
          } else {
            userCart.items.push({
              product: product._id,
              variantId: variant?._id,
              productType: product.productType,
              quantity: Math.min(maxQty, gItem.quantity),
              customConfig: gItem.customConfig,
              addedAt: new Date(),
            } as never);
          }
        }
        if (!userCart.appliedCouponCode && guestCart.appliedCouponCode) {
          userCart.appliedCouponCode = guestCart.appliedCouponCode;
        }
        await userCart.save();
        await Cart.deleteOne({ _id: guestCart._id });
      }
    }

    const summary = await hydrateCartSummary(userCart, req.user!._id);
    return sendSuccess(res, summary, 'Cart synchronized');
  })
);

router.delete(
  '/',
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const cart = await getOrCreateCart(req);
    if (cart) {
      cart.items = [];
      cart.appliedCouponCode = undefined;
      await cart.save();
    }
    return sendSuccess(res, await hydrateCartSummary(cart, req.user?._id), 'Cart cleared');
  })
);

export default router;
