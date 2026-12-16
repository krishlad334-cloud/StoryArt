import mongoose, { Document, Schema } from 'mongoose';

export interface INewsletterSubscriber extends Document {
  email: string;
  name?: string;
  isSubscribed: boolean;
  source: string;
  createdAt: Date;
  updatedAt: Date;
}

const newsletterSchema = new Schema<INewsletterSubscriber>(
  {
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    name: { type: String, trim: true },
    isSubscribed: { type: Boolean, default: true },
    source: { type: String, default: 'footer' },
  },
  { timestamps: true, collection: 'newsletterSubscribers' }
);

export const NewsletterSubscriber = mongoose.model<INewsletterSubscriber>(
  'NewsletterSubscriber',
  newsletterSchema
);

export interface IContactInquiry extends Document {
  name: string;
  email: string;
  phone?: string;
  subject: string;
  message: string;
  inquiryType: 'general' | 'custom_framing' | 'auction' | 'order_support' | 'wholesale';
  status: 'new' | 'in_progress' | 'resolved';
  createdAt: Date;
  updatedAt: Date;
}

const contactInquirySchema = new Schema<IContactInquiry>(
  {
    name: { type: String, required: true, trim: true, maxlength: 100 },
    email: { type: String, required: true, lowercase: true, trim: true },
    phone: { type: String, trim: true },
    subject: { type: String, required: true, trim: true, maxlength: 180 },
    message: { type: String, required: true, trim: true, maxlength: 3000 },
    inquiryType: {
      type: String,
      enum: ['general', 'custom_framing', 'auction', 'order_support', 'wholesale'],
      default: 'general',
    },
    status: {
      type: String,
      enum: ['new', 'in_progress', 'resolved'],
      default: 'new',
    },
  },
  { timestamps: true, collection: 'contactInquiries' }
);

export const ContactInquiry = mongoose.model<IContactInquiry>(
  'ContactInquiry',
  contactInquirySchema
);
