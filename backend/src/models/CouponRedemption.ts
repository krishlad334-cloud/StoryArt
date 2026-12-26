import mongoose, { Document, Schema, Types } from 'mongoose';

export interface ICouponRedemption extends Document {
  coupon: Types.ObjectId;
  user: Types.ObjectId;
  order: Types.ObjectId;
  slot: number;
  createdAt: Date;
}

const couponRedemptionSchema = new Schema<ICouponRedemption>(
  {
    coupon: { type: Schema.Types.ObjectId, ref: 'Coupon', required: true },
    user: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    order: { type: Schema.Types.ObjectId, ref: 'Order', required: true },
    slot: { type: Number, required: true, min: 0 },
  },
  { timestamps: { createdAt: true, updatedAt: false }, collection: 'couponRedemptions' }
);

couponRedemptionSchema.index({ coupon: 1, user: 1, slot: 1 }, { unique: true });
couponRedemptionSchema.index({ order: 1 });

export const CouponRedemption =
  (mongoose.models.CouponRedemption as mongoose.Model<ICouponRedemption> | undefined) ||
  mongoose.model<ICouponRedemption>('CouponRedemption', couponRedemptionSchema);
