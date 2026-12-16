import mongoose, { Document, Schema, Types } from 'mongoose';

export interface ISetting extends Document {
  key: string;
  group: 'general' | 'shipping' | 'tax' | 'auction' | 'integrations';
  value: unknown;
  description?: string;
  updatedBy?: Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const settingSchema = new Schema<ISetting>(
  {
    key: { type: String, required: true, unique: true, trim: true },
    group: {
      type: String,
      enum: ['general', 'shipping', 'tax', 'auction', 'integrations'],
      default: 'general',
      index: true,
    },
    value: { type: Schema.Types.Mixed, required: true },
    description: { type: String },
    updatedBy: { type: Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true, collection: 'settings' }
);

export const Setting = mongoose.model<ISetting>('Setting', settingSchema);
