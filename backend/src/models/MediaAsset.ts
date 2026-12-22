import mongoose, { Document, Schema } from 'mongoose';

export interface IMediaAsset extends Document {
  relativePath: string;
  mimeType: string;
  sizeBytes: number;
  data: Buffer;
  createdAt: Date;
  updatedAt: Date;
}

const mediaAssetSchema = new Schema<IMediaAsset>(
  {
    relativePath: { type: String, required: true, unique: true, index: true },
    mimeType: { type: String, required: true, default: 'image/jpeg' },
    sizeBytes: { type: Number, required: true, min: 1 },
    data: { type: Buffer, required: true, select: false },
  },
  { timestamps: true, collection: 'mediaAssets' }
);

export const MediaAsset =
  (mongoose.models.MediaAsset as mongoose.Model<IMediaAsset> | undefined) ||
  mongoose.model<IMediaAsset>('MediaAsset', mediaAssetSchema);
