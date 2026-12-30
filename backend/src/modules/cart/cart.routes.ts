import { Router } from 'express';
import { Types } from 'mongoose';
import { authenticate, AuthenticatedRequest } from '../../middlewares/auth';
import { validateRequest } from '../../middlewares/validateRequest';
import { Cart, ICart } from '../../models/Cart';
import { Product } from '../../models/Product';
import { prepareCheckoutItems } from '../../services/orderPreparationService';
import { calculateCustomFrameExtra, getRuntimePricingConfig } from '../../services/pricingService';
import { AppError } from '../../utils/AppError';
import { sendSuccess } from '../../utils/apiResponse';
import { asyncHandler } from '../../utils/asyncHandler';
import { addCartItemSchema, updateCartItemSchema } from '../../validators/commerce.validators';

const router = Router();
router.use(authenticate);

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

const findOrUpsertCart = async (
  query: { user: Types.ObjectId } | { guestSessionId: string }
): Promise<ICart> => {
  try {
    const cart = await Cart.findOneAndUpdate(
      query,
      { $setOnInsert: { ...query, items: [] } },
      { upsert: true, new: true }
    );
    if (cart) return cart;
  } catch (err: unknown) {
    if ((err as { code?: number })?.code !== 11000) {
      throw err;
    }
  }
  const existing = await Cart.findOne(query);
  if (!existing) {
    throw new AppError('Unable to initialize cart', 500, 'CART_INIT_FAILED');
  }
  return existing;
};

const getOrCreateCart = async (req: AuthenticatedRequest): Promise<ICart | null> => {
  if (req.user) {
    return findOrUpsertCart({ user: req.user._id });
  }
  const guestSessionId = getGuestSessionId(req);
  if (!guestSessionId) return null;

  return findOrUpsertCart({ guestSessionId });
};

const isCartConflictError = (err: unknown): boolean => {
  if (!err || typeof err !== 'object') return false;
  const candidate = err as { name?: string; code?: number };
  return candidate.name === 'VersionError' || candidate.code === 11000;
};

/** Retry cart mutations on Mongoose optimistic-locking or upsert collisions from parallel requests. */
const withCartRetry = async <T>(operation: () => Promise<T>, maxAttempts = 5): Promise<T> => {
  let attempt = 0;
  while (true) {
    attempt += 1;
    try {
      return await operation();
    } catch (err) {
      if (!isCartConflictError(err) || attempt >= maxAttempts) {
        throw err;
      }
    }
  }
};

export const hydrateCartSummary = async (
  cart: Pick<ICart, 'items' | 'appliedCouponCode'> | null,
  userId?: Types.ObjectId | string | null,
  shippingMethod = 'standard'
) => {
  if (!cart || cart.items.length === 0) {
    const runtimePricing = await getRuntimePricingConfig();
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
        freeShippingThreshold: runtimePricing.freeShippingThreshold,
        taxRatePercent: runtimePricing.taxRatePercent,
        taxTotal: 0,
        grandTotal: 0,
        currency: 'INR',
      },
    };
  }

  const prepared = await prepareCheckoutItems({
    sourceItems: cart.items.map((item) => ({
      cartItemId: item._id,
      productId: String(item.product),
      variantId: item.variantId ? String(item.variantId) : undefined,
      quantity: item.quantity,
      customConfig: item.customConfig,
    })),
    couponCode: cart.appliedCouponCode,
    userId,
    shippingMethod,
    strictCoupon: false,
    ignoreMissingProducts: true,
  });

  const hydratedItems = prepared.orderItems.map((item, idx) => {
    const meta = prepared.itemsMeta[idx];
    const customExtra = item.customConfig?.calculatedExtraPrice ?? 0;
    const baseUnit = item.effectiveUnitPrice - customExtra;

    return {
      _id: meta?.cartItemId,
      productId: item.product,
      slug: item.slug,
      title: item.title,
      image: item.image,
      productImage: meta?.productImage,
      productType: item.productType,
      variantId: item.variantId,
      variantLabel: item.variantLabel,
      availableStock: meta?.availableStock ?? 0,
      quantity: item.quantity,
      unitPrice: baseUnit,
      customExtra,
      effectiveUnitPrice: item.effectiveUnitPrice,
      lineTotal: item.lineTotal,
      customConfig: item.customConfig || null,
    };
  });

  return {
    items: hydratedItems,
    appliedCouponCode: prepared.verifiedCouponCode || null,
    couponError: prepared.couponError || null,
    hasPhysicalItems: prepared.hasPhysical,
    hasDigitalItems: prepared.hasDigital,
    codEligible: prepared.hasPhysical && !prepared.hasDigital && hydratedItems.length > 0,
    pricing: prepared.pricing,
  };
};

router.get(
  '/',
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const cart = req.user
      ? await Cart.findOne({ user: req.user._id }).lean()
      : getGuestSessionId(req)
      ? await Cart.findOne({ guestSessionId: getGuestSessionId(req) }).lean()
      : null;

    const shippingMethod = String(req.query.shippingMethod || 'standard');
    const summary = await hydrateCartSummary(cart, req.user?._id, shippingMethod);
    return sendSuccess(res, summary);
  })
);

router.post(
  '/items',
  validateRequest({ body: addCartItemSchema }),
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const { productId, variantId, quantity, customConfig } = req.body;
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

    const cart = await withCartRetry(async () => {
      const targetCart = await getOrCreateCart(req);
      if (!targetCart) {
        throw new AppError(
          'Missing guest session identifier (x-guest-session-id)',
          400,
          'GUEST_SESSION_REQUIRED'
        );
      }

      const existingIdx = targetCart.items.findIndex((item) => {
        const sameProduct = String(item.product) === String(product._id);
        const sameVariant = String(item.variantId || '') === String(selectedVariant?._id || '');
        const hasCustom = Boolean(item.customConfig || computedCustomConfig);
        return sameProduct && sameVariant && !hasCustom;
      });

      if (existingIdx > -1) {
        const nextQty = targetCart.items[existingIdx].quantity + quantity;
        if (product.productType !== 'digital' && selectedVariant && nextQty > selectedVariant.availableStock) {
          throw new AppError(
            `Only ${selectedVariant.availableStock} unit(s) currently available`,
            409,
            'INSUFFICIENT_STOCK'
          );
        }
        targetCart.items[existingIdx].quantity = nextQty;
      } else {
        targetCart.items.push({
          product: product._id,
          variantId: selectedVariant?._id,
          productType: product.productType,
          quantity,
          customConfig: computedCustomConfig,
          addedAt: new Date(),
        } as never);
      }

      await targetCart.save();
      return targetCart;
    });

    const summary = await hydrateCartSummary(cart, req.user?._id);
    return sendSuccess(res, summary, 'Added to cart', 201);
  })
);

router.patch(
  '/items/:itemId',
  validateRequest({ body: updateCartItemSchema }),
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const cart = await withCartRetry(async () => {
      const targetCart = await getOrCreateCart(req);
      if (!targetCart) throw new AppError('Cart not found', 404, 'CART_NOT_FOUND');

      const item = targetCart.items.find((i) => String(i._id) === req.params.itemId);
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

      await targetCart.save();
      return targetCart;
    });

    const summary = await hydrateCartSummary(cart, req.user?._id);
    return sendSuccess(res, summary, 'Cart updated');
  })
);

router.delete(
  '/items/:itemId',
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const cart = await withCartRetry(async () => {
      const targetCart = await getOrCreateCart(req);
      if (!targetCart) throw new AppError('Cart not found', 404, 'CART_NOT_FOUND');

      targetCart.items = targetCart.items.filter(
        (i) => String(i._id) !== req.params.itemId
      ) as typeof targetCart.items;
      await targetCart.save();
      return targetCart;
    });

    const summary = await hydrateCartSummary(cart, req.user?._id);
    return sendSuccess(res, summary, 'Item removed from cart');
  })
);

router.post(
  '/coupon',
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const code = String(req.body?.code || '').trim().toUpperCase();
    if (!code) throw new AppError('Coupon code is required', 400, 'COUPON_REQUIRED');

    const summary = await withCartRetry(async () => {
      const targetCart = await getOrCreateCart(req);
      if (!targetCart || targetCart.items.length === 0) {
        throw new AppError('Add items to your cart before applying a coupon', 400, 'EMPTY_CART');
      }

      const previousCode = targetCart.appliedCouponCode;
      targetCart.appliedCouponCode = code;
      const evaluated = await hydrateCartSummary(targetCart, req.user?._id);
      if (evaluated.couponError) {
        if (previousCode) {
          targetCart.appliedCouponCode = undefined;
          await targetCart.save();
        }
        throw new AppError(evaluated.couponError, 400, 'INVALID_COUPON');
      }

      await targetCart.save();
      return evaluated;
    });

    return sendSuccess(res, summary, `Coupon ${code} applied`);
  })
);

router.delete(
  '/coupon',
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const cart = await withCartRetry(async () => {
      const targetCart = await getOrCreateCart(req);
      if (targetCart) {
        targetCart.appliedCouponCode = undefined;
        await targetCart.save();
      }
      return targetCart;
    });
    const summary = await hydrateCartSummary(cart, req.user?._id);
    return sendSuccess(res, summary, 'Coupon removed');
  })
);

router.post(
  '/merge',
  authenticate,
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const guestSessionId = req.body?.guestSessionId || getGuestSessionId(req);
    const userCart = await withCartRetry(async () => {
      const targetCart = await findOrUpsertCart({ user: req.user!._id });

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

            const existing = targetCart.items.find(
              (uItem) =>
                String(uItem.product) === String(gItem.product) &&
                String(uItem.variantId || '') === String(variant?._id || '') &&
                !uItem.customConfig &&
                !gItem.customConfig
            );

            if (existing) {
              existing.quantity = Math.min(maxQty, existing.quantity + gItem.quantity);
            } else {
              targetCart.items.push({
                product: product._id,
                variantId: variant?._id,
                productType: product.productType,
                quantity: Math.min(maxQty, gItem.quantity),
                customConfig: gItem.customConfig,
                addedAt: new Date(),
              } as never);
            }
          }
          if (!targetCart.appliedCouponCode && guestCart.appliedCouponCode) {
            targetCart.appliedCouponCode = guestCart.appliedCouponCode;
          }
          await targetCart.save();
          await Cart.deleteOne({ _id: guestCart._id });
        }
      }

      return targetCart;
    });

    const summary = await hydrateCartSummary(userCart, req.user!._id);
    return sendSuccess(res, summary, 'Cart synchronized');
  })
);

router.delete(
  '/',
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const cart = await withCartRetry(async () => {
      const targetCart = await getOrCreateCart(req);
      if (targetCart) {
        targetCart.items = [];
        targetCart.appliedCouponCode = undefined;
        await targetCart.save();
      }
      return targetCart;
    });
    return sendSuccess(res, await hydrateCartSummary(cart, req.user?._id), 'Cart cleared');
  })
);

export default router;
