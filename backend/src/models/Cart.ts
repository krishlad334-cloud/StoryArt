import mongoose, { Document, Schema, Types } from 'mongoose';

export interface ICustomFrameConfig {
  frameDesign: string;
  size: string;
  material: string;
  frameColor: string;
  matOption: string;
  uploadedImageUrl?: string;
  uploadedImageFilename?: string;
  calculatedExtraPrice: number;
  previewSummary?: string;
}

export interface ICartItem {
  _id: Types.ObjectId;
  product: Types.ObjectId;
  variantId?: Types.ObjectId;
  productType: 'physical' | 'digital' | 'customizable';
  quantity: number;
  customConfig?: ICustomFrameConfig;
  addedAt: Date;
}

export interface ICart extends Document {
  user?: Types.ObjectId;
  guestSessionId?: string;
  items: ICartItem[];
  appliedCouponCode?: string;
  createdAt: Date;
  updatedAt: Date;
}

const customFrameConfigSchema = new Schema<ICustomFrameConfig>(
  {
    frameDesign: { type: String, required: true },
    size: { type: String, required: true },
    material: { type: String, required: true },
    frameColor: { type: String, required: true },
    matOption: { type: String, required: true },
    uploadedImageUrl: { type: String },
    uploadedImageFilename: { type: String },
    calculatedExtraPrice: { type: Number, default: 0, min: 0 },
    previewSummary: { type: String },
  },
  { _id: false }
);

const cartItemSchema = new Schema<ICartItem>({
  product: { type: Schema.Types.ObjectId, ref: 'Product', required: true },
  variantId: { type: Schema.Types.ObjectId },
  productType: {
    type: String,
    enum: ['physical', 'digital', 'customizable'],
    required: true,
  },
  quantity: { type: Number, required: true, min: 1, max: 50 },
  customConfig: { type: customFrameConfigSchema },
  addedAt: { type: Date, default: Date.now },
});

const cartSchema = new Schema<ICart>(
  {
    user: { type: Schema.Types.ObjectId, ref: 'User', sparse: true, unique: true },
    guestSessionId: { type: String, sparse: true, unique: true },
    items: { type: [cartItemSchema], default: [] },
    appliedCouponCode: { type: String, uppercase: true, trim: true },
  },
  { timestamps: true, collection: 'carts' }
);

export const Cart = mongoose.model<ICart>('Cart', cartSchema);
