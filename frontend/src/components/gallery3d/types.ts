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

export type GallerySceneId = 'living-room' | 'product-showcase' | 'art-gallery' | 'final-showcase';
