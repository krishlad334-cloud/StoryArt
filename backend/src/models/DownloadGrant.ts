import mongoose, { Document, Schema, Types } from 'mongoose';

export interface IDownloadHistoryEntry {
  downloadedAt: Date;
  ipAddress?: string;
  userAgent?: string;
}

export interface IDownloadGrant extends Document {
  user: Types.ObjectId;
  order: Types.ObjectId;
  product: Types.ObjectId;
  digitalAsset: Types.ObjectId;
  grantToken: string;
  maxDownloads: number;
  downloadsUsed: number;
  expiresAt: Date;
  isRevoked: boolean;
  revokeReason?: string;
  downloadHistory: IDownloadHistoryEntry[];
  createdAt: Date;
  updatedAt: Date;
}

const downloadGrantSchema = new Schema<IDownloadGrant>(
  {
    user: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    order: { type: Schema.Types.ObjectId, ref: 'Order', required: true, index: true },
    product: { type: Schema.Types.ObjectId, ref: 'Product', required: true },
    digitalAsset: { type: Schema.Types.ObjectId, ref: 'DigitalAsset', required: true },
    grantToken: { type: String, required: true, unique: true, index: true },
    maxDownloads: { type: Number, required: true, default: 5 },
    downloadsUsed: { type: Number, default: 0 },
    expiresAt: { type: Date, required: true, index: true },
    isRevoked: { type: Boolean, default: false, index: true },
    revokeReason: { type: String },
    downloadHistory: {
      type: [
        {
          downloadedAt: { type: Date, default: Date.now },
          ipAddress: { type: String },
          userAgent: { type: String },
        },
      ],
      default: [],
    },
  },
  { timestamps: true, collection: 'downloadGrants' }
);

downloadGrantSchema.index({ order: 1, product: 1, digitalAsset: 1 }, { unique: true });

export const DownloadGrant = mongoose.model<IDownloadGrant>('DownloadGrant', downloadGrantSchema);
