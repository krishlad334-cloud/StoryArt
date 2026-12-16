import mongoose, { Document, Schema, Types } from 'mongoose';

export interface INotification extends Document {
  user: Types.ObjectId;
  type:
    | 'auth'
    | 'order'
    | 'payment'
    | 'shipping'
    | 'auction_outbid'
    | 'auction_won'
    | 'auction_info'
    | 'digital_download';
  title: string;
  message: string;
  link?: string;
  isRead: boolean;
  emailStatus: 'pending' | 'sent' | 'failed' | 'skipped';
  metadata?: Record<string, unknown>;
  createdAt: Date;
  updatedAt: Date;
}

const notificationSchema = new Schema<INotification>(
  {
    user: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    type: {
      type: String,
      enum: [
        'auth',
        'order',
        'payment',
        'shipping',
        'auction_outbid',
        'auction_won',
        'auction_info',
        'digital_download',
      ],
      required: true,
    },
    title: { type: String, required: true, maxlength: 160 },
    message: { type: String, required: true, maxlength: 600 },
    link: { type: String },
    isRead: { type: Boolean, default: false, index: true },
    emailStatus: {
      type: String,
      enum: ['pending', 'sent', 'failed', 'skipped'],
      default: 'skipped',
    },
    metadata: { type: Schema.Types.Mixed },
  },
  { timestamps: true, collection: 'notifications' }
);

notificationSchema.index({ user: 1, createdAt: -1 });

export const Notification = mongoose.model<INotification>('Notification', notificationSchema);
