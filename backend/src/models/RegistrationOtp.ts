import mongoose, { Document, Schema } from 'mongoose';

export type OtpDeliveryChannel = 'email' | 'mobile';

export interface IRegistrationOtp extends Document {
  name: string;
  email: string;
  mobile: string;
  normalizedMobile: string;
  channel: OtpDeliveryChannel;
  otpHash?: string;
  otpSalt?: string;
  previousOtpDigests: string[];
  attempts: number;
  resendCount: number;
  lastSentAt: Date;
  expiresAt: Date;
  verifiedAt?: Date;
  completionTokenHash?: string;
  completionExpiresAt?: Date;
  deliveryStatus: 'sent' | 'pending_provider' | 'failed';
  createdAt: Date;
  updatedAt: Date;
}

const registrationOtpSchema = new Schema<IRegistrationOtp>(
  {
    name: { type: String, required: true, trim: true, maxlength: 100 },
    email: { type: String, required: true, lowercase: true, trim: true, index: true },
    mobile: { type: String, required: true, trim: true, maxlength: 20 },
    normalizedMobile: { type: String, required: true, trim: true, index: true },
    channel: { type: String, enum: ['email', 'mobile'], required: true },
    otpHash: { type: String },
    otpSalt: { type: String },
    previousOtpDigests: { type: [String], default: [] },
    attempts: { type: Number, default: 0, min: 0 },
    resendCount: { type: Number, default: 0, min: 0 },
    lastSentAt: { type: Date, default: Date.now },
    expiresAt: { type: Date, required: true },
    verifiedAt: { type: Date },
    completionTokenHash: { type: String },
    completionExpiresAt: { type: Date },
    deliveryStatus: {
      type: String,
      enum: ['sent', 'pending_provider', 'failed'],
      default: 'sent',
    },
  },
  { timestamps: true, collection: 'registrationOtps' }
);

registrationOtpSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });
registrationOtpSchema.index({ email: 1, normalizedMobile: 1 });

export const RegistrationOtp = mongoose.model<IRegistrationOtp>(
  'RegistrationOtp',
  registrationOtpSchema
);
