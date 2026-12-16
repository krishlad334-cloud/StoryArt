import mongoose, { Document, Schema, Types } from 'mongoose';

export interface ICategory extends Document {
  name: string;
  slug: string;
  description?: string;
  parentCategory?: Types.ObjectId | null;
  image?: string;
  displayOrder: number;
  isActive: boolean;
  seo?: {
    title?: string;
    description?: string;
  };
  createdAt: Date;
  updatedAt: Date;
}

const categorySchema = new Schema<ICategory>(
  {
    name: { type: String, required: true, trim: true, maxlength: 100 },
    slug: { type: String, required: true, unique: true, lowercase: true, trim: true },
    description: { type: String, trim: true, maxlength: 600 },
    parentCategory: { type: Schema.Types.ObjectId, ref: 'Category', default: null, index: true },
    image: { type: String },
    displayOrder: { type: Number, default: 0, index: true },
    isActive: { type: Boolean, default: true, index: true },
    seo: {
      title: { type: String },
      description: { type: String },
    },
  },
  { timestamps: true, collection: 'categories' }
);

export const Category = mongoose.model<ICategory>('Category', categorySchema);
