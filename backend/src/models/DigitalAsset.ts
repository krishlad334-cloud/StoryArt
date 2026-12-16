import mongoose, { Document, Schema, Types } from 'mongoose';

export interface IDigitalAsset extends Document {
  title: string;
  product?: Types.ObjectId | null;
  storageType: 'local_private' | 'cloudinary_authenticated';
  storageKey: string;
  originalFilename: string;
  mimeType: string;
  fileFormat: string;
  dimensionsLabel: string;
  fileSizeBytes: number;
  inlineData?: Buffer;
  licenseType: 'personal' | 'commercial_extended';
  licenseText: string;
  defaultDownloadLimit: number;
  defaultExpiryDays: number;
  version: string;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const digitalAssetSchema = new Schema<IDigitalAsset>(
  {
    title: { type: String, required: true, trim: true, maxlength: 180 },
    product: { type: Schema.Types.ObjectId, ref: 'Product', default: null, index: true },
    storageType: {
      type: String,
      enum: ['local_private', 'cloudinary_authenticated'],
      default: 'local_private',
    },
    storageKey: { type: String, required: true },
    originalFilename: { type: String, required: true },
    mimeType: { type: String, required: true, default: 'application/pdf' },
    fileFormat: { type: String, required: true, default: 'PDF + High-Res PNG (300 DPI)' },
    dimensionsLabel: { type: String, required: true, default: '24 × 36 in (7200 × 10800 px)' },
    fileSizeBytes: { type: Number, required: true, min: 1 },
    // Stored as a private backup buffer (max 12MB) so downloads keep working on ephemeral containers
    inlineData: { type: Buffer, select: false },
    licenseType: {
      type: String,
      enum: ['personal', 'commercial_extended'],
      default: 'personal',
    },
    licenseText: {
      type: String,
      default:
        'Personal Print License: Unlimited personal prints for home or studio framing. Commercial redistribution, resale, or NFT minting prohibited.',
    },
    defaultDownloadLimit: { type: Number, default: 5, min: 1, max: 100 },
    defaultExpiryDays: { type: Number, default: 30, min: 1, max: 3650 },
    version: { type: String, default: '1.0' },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true, collection: 'digitalAssets' }
);

export const DigitalAsset = mongoose.model<IDigitalAsset>('DigitalAsset', digitalAssetSchema);
