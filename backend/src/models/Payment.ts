import mongoose, { Document, Schema, Types } from 'mongoose';

export interface IPayment extends Document {
  order: Types.ObjectId;
  user?: Types.ObjectId | null;
  amount: number;
  currency: string;
  paymentMethod: string;
  gateway: 'razorpay' | 'cod';
  gatewayOrderId?: string;
  gatewayPaymentId?: string;
  gatewaySignature?: string;
  upiVpa?: string;
  upiReferenceNumber?: string;
  paymentSubMethod?: string;
  idempotencyKey: string;
  status: 'created' | 'authorized' | 'captured' | 'failed' | 'refunded' | 'partially_refunded';
  webhookEventIds: string[];
  refundDetails?: {
    refundId?: string;
    amount?: number;
    reason?: string;
    status?: string;
    refundedAt?: Date;
  };
  failureReason?: string;
  rawGatewayPayload?: Record<string, unknown>;
  createdAt: Date;
  updatedAt: Date;
}

const paymentSchema = new Schema<IPayment>(
  {
    order: { type: Schema.Types.ObjectId, ref: 'Order', required: true, index: true },
    user: { type: Schema.Types.ObjectId, ref: 'User', default: null, index: true },
    amount: { type: Number, required: true, min: 0 },
    currency: { type: String, default: 'INR' },
    paymentMethod: { type: String, default: 'razorpay' },
    gateway: { type: String, enum: ['razorpay', 'cod'], required: true },
    gatewayOrderId: { type: String, sparse: true, index: true },
    gatewayPaymentId: { type: String },
    gatewaySignature: { type: String },
    upiVpa: { type: String, trim: true },
    upiReferenceNumber: { type: String, trim: true, index: true },
    paymentSubMethod: { type: String, trim: true },
    idempotencyKey: { type: String, required: true, unique: true },
    status: {
      type: String,
      enum: ['created', 'authorized', 'captured', 'failed', 'refunded', 'partially_refunded'],
      default: 'created',
      index: true,
    },
    webhookEventIds: { type: [String], default: [] },
    refundDetails: {
      refundId: { type: String },
      amount: { type: Number },
      reason: { type: String },
      status: { type: String },
      refundedAt: { type: Date },
    },
    failureReason: { type: String },
    rawGatewayPayload: { type: Schema.Types.Mixed },
  },
  { timestamps: true, collection: 'payments' }
);

paymentSchema.index({ createdAt: -1 });
paymentSchema.index(
  { gatewayPaymentId: 1 },
  {
    unique: true,
    partialFilterExpression: {
      gatewayPaymentId: { $type: 'string' },
      status: { $in: ['captured', 'refunded', 'partially_refunded'] },
    },
  }
);

export const Payment = mongoose.model<IPayment>('Payment', paymentSchema);
