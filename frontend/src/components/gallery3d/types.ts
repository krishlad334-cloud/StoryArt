export interface ShowcaseArtwork {
  key: string;
  productId?: string;
  variantId?: string;
  slug: string;
  title: string;
  sizeLabel: string;
  price: number;
  originalPrice?: number;
  imageUrl: string;
  fallbackUrl: string;
  categoryLabel: string;
  materialLabel: string;
  orientation: 'portrait' | 'landscape' | 'square' | 'panoramic';
  frameTone: 'walnut' | 'brass' | 'charcoal';
  inStock: boolean;
  /** Physical width x height in meters on the 3D wall */
  dimensionsMeters: [number, number];
}

export interface FeaturedCanvasProduct {
  id: string;
  variantId?: string;
  slug: string;
  title: string;
  categoryLabel: string | null;
  shortDescription: string | null;
  dimensionsLabel: string | null;
  materialLabel: string | null;
  sellingPrice: number | null;
  originalPrice: number | null;
  imageUrl: string | null;
  fallbackImageUrl: string;
  hasProductImage: boolean;
  inStock: boolean;
  availableStock: number;
  orientation: 'portrait' | 'landscape' | 'square' | 'panoramic';
}

export interface GalleryCollectionSpot {
  key: string;
  label: string;
  subtitle: string;
  href: string;
  title: string;
  imageUrl: string;
  fallbackUrl: string;
  position: [number, number, number];
  rotationY: number;
  sizeMeters: [number, number];
  frameTone: 'walnut' | 'brass' | 'charcoal';
}

export type GalleryVignetteStyle = 'mattress' | 'daybed' | 'bench';

export interface GalleryBayArtwork {
  key: string;
  productId?: string;
  slug: string;
  title: string;
  imageUrl: string;
  fallbackUrl: string;
  dimensionsLabel: string | null;
  sellingPrice: number | null;
  cropRect?: [number, number, number, number] | null;
  position: [number, number, number];
  rotationY: number;
  sizeMeters: [number, number];
}

export interface GalleryBayOverride {
  bayIndex: number;
  productId?: string | null;
  customImageUrl?: string | null;
  customTitle?: string | null;
  customPrice?: number | null;
  cropRect?: [number, number, number, number] | null;
}

export interface GalleryCurationConfig {
  livingRoomProductId?: string | null;
  bays: GalleryBayOverride[];
}

export interface GalleryCollectionSection {
  key: string;
  name: string;
  subtitle: string;
  categorySlug: string;
  href: string;
  vignetteStyle?: GalleryVignetteStyle;
  accentTone?: string;
  artworks: GalleryBayArtwork[];
}

export type GallerySceneId =
  | 'living-room'
  | 'product-showcase'
  | 'transition'
  | 'art-gallery'
  | 'final-showcase';
