import { Types } from 'mongoose';
import { Coupon, ICoupon } from '../models/Coupon';
import { CouponRedemption } from '../models/CouponRedemption';
import { Order } from '../models/Order';
import { AppError } from '../utils/AppError';

export interface CouponValidationItem {
  productId: string;
  categoryId?: string;
  lineTotal: number;
}

export const validateAndComputeCoupon = async (params: {
  code: string;
  userId?: Types.ObjectId | string | null;
  guestEmail?: string;
  subtotal: number;
  items: CouponValidationItem[];
}): Promise<{ coupon: ICoupon; discountAmount: number }> => {
  const normalized = params.code.trim().toUpperCase();
  const coupon = await Coupon.findOne({ code: normalized });

  if (!coupon || !coupon.isActive) {
    throw new AppError('Invalid or inactive coupon code', 400, 'INVALID_COUPON');
  }

  const now = new Date();
  if (now < coupon.startDate) {
    throw new AppError('This coupon is not active yet', 400, 'COUPON_NOT_STARTED');
  }
  if (now > coupon.expiryDate) {
    throw new AppError('This coupon has expired', 400, 'COUPON_EXPIRED');
  }

  if (coupon.usageLimit && coupon.usedCount >= coupon.usageLimit) {
    throw new AppError('This coupon has reached its maximum usage limit', 400, 'COUPON_EXHAUSTED');
  }

  if (params.subtotal < coupon.minCartValue) {
    throw new AppError(
      `Minimum order value of ₹${coupon.minCartValue.toLocaleString('en-IN')} required for this coupon`,
      400,
      'COUPON_MIN_VALUE'
    );
  }

  if (params.userId || params.guestEmail) {
    const userFilter = params.userId
      ? { user: new Types.ObjectId(params.userId) }
      : { guestEmail: params.guestEmail?.toLowerCase() };

    if (coupon.firstOrderOnly) {
      const priorOrders = await Order.countDocuments({
        ...userFilter,
        paymentStatus: { $in: ['paid', 'pending'] },
        fulfillmentStatus: { $ne: 'cancelled' },
      });
      if (priorOrders > 0) {
        throw new AppError('This coupon is valid on first orders only', 400, 'COUPON_FIRST_ORDER_ONLY');
      }
    }

    const usedByUser = await Order.countDocuments({
      ...userFilter,
      'pricing.couponCode': normalized,
      fulfillmentStatus: { $ne: 'cancelled' },
    });

    if (usedByUser >= coupon.perCustomerLimit) {
      throw new AppError(
        'You have already used this coupon the maximum allowed times',
        400,
        'COUPON_USER_LIMIT'
      );
    }
  }

  let eligibleSubtotal = params.subtotal;
  const hasProductScope = coupon.applicableProducts.length > 0;
  const hasCategoryScope = coupon.applicableCategories.length > 0;

  if (hasProductScope || hasCategoryScope) {
    const productIds = new Set(coupon.applicableProducts.map((id) => String(id)));
    const categoryIds = new Set(coupon.applicableCategories.map((id) => String(id)));

    eligibleSubtotal = params.items.reduce((sum, item) => {
      const matchesProduct = hasProductScope && productIds.has(item.productId);
      const matchesCategory =
        hasCategoryScope && item.categoryId && categoryIds.has(item.categoryId);
      return matchesProduct || matchesCategory ? sum + item.lineTotal : sum;
    }, 0);

    if (eligibleSubtotal <= 0) {
      throw new AppError(
        'This coupon does not apply to the artworks currently in your cart',
        400,
        'COUPON_NOT_APPLICABLE'
      );
    }
  }

  const effectiveDiscountValue =
    coupon.discountType === 'percentage'
      ? Math.min(100, Math.max(0, coupon.discountValue))
      : Math.max(0, coupon.discountValue);

  let discountAmount =
    coupon.discountType === 'percentage'
      ? Math.round((eligibleSubtotal * effectiveDiscountValue) / 100)
      : Math.min(effectiveDiscountValue, eligibleSubtotal);

  if (coupon.maxDiscountAmount && discountAmount > coupon.maxDiscountAmount) {
    discountAmount = coupon.maxDiscountAmount;
  }

  discountAmount = Math.max(0, Math.min(discountAmount, params.subtotal));

  return { coupon, discountAmount };
};

export interface ClaimedCouponReservation {
  couponId: Types.ObjectId;
  orderId: Types.ObjectId;
  redemptionId?: Types.ObjectId;
}

/**
 * Atomically reserves both a global coupon usage slot and a per-customer redemption slot
 * before order persistence so parallel checkout bursts cannot bypass usageLimit or perCustomerLimit.
 */
export const claimCouponUsageForOrder = async (params: {
  couponId: Types.ObjectId;
  userId?: Types.ObjectId | string | null;
  orderId: Types.ObjectId;
}): Promise<ClaimedCouponReservation> => {
  const now = new Date();
  const claimedCoupon = await Coupon.findOneAndUpdate(
    {
      _id: params.couponId,
      isActive: true,
      startDate: { $lte: now },
      expiryDate: { $gt: now },
      $or: [
        { usageLimit: null },
        { usageLimit: { $exists: false } },
        { $expr: { $lt: ['$usedCount', '$usageLimit'] } },
      ],
    },
    { $inc: { usedCount: 1 } },
    { new: true }
  );

  if (!claimedCoupon) {
    throw new AppError(
      'This coupon has reached its maximum usage limit or is no longer active',
      400,
      'COUPON_EXHAUSTED'
    );
  }

  if (!params.userId) {
    return { couponId: claimedCoupon._id as Types.ObjectId, orderId: params.orderId };
  }

  const userObjId = new Types.ObjectId(params.userId);
  const perCustomerLimit = Math.max(1, claimedCoupon.perCustomerLimit || 1);

  try {
    if (claimedCoupon.firstOrderOnly) {
      const priorOrders = await Order.countDocuments({
        user: userObjId,
        paymentStatus: { $in: ['paid', 'pending'] },
        fulfillmentStatus: { $ne: 'cancelled' },
      });
      if (priorOrders > 0) {
        throw new AppError(
          'This coupon is valid on first orders only',
          400,
          'COUPON_FIRST_ORDER_ONLY'
        );
      }
    }

    const legacyNonCancelledUses = await Order.countDocuments({
      user: userObjId,
      'pricing.couponCode': claimedCoupon.code,
      fulfillmentStatus: { $ne: 'cancelled' },
    });

    const maxTrackedSlots = Math.min(perCustomerLimit, 100);
    for (let slot = legacyNonCancelledUses; slot < maxTrackedSlots; slot += 1) {
      try {
        const redemption = await CouponRedemption.create({
          coupon: claimedCoupon._id,
          user: userObjId,
          order: params.orderId,
          slot,
        });
        return {
          couponId: claimedCoupon._id as Types.ObjectId,
          orderId: params.orderId,
          redemptionId: redemption._id as Types.ObjectId,
        };
      } catch (err: unknown) {
        if ((err as { code?: number })?.code === 11000) {
          continue;
        }
        throw err;
      }
    }

    throw new AppError(
      'You have already used this coupon the maximum allowed times',
      400,
      'COUPON_USER_LIMIT'
    );
  } catch (err) {
    await Coupon.updateOne(
      { _id: claimedCoupon._id, usedCount: { $gt: 0 } },
      { $inc: { usedCount: -1 } }
    );
    throw err;
  }
};

export const releaseCouponUsageForOrder = async (
  orderId: Types.ObjectId | string,
  fallbackCouponCode?: string
): Promise<void> => {
  const deleted = await CouponRedemption.findOneAndDelete({
    order: new Types.ObjectId(orderId),
  });
  if (deleted) {
    await Coupon.updateOne(
      { _id: deleted.coupon, usedCount: { $gt: 0 } },
      { $inc: { usedCount: -1 } }
    );
    return;
  }
  if (fallbackCouponCode) {
    await Coupon.updateOne(
      { code: fallbackCouponCode.trim().toUpperCase(), usedCount: { $gt: 0 } },
      { $inc: { usedCount: -1 } }
    );
  }
};
