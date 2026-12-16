import mongoose, { Document, Schema, Types } from 'mongoose';

export interface IHomepageSection extends Document {
  sectionKey: string;
  sectionType:
    | 'announcement'
    | 'hero'
    | 'featured_collections'
    | 'categories'
    | 'bestsellers'
    | 'new_arrivals'
    | 'wall_art'
    | 'custom_frame_promo'
    | 'auction_highlight'
    | 'limited_edition'
    | 'why_choose_us'
    | 'testimonials'
    | 'social_gallery'
    | 'newsletter';
  title: string;
  subtitle?: string;
  content: Record<string, unknown>;
  displayOrder: number;
  isVisible: boolean;
  updatedBy?: Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const homepageSectionSchema = new Schema<IHomepageSection>(
  {
    sectionKey: { type: String, required: true, unique: true, trim: true },
    sectionType: {
      type: String,
      enum: [
        'announcement',
        'hero',
        'featured_collections',
        'categories',
        'bestsellers',
        'new_arrivals',
        'wall_art',
        'custom_frame_promo',
        'auction_highlight',
        'limited_edition',
        'why_choose_us',
        'testimonials',
        'social_gallery',
        'newsletter',
      ],
      required: true,
    },
    title: { type: String, required: true, trim: true },
    subtitle: { type: String, trim: true },
    content: { type: Schema.Types.Mixed, default: {} },
    displayOrder: { type: Number, default: 0, index: true },
    isVisible: { type: Boolean, default: true, index: true },
    updatedBy: { type: Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true, collection: 'homepageSections' }
);

export const HomepageSection = mongoose.model<IHomepageSection>(
  'HomepageSection',
  homepageSectionSchema
);
