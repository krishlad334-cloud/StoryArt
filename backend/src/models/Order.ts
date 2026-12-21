import mongoose, { Document, Schema, Types } from 'mongoose';
import { ICustomFrameConfig } from './Cart';

export type OrderType = 'physical' | 'digital' | 'mixed' | 'auction';

export type FulfillmentStatus =
  | 'order_placed'
  | 'payment_confirmed'
  | 'processing'
  | 'packed'
  | 'shipped'
  | 'out_for_delivery'
  | 'delivered'
  | 'cancelled'
  | 'return_requested'
  | 'returned'
  | 'refund_initiated'
  | 'refunded';

export interface IOrderItem {
  product?: Types.ObjectId;
  variantId?: Types.ObjectId;
  title: string;
  slug?: string;
  sku: string;
  image?: string;
  productType: 'physical' | 'digital' | 'customizable' | 'auction';
  variantLabel?: string;
  quantity: number;
  unitPrice: number;
  discountPrice?: number;
  effectiveUnitPrice: number;
  lineTotal: number;
  weightGrams: number;
  customConfig?: ICustomFrameConfig;
  digitalAsset?: Types.ObjectId;
}

export interface IOrderAddressSnapshot {
  fullName: string;
  phone: string;
  email?: string;
  line1: string;
  line2?: string;
  city: string;
  state: string;
  postalCode: string;
  country: string;
}

export interface IOrderStatusHistoryEntry {
  status: FulfillmentStatus;
  note: string;
  updatedBy?: Types.ObjectId;
  timestamp: Date;
}

export interface IOrder extends Document {
  orderNumber: string;
  idempotencyKey?: string;
  user?: Types.ObjectId | null;
  guestSessionId?: string;
  guestEmail?: string;
  guestPhone?: string;
  orderType: OrderType;
  items: IOrderItem[];
  pricing: {
    subtotal: number;
    discountTotal: number;
    couponCode?: string;
    shippingFee: number;
    taxRatePercent: number;
    taxTotal: number;
    grandTotal: number;
    currency: string;
  };
  shippingAddressSnapshot?: IOrderAddressSnapshot;
  billingAddressSnapshot?: IOrderAddressSnapshot;
  shippingMethod: string;
  paymentMethod: 'razorpay' | 'cod';
  paymentStatus: 'pending' | 'paid' | 'failed' | 'refunded' | 'partially_refunded';
  paymentRef?: Types.ObjectId;
  shipmentRef?: Types.ObjectId;
  fulfillmentStatus: FulfillmentStatus;
  digitalFulfillmentStatus: 'not_applicable' | 'pending' | 'released' | 'revoked';
  auctionRef?: Types.ObjectId;
  reservationExpiresAt?: Date;
  inventoryReserved: boolean;
  inventoryFinalized: boolean;
  confirmationEmailSentAt?: Date;
  statusHistory: IOrderStatusHistoryEntry[];
  cancellationReason?: string;
  returnReason?: string;
  notes?: string;
  createdAt: Date;
  updatedAt: Date;
}

const addressSnapshotSchema = new Schema<IOrderAddressSnapshot>(
  {
    fullName: { type: String, required: true },
    phone: { type: String, required: true },
    email: { type: String },
    line1: { type: String, required: true },
    line2: { type: String },
    city: { type: String, required: true },
    state: { type: String, required: true },
    postalCode: { type: String, required: true },
    country: { type: String, default: 'India' },
  },
  { _id: false }
);

const orderItemSchema = new Schema<IOrderItem>(
  {
    product: { type: Schema.Types.ObjectId, ref: 'Product' },
    variantId: { type: Schema.Types.ObjectId },
    title: { type: String, required: true },
    slug: { type: String },
    sku: { type: String, required: true },
    image: { type: String },
    productType: {
      type: String,
      enum: ['physical', 'digital', 'customizable', 'auction'],
      required: true,
    },
    variantLabel: { type: String },
    quantity: { type: Number, required: true, min: 1 },
    unitPrice: { type: Number, required: true, min: 0 },
    discountPrice: { type: Number, min: 0 },
    effectiveUnitPrice: { type: Number, required: true, min: 0 },
    lineTotal: { type: Number, required: true, min: 0 },
    weightGrams: { type: Number, default: 0 },
    customConfig: { type: Schema.Types.Mixed },
    digitalAsset: { type: Schema.Types.ObjectId, ref: 'DigitalAsset' },
  },
  { _id: false }
);

const orderSchema = new Schema<IOrder>(
  {
    orderNumber: { type: String, required: true, unique: true, index: true },
    idempotencyKey: { type: String, unique: true, sparse: true },
    user: { type: Schema.Types.ObjectId, ref: 'User', default: null, index: true },
    guestSessionId: { type: String, select: false, index: true },
    guestEmail: { type: String, lowercase: true, trim: true },
    guestPhone: { type: String, trim: true },
    orderType: {
      type: String,
      enum: ['physical', 'digital', 'mixed', 'auction'],
      required: true,
      index: true,
    },
    items: { type: [orderItemSchema], required: true },
    pricing: {
      subtotal: { type: Number, required: true, min: 0 },
      discountTotal: { type: Number, default: 0, min: 0 },
      couponCode: { type: String },
      shippingFee: { type: Number, default: 0, min: 0 },
      taxRatePercent: { type: Number, default: 12 },
      taxTotal: { type: Number, default: 0, min: 0 },
      grandTotal: { type: Number, required: true, min: 0 },
      currency: { type: String, default: 'INR' },
    },
    shippingAddressSnapshot: { type: addressSnapshotSchema },
    billingAddressSnapshot: { type: addressSnapshotSchema },
    shippingMethod: { type: String, default: 'standard' },
    paymentMethod: { type: String, enum: ['razorpay', 'cod'], required: true },
    paymentStatus: {
      type: String,
      enum: ['pending', 'paid', 'failed', 'refunded', 'partially_refunded'],
      default: 'pending',
      index: true,
    },
    paymentRef: { type: Schema.Types.ObjectId, ref: 'Payment' },
    shipmentRef: { type: Schema.Types.ObjectId, ref: 'Shipment' },
    fulfillmentStatus: {
      type: String,
      enum: [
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
      ],
      default: 'order_placed',
      index: true,
    },
    digitalFulfillmentStatus: {
      type: String,
      enum: ['not_applicable', 'pending', 'released', 'revoked'],
      default: 'not_applicable',
    },
    auctionRef: { type: Schema.Types.ObjectId, ref: 'Auction' },
    reservationExpiresAt: { type: Date, index: true },
    inventoryReserved: { type: Boolean, default: false },
    inventoryFinalized: { type: Boolean, default: false },
    confirmationEmailSentAt: { type: Date },
    statusHistory: {
      type: [
        {
          status: { type: String, required: true },
          note: { type: String, default: '' },
          updatedBy: { type: Schema.Types.ObjectId, ref: 'User' },
          timestamp: { type: Date, default: Date.now },
        },
      ],
      default: [],
    },
    cancellationReason: { type: String },
    returnReason: { type: String },
    notes: { type: String },
  },
  { timestamps: true, collection: 'orders' }
);

orderSchema.index({ createdAt: -1 });
orderSchema.index({ guestEmail: 1 });

export const Order = mongoose.model<IOrder>('Order', orderSchema);
