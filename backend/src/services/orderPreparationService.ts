import { Types } from 'mongoose';
import { IOrderItem } from '../models/Order';
import { Product } from '../models/Product';
import { validateAndComputeCoupon } from './couponService';
import {
  calculateCustomFrameExtra,
  calculateOrderTotals,
  getRuntimePricingConfig,
} from './pricingService';
import { AppError } from '../utils/AppError';

export interface CustomFrameConfigInput {
  frameDesign: string;
  size: string;
  material: string;
  frameColor: string;
  matOption: string;
  uploadedImageUrl?: string;
  uploadedImageFilename?: string;
  previewSummary?: string;
}

export interface RequestedOrderItem {
  cartItemId?: unknown;
  productId: string;
  variantId?: string;
  quantity: number;
  customConfig?: CustomFrameConfigInput;
}

export interface CartItemExtraMeta {
  cartItemId?: unknown;
  productImage?: string;
  availableStock: number;
}

export interface PreparedOrderSummary {
  orderItems: IOrderItem[];
  itemsMeta: CartItemExtraMeta[];
  couponItems: Array<{ productId: string; categoryId: string; lineTotal: number }>;
  subtotal: number;
  physicalSubtotal: number;
  hasPhysical: boolean;
  hasDigital: boolean;
  discountTotal: number;
  appliedCouponId: Types.ObjectId | null;
  verifiedCouponCode?: string;
  couponError?: string;
  pricing: ReturnType<typeof calculateOrderTotals>;
}

/**
 * Resolves live catalog pricing, variant stock, custom frame surcharges, coupons,
 * shipping, and GST totals from authoritative database records.
 */
export const prepareCheckoutItems = async (params: {
  sourceItems: RequestedOrderItem[];
  couponCode?: string | null;
  userId?: Types.ObjectId | string | null;
  guestEmail?: string;
  shippingMethod?: string;
  strictCoupon?: boolean;
  ignoreMissingProducts?: boolean;
}): Promise<PreparedOrderSummary> => {
  const {
    sourceItems,
    couponCode,
    userId,
    guestEmail,
    shippingMethod = 'standard',
    strictCoupon = true,
    ignoreMissingProducts = false,
  } = params;

  const productIds = sourceItems.map((i) => i.productId);
  const products = await Product.find({ _id: { $in: productIds }, status: 'published' }).lean();
  type LeanProduct = (typeof products)[number];
  const productMap = new Map<string, LeanProduct>(products.map((p) => [String(p._id), p]));

  let hasPhysical = false;
  let hasDigital = false;
  let subtotal = 0;
  let physicalSubtotal = 0;

  const orderItems: IOrderItem[] = [];
  const itemsMeta: CartItemExtraMeta[] = [];
  const couponItems: Array<{ productId: string; categoryId: string; lineTotal: number }> = [];

  for (const reqItem of sourceItems) {
    const product = productMap.get(String(reqItem.productId));
    if (!product) {
      if (ignoreMissingProducts) continue;
      throw new AppError(
        'One or more items in your order are no longer available',
        404,
        'PRODUCT_NOT_FOUND'
      );
    }

    const variant =
      (reqItem.variantId
        ? product.variants.find((v) => String(v._id) === String(reqItem.variantId))
        : product.variants[0]) || undefined;

    if (product.productType !== 'digital' && !variant) {
      throw new AppError(`Variant unavailable for ${product.title}`, 400, 'VARIANT_UNAVAILABLE');
    }

    const rawUnitPrice = variant ? variant.price : product.basePrice;
    const rawDiscountPrice = variant ? variant.discountPrice : product.discountPrice;
    const safeDiscountPrice =
      typeof rawDiscountPrice === 'number' &&
      Number.isFinite(rawDiscountPrice) &&
      rawDiscountPrice > 0 &&
      rawDiscountPrice < rawUnitPrice
        ? rawDiscountPrice
        : undefined;
    const baseUnit = safeDiscountPrice ?? rawUnitPrice;

    const customExtra = reqItem.customConfig ? calculateCustomFrameExtra(reqItem.customConfig) : 0;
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
      variantLabel: variant?.label || (product.productType === 'digital' ? 'Digital Edition' : 'Standard'),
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

    itemsMeta.push({
      cartItemId: reqItem.cartItemId,
      productImage: variant?.image || product.images[0]?.url,
      availableStock: product.productType === 'digital' ? 999 : variant?.availableStock ?? 0,
    });
  }

  let discountTotal = 0;
  let appliedCouponId: Types.ObjectId | null = null;
  let verifiedCouponCode: string | undefined;
  let couponError: string | undefined;

  if (couponCode && orderItems.length > 0) {
    try {
      const couponResult = await validateAndComputeCoupon({
        code: couponCode,
        userId,
        guestEmail,
        subtotal,
        items: couponItems,
      });
      discountTotal = couponResult.discountAmount;
      appliedCouponId = couponResult.coupon._id as Types.ObjectId;
      verifiedCouponCode = couponResult.coupon.code;
    } catch (err) {
      if (strictCoupon) throw err;
      couponError = err instanceof Error ? err.message : 'Coupon invalid';
    }
  }

  const effectiveShippingMethod = !hasPhysical && hasDigital ? 'digital_instant' : shippingMethod;
  const runtimePricingConfig = await getRuntimePricingConfig();
  const pricing = calculateOrderTotals({
    subtotal,
    discountTotal,
    hasPhysicalItems: hasPhysical,
    physicalSubtotal,
    shippingMethod: effectiveShippingMethod,
    config: runtimePricingConfig,
  });

  return {
    orderItems,
    itemsMeta,
    couponItems,
    subtotal,
    physicalSubtotal,
    hasPhysical,
    hasDigital,
    discountTotal,
    appliedCouponId,
    verifiedCouponCode,
    couponError,
    pricing,
  };
};
