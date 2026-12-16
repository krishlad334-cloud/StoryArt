import mongoose, { Document, Schema, Types } from 'mongoose';

export interface IBid extends Document {
  auction: Types.ObjectId;
  bidder: Types.ObjectId;
  amount: number;
  previousHighestBid: number;
  serverTimestamp: Date;
  status: 'accepted' | 'outbid' | 'won' | 'cancelled';
  triggeredExtension: boolean;
  ipAddress?: string;
  createdAt: Date;
  updatedAt: Date;
}

const bidSchema = new Schema<IBid>(
  {
    auction: { type: Schema.Types.ObjectId, ref: 'Auction', required: true, index: true },
    bidder: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    amount: { type: Number, required: true, min: 1 },
    previousHighestBid: { type: Number, required: true, min: 0 },
    serverTimestamp: { type: Date, default: Date.now, required: true, index: true },
    status: {
      type: String,
      enum: ['accepted', 'outbid', 'won', 'cancelled'],
      default: 'accepted',
      index: true,
    },
    triggeredExtension: { type: Boolean, default: false },
    ipAddress: { type: String },
  },
  { timestamps: true, collection: 'bids' }
);

bidSchema.index({ auction: 1, amount: -1 });
bidSchema.index({ auction: 1, serverTimestamp: -1 });
bidSchema.index({ bidder: 1, serverTimestamp: -1 });

export const Bid = mongoose.model<IBid>('Bid', bidSchema);
