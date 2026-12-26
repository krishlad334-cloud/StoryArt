import mongoose, { Document, Schema } from 'mongoose';
import { normalizeMobileNumber } from '../utils/phone';
import { UserRole } from '../utils/permissions';

export interface IRefreshTokenEntry {
  tokenHash: string;
  familyId: string;
  expiresAt: Date;
  createdAt: Date;
}

export interface IUser extends Document {
  name: string;
  username?: string;
  email: string;
  mobile: string;
  normalizedMobile?: string;
  passwordHash: string;
  role: UserRole;
  accountStatus: 'active' | 'blocked';
  emailVerified: boolean;
  mobileVerified: boolean;
  emailVerificationToken?: string;
  emailVerificationExpires?: Date;
  resetPasswordToken?: string;
  resetPasswordExpires?: Date;
  resetPasswordOtpHash?: string;
  resetPasswordOtpExpires?: Date;
  resetPasswordOtpAttempts?: number;
  refreshTokens: IRefreshTokenEntry[];
  lastLoginAt?: Date;
  avatarUrl?: string;
  createdAt: Date;
  updatedAt: Date;
}

const refreshTokenSchema = new Schema<IRefreshTokenEntry>(
  {
    tokenHash: { type: String, required: true },
    familyId: { type: String, required: true },
    expiresAt: { type: Date, required: true },
    createdAt: { type: Date, default: Date.now },
  },
  { _id: false }
);

const userSchema = new Schema<IUser>(
  {
    name: { type: String, required: true, trim: true, maxlength: 100 },
    username: {
      type: String,
      lowercase: true,
      trim: true,
      minlength: 3,
      maxlength: 32,
      match: /^[a-z0-9._-]+$/,
      unique: true,
      sparse: true,
    },
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
      index: true,
    },
    mobile: { type: String, required: true, trim: true, maxlength: 20, index: true },
    normalizedMobile: {
      type: String,
      trim: true,
      unique: true,
      sparse: true,
      index: true,
    },
    passwordHash: { type: String, required: true },
    role: {
      type: String,
      enum: [
        'customer',
        'super_admin',
        'product_manager',
        'order_manager',
        'inventory_manager',
      ],
      default: 'customer',
      index: true,
    },
    accountStatus: {
      type: String,
      enum: ['active', 'blocked'],
      default: 'active',
      index: true,
    },
    emailVerified: { type: Boolean, default: false },
    mobileVerified: { type: Boolean, default: false },
    emailVerificationToken: { type: String },
    emailVerificationExpires: { type: Date },
    resetPasswordToken: { type: String },
    resetPasswordExpires: { type: Date },
    resetPasswordOtpHash: { type: String },
    resetPasswordOtpExpires: { type: Date },
    resetPasswordOtpAttempts: { type: Number, default: 0 },
    refreshTokens: { type: [refreshTokenSchema], default: [] },
    lastLoginAt: { type: Date },
    avatarUrl: { type: String },
  },
  { timestamps: true, collection: 'users' }
);

userSchema.pre('validate', function normalizeMobileHook(next) {
  if (this.mobile) {
    const normalized = normalizeMobileNumber(this.mobile);
    if (normalized) {
      this.normalizedMobile = normalized;
    }
  }
  next();
});

userSchema.index({ role: 1, accountStatus: 1 });
userSchema.index({ createdAt: -1 });

export const User = mongoose.model<IUser>('User', userSchema);
