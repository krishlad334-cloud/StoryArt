import mongoose, { Document, Schema, Types } from 'mongoose';

export type ProductType = 'physical' | 'digital' | 'customizable';
export type ProductOrientation = 'portrait' | 'landscape' | 'square' | 'panoramic';
export type PublicationStatus = 'draft' | 'published' | 'archived';

export interface IProductImage {
  url: string;
  alt: string;
  publicId?: string;
  isPrimary?: boolean;
}

export interface IProductVariant {
  _id: Types.ObjectId;
  sku: string;
  label: string;
  size: string;
  color: string;
  material: string;
  orientation: ProductOrientation;
  price: number;
  discountPrice?: number;
  weightGrams: number;
  dimensionsCm: {
    length: number;
    width: number;
    height: number;
  };
  image?: string;
  totalStock: number;
  availableStock: number;
  reservedStock: number;
  soldStock: number;
  lowStockThreshold: number;
  isActive: boolean;
}

export interface IProduct extends Document {
  title: string;
  slug: string;
  shortDescription: string;
  description: string;
  productType: ProductType;
  category: Types.ObjectId;
  subcategory?: Types.ObjectId | null;
  tags: string[];
  images: IProductImage[];
  basePrice: number;
  discountPrice?: number;
  sku: string;
  variants: IProductVariant[];
  availableSizes: string[];
  materials: string[];
  colors: string[];
  orientation: ProductOrientation;
  deliveryEstimateDays: string;
  digitalAsset?: Types.ObjectId | null;
  customizerOptions?: {
    allowPhotoUpload: boolean;
    supportedFrameDesigns: string[];
    supportedMaterials: string[];
    supportedColors: string[];
    supportedMatOptions: string[];
    baseCustomizationFee: number;
  };
  isFeatured: boolean;
  isBestseller: boolean;
  isNewArrival: boolean;
  isLimitedEdition: boolean;
  editionInfo?: string;
  status: PublicationStatus;
  ratingAvg: number;
  ratingCount: number;
  soldCount: number;
  seo?: {
    title?: string;
    description?: string;
    keywords?: string[];
  };
  createdAt: Date;
  updatedAt: Date;
}

const productImageSchema = new Schema<IProductImage>(
  {
    url: { type: String, required: true },
    alt: { type: String, default: '' },
    publicId: { type: String },
    isPrimary: { type: Boolean, default: false },
  },
  { _id: false }
);

const productVariantSchema = new Schema<IProductVariant>({
  sku: { type: String, required: true, trim: true },
  label: { type: String, required: true, trim: true },
  size: { type: String, required: true, trim: true },
  color: { type: String, required: true, trim: true },
  material: { type: String, required: true, trim: true },
  orientation: {
    type: String,
    enum: ['portrait', 'landscape', 'square', 'panoramic'],
    default: 'portrait',
  },
  price: { type: Number, required: true, min: 0 },
  discountPrice: { type: Number, min: 0 },
  weightGrams: { type: Number, default: 850, min: 0 },
  dimensionsCm: {
    length: { type: Number, default: 45 },
    width: { type: Number, default: 35 },
    height: { type: Number, default: 4 },
  },
  image: { type: String },
  totalStock: { type: Number, default: 10, min: 0 },
  availableStock: { type: Number, default: 10, min: 0 },
  reservedStock: { type: Number, default: 0, min: 0 },
  soldStock: { type: Number, default: 0, min: 0 },
  lowStockThreshold: { type: Number, default: 3, min: 0 },
  isActive: { type: Boolean, default: true },
});

const productSchema = new Schema<IProduct>(
  {
    title: { type: String, required: true, trim: true, maxlength: 180 },
    slug: { type: String, required: true, unique: true, lowercase: true, trim: true },
    shortDescription: { type: String, required: true, trim: true, maxlength: 360 },
    description: { type: String, required: true },
    productType: {
      type: String,
      enum: ['physical', 'digital', 'customizable'],
      default: 'physical',
      index: true,
    },
    category: { type: Schema.Types.ObjectId, ref: 'Category', required: true, index: true },
    subcategory: { type: Schema.Types.ObjectId, ref: 'Category', default: null, index: true },
    tags: { type: [String], default: [], index: true },
    images: { type: [productImageSchema], default: [] },
    basePrice: { type: Number, required: true, min: 0, index: true },
    discountPrice: { type: Number, min: 0 },
    sku: { type: String, required: true, unique: true, trim: true },
    variants: { type: [productVariantSchema], default: [] },
    availableSizes: { type: [String], default: [] },
    materials: { type: [String], default: [] },
    colors: { type: [String], default: [] },
    orientation: {
      type: String,
      enum: ['portrait', 'landscape', 'square', 'panoramic'],
      default: 'portrait',
      index: true,
    },
    deliveryEstimateDays: { type: String, default: '5-7 business days' },
    digitalAsset: { type: Schema.Types.ObjectId, ref: 'DigitalAsset', default: null },
    customizerOptions: {
      allowPhotoUpload: { type: Boolean, default: false },
      supportedFrameDesigns: { type: [String], default: [] },
      supportedMaterials: { type: [String], default: [] },
      supportedColors: { type: [String], default: [] },
      supportedMatOptions: { type: [String], default: [] },
      baseCustomizationFee: { type: Number, default: 0 },
    },
    isFeatured: { type: Boolean, default: false, index: true },
    isBestseller: { type: Boolean, default: false, index: true },
    isNewArrival: { type: Boolean, default: false, index: true },
    isLimitedEdition: { type: Boolean, default: false, index: true },
    editionInfo: { type: String },
    status: {
      type: String,
      enum: ['draft', 'published', 'archived'],
      default: 'published',
      index: true,
    },
    ratingAvg: { type: Number, default: 0, min: 0, max: 5 },
    ratingCount: { type: Number, default: 0, min: 0 },
    soldCount: { type: Number, default: 0, min: 0, index: true },
    seo: {
      title: { type: String },
      description: { type: String },
      keywords: { type: [String], default: [] },
    },
  },
  { timestamps: true, collection: 'products' }
);

productSchema.index({ title: 'text', shortDescription: 'text', description: 'text', tags: 'text' });
productSchema.index({ status: 1, productType: 1, createdAt: -1 });
productSchema.index({ status: 1, productType: 1, soldCount: -1 });
productSchema.index({ status: 1, productType: 1, category: 1, createdAt: -1 });
productSchema.index({ status: 1, isFeatured: 1 });
productSchema.index({ status: 1, isNewArrival: 1, createdAt: -1 });
productSchema.index({ 'variants.sku': 1 });
productSchema.index({ 'variants.availableStock': 1 });

export const Product = mongoose.model<IProduct>('Product', productSchema);
