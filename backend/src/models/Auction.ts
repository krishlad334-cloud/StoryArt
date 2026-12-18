import mongoose, { Document, Schema, Types } from 'mongoose';

export type AuctionStatus =
  | 'draft'
  | 'scheduled'
  | 'live'
  | 'ended_unsold'
  | 'awaiting_payment'
  | 'completed'
  | 'cancelled';

export interface IAuction extends Document {
  title: string;
  slug: string;
  product?: Types.ObjectId | null;
  description: string;
  artworkDetails: {
    artist: string;
    medium: string;
    dimensions: string;
    yearCreated: string;
    editionInfo: string;
    frameIncluded: string;
  };
  mainImage: string;
  galleryImages: string[];
  startingBid: number;
  currentHighestBid: number;
  currentHighestBidder?: Types.ObjectId | null;
  reservePrice?: number | null;
  minimumIncrement: number;
  startTime: Date;
  endTime: Date;
  durationDays: number;
  antiSnipingEnabled: boolean;
  antiSnipingExtensionSeconds: number;
  status: AuctionStatus;
  winner?: Types.ObjectId | null;
  winningBidAmount?: number | null;
  paymentDeadline?: Date | null;
  paymentStatus: 'not_applicable' | 'pending' | 'paid' | 'expired';
  paymentOrder?: Types.ObjectId | null;
  totalBidsCount: number;
  terms: string;
  cancellationReason?: string;
  createdBy: Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const auctionSchema = new Schema<IAuction>(
  {
    title: { type: String, required: true, trim: true, maxlength: 180 },
    slug: { type: String, required: true, unique: true, lowercase: true, trim: true },
    product: { type: Schema.Types.ObjectId, ref: 'Product', default: null, index: true },
    description: { type: String, required: true },
    artworkDetails: {
      artist: { type: String, default: 'Story Art Atelier' },
      medium: { type: String, default: 'Canvas' },
      dimensions: { type: String, default: '' },
      yearCreated: { type: String, default: '' },
      editionInfo: { type: String, default: '' },
      frameIncluded: { type: String, default: 'As shown in product details' },
    },
    mainImage: { type: String, required: true },
    galleryImages: { type: [String], default: [] },
    startingBid: { type: Number, required: true, min: 1 },
    currentHighestBid: { type: Number, default: 0, min: 0 },
    currentHighestBidder: { type: Schema.Types.ObjectId, ref: 'User', default: null },
    reservePrice: { type: Number, default: null, min: 0 },
    minimumIncrement: { type: Number, required: true, min: 100, default: 500 },
    startTime: { type: Date, required: true, index: true },
    endTime: { type: Date, required: true, index: true },
    durationDays: { type: Number, default: 7, min: 1, max: 30 },
    antiSnipingEnabled: { type: Boolean, default: true },
    antiSnipingExtensionSeconds: { type: Number, default: 120 },
    status: {
      type: String,
      enum: [
        'draft',
        'scheduled',
        'live',
        'ended_unsold',
        'awaiting_payment',
        'completed',
        'cancelled',
      ],
      default: 'draft',
      index: true,
    },
    winner: { type: Schema.Types.ObjectId, ref: 'User', default: null, index: true },
    winningBidAmount: { type: Number, default: null },
    paymentDeadline: { type: Date, default: null },
    paymentStatus: {
      type: String,
      enum: ['not_applicable', 'pending', 'paid', 'expired'],
      default: 'not_applicable',
    },
    paymentOrder: { type: Schema.Types.ObjectId, ref: 'Order', default: null },
    totalBidsCount: { type: Number, default: 0, min: 0 },
    terms: {
      type: String,
      default:
        'All bids are legally binding. Winning bidder must complete payment within 24 hours of auction closure. Includes certificate of authenticity and insured white-glove delivery across India.',
    },
    cancellationReason: { type: String },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  },
  { timestamps: true, collection: 'auctions' }
);

auctionSchema.index({ status: 1, endTime: 1 });
auctionSchema.index({ status: 1, startTime: 1 });

export const Auction = mongoose.model<IAuction>('Auction', auctionSchema);
