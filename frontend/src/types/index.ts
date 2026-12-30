export type UserRole =
  | 'customer'
  | 'super_admin'
  | 'product_manager'
  | 'order_manager'
  | 'inventory_manager';

export interface User {
  _id: string;
  name: string;
  username?: string;
  email: string;
  mobile: string;
  role: UserRole;
  permissions: string[];
  accountStatus: 'active' | 'blocked';
  emailVerified: boolean;
  mobileVerified?: boolean;
  createdAt: string;
}

export interface Category {
  _id: string;
  name: string;
  slug: string;
  description?: string;
  parentCategory?: string | null;
  image?: string;
  displayOrder: number;
  isActive: boolean;
}

export interface ProductVariant {
  _id: string;
  sku: string;
  label: string;
  size: string;
  color: string;
  material: string;
  orientation: 'portrait' | 'landscape' | 'square' | 'panoramic';
  price: number;
  discountPrice?: number;
  weightGrams: number;
  availableStock: number;
  reservedStock: number;
  soldStock: number;
  totalStock: number;
  lowStockThreshold: number;
  isActive: boolean;
  image?: string;
}

export interface Product {
  _id: string;
  title: string;
  slug: string;
  shortDescription: string;
  description: string;
  productType: 'physical' | 'digital' | 'customizable';
  category: Category | string;
  subcategory?: Category | string | null;
  tags: string[];
  images: Array<{ url: string; alt: string; publicId?: string; isPrimary?: boolean }>;
  basePrice: number;
  discountPrice?: number;
  sku: string;
  variants: ProductVariant[];
  availableSizes: string[];
  materials: string[];
  colors: string[];
  orientation: 'portrait' | 'landscape' | 'square' | 'panoramic';
  deliveryEstimateDays: string;
  digitalAsset?: {
    _id: string;
    title: string;
    fileFormat: string;
    dimensionsLabel: string;
    fileSizeBytes: number;
    licenseType: string;
    licenseText: string;
    defaultDownloadLimit: number;
    defaultExpiryDays: number;
  } | null;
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
  status: 'draft' | 'published' | 'archived';
  ratingAvg: number;
  ratingCount: number;
  soldCount: number;
  seo?: {
    title?: string;
    description?: string;
    keywords?: string[];
  };
}

export interface CustomFrameConfig {
  frameDesign: string;
  size: string;
  material: string;
  frameColor: string;
  matOption: string;
  uploadedImageUrl?: string;
  uploadedImageFilename?: string;
  calculatedExtraPrice?: number;
  previewSummary?: string;
}

export interface CartItem {
  _id: string;
  productId: string;
  slug: string;
  title: string;
  image?: string;
  productImage?: string;
  productType: 'physical' | 'digital' | 'customizable';
  variantId?: string;
  variantLabel: string;
  availableStock: number;
  quantity: number;
  unitPrice: number;
  customExtra: number;
  effectiveUnitPrice: number;
  lineTotal: number;
  customConfig?: CustomFrameConfig | null;
}

export interface CartSummary {
  items: CartItem[];
  appliedCouponCode: string | null;
  couponError: string | null;
  hasPhysicalItems: boolean;
  hasDigitalItems: boolean;
  codEligible: boolean;
  pricing: {
    subtotal: number;
    discountTotal: number;
    shippingFee: number;
    freeShippingThreshold?: number;
    taxRatePercent: number;
    taxTotal: number;
    grandTotal: number;
    currency: string;
  };
}

export interface AuctionCanvasProduct {
  _id: string;
  title: string;
  slug: string;
  description?: string;
  sku?: string;
  basePrice: number;
  images: Array<{ url: string; alt?: string; isPrimary?: boolean }>;
  availableSizes: string[];
  materials: string[];
  isLimitedEdition?: boolean;
  editionInfo?: string;
}

export interface Auction {
  _id: string;
  title: string;
  slug: string;
  product?: AuctionCanvasProduct | string | null;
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
  currentHighestBidder?: { _id: string; name: string } | string | null;
  reservePrice?: number | null;
  minimumIncrement: number;
  minimumNextBid: number;
  startTime: string;
  endTime: string;
  durationDays: number;
  antiSnipingEnabled: boolean;
  antiSnipingExtensionSeconds: number;
  status:
    | 'draft'
    | 'scheduled'
    | 'live'
    | 'ended_unsold'
    | 'awaiting_payment'
    | 'completed'
    | 'cancelled';
  winner?: { _id: string; name: string } | string | null;
  winningBidAmount?: number | null;
  paymentDeadline?: string | null;
  paymentStatus: 'not_applicable' | 'pending' | 'paid' | 'expired';
  paymentOrder?: string | null;
  totalBidsCount: number;
  terms: string;
  serverNow?: string;
}

export interface BidRecord {
  _id: string;
  amount: number;
  status: 'accepted' | 'outbid' | 'won' | 'cancelled';
  serverTimestamp: string;
  triggeredExtension: boolean;
  bidder?: { _id?: string; name: string } | string;
}

export interface OrderRecord {
  _id: string;
  orderNumber: string;
  orderType: 'physical' | 'digital' | 'mixed' | 'auction';
  guestEmail?: string;
  guestPhone?: string;
  user?: {
    _id?: string;
    name?: string;
    email?: string;
    mobile?: string;
  } | null;
  items: Array<{
    product?: string;
    title: string;
    slug?: string;
    sku: string;
    image?: string;
    productType: string;
    variantLabel?: string;
    quantity: number;
    effectiveUnitPrice: number;
    lineTotal: number;
    customConfig?: CustomFrameConfig;
  }>;
  pricing: {
    subtotal: number;
    discountTotal: number;
    couponCode?: string;
    shippingFee: number;
    freeShippingThreshold?: number;
    taxRatePercent: number;
    taxTotal: number;
    grandTotal: number;
    currency: string;
  };
  shippingAddressSnapshot?: {
    fullName: string;
    phone: string;
    email?: string;
    line1: string;
    line2?: string;
    city: string;
    state: string;
    postalCode: string;
    country: string;
  };
  billingAddressSnapshot?: {
    fullName: string;
    phone: string;
    email?: string;
    line1: string;
    line2?: string;
    city: string;
    state: string;
    postalCode: string;
    country: string;
  };
  shippingMethod: string;
  paymentMethod: 'razorpay' | 'cod';
  paymentStatus: string;
  paymentRef?: {
    _id?: string;
    gateway?: string;
    gatewayOrderId?: string;
    gatewayPaymentId?: string;
    upiVpa?: string;
    upiReferenceNumber?: string;
    paymentSubMethod?: string;
    paymentMethod?: string;
    status?: string;
    paidAt?: string;
  } | null;
  fulfillmentStatus: string;
  digitalFulfillmentStatus: string;
  statusHistory: Array<{ status: string; note: string; timestamp: string }>;
  shipmentRef?: {
    _id: string;
    courierName: string;
    awbNumber?: string;
    currentStatus: string;
    estimatedDelivery?: string;
    trackingHistory: Array<{
      status: string;
      location: string;
      description: string;
      timestamp: string;
    }>;
  } | null;
  createdAt: string;
}

export interface AddressRecord {
  _id: string;
  label: string;
  fullName: string;
  phone: string;
  line1: string;
  line2?: string;
  landmark?: string;
  city: string;
  state: string;
  postalCode: string;
  country: string;
  isDefaultShipping: boolean;
  isDefaultBilling: boolean;
}

export interface DownloadGrantRecord {
  _id: string;
  product?: { _id: string; title: string; slug: string; images: Array<{ url: string }> };
  order?: { _id: string; orderNumber: string; createdAt: string };
  digitalAsset?: {
    _id: string;
    title: string;
    fileFormat: string;
    dimensionsLabel: string;
    fileSizeBytes: number;
    licenseType: string;
    licenseText: string;
    version: string;
  };
  maxDownloads: number;
  downloadsUsed: number;
  remainingDownloads: number;
  expiresAt: string;
  isExpired: boolean;
  isRevoked: boolean;
  secureDownloadUrl: string | null;
}

export interface HomepageSectionContent {
  items?: Array<{ title: string; description: string; image: string; href: string }>;
  highlights?: string[];
  pillars?: Array<{ title: string; description: string }>;
  quotes?: Array<{ quote: string; author: string; location: string }>;
  images?: Array<{ src: string; caption: string }>;
  eyebrow?: string;
  heroImage?: string;
  heroCaption?: string;
  primaryCtaLink?: string;
  primaryCtaLabel?: string;
  ctaLink?: string;
  ctaLabel?: string;
  ctaText?: string;
  secondaryCtaLink?: string;
  secondaryCtaLabel?: string;
  highlightImage?: string;
  image?: string;
  placeholder?: string;
  buttonLabel?: string;
  text?: string;
  badgeText?: string;
  [key: string]: unknown;
}

export interface HomepageSection {
  _id: string;
  sectionKey: string;
  sectionType: string;
  title: string;
  subtitle?: string;
  content: HomepageSectionContent;
  displayOrder: number;
  isVisible: boolean;
}

export interface NotificationItem {
  _id: string;
  type: string;
  title: string;
  message: string;
  link?: string;
  isRead: boolean;
  createdAt: string;
}
