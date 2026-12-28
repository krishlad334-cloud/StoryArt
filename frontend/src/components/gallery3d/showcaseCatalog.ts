import type { HomepagePayload } from '@/components/home/HomepageClient';
import {
  getFallbackCanvasImage,
  isRollerBlindProduct,
  resolveImageUrl,
} from '@/lib/utils';
import type { Product } from '@/types';
import type {
  FeaturedCanvasProduct,
  GalleryCollectionSpot,
  ShowcaseArtwork,
} from './types';

function toPositiveNumber(val: unknown): number | null {
  if (typeof val !== 'number' || !Number.isFinite(val) || val <= 0) {
    return null;
  }
  return val;
}

function formatDatabaseDimensions(raw?: string | null): string | null {
  if (!raw || typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  return trimmed
    .replace(/\bin\b/gi, 'Inches')
    .replace(/(\d)\s*[x×]\s*(\d)/gi, '$1 × $2')
    .replace(/\s+/g, ' ')
    .trim();
}

function sanitizeCanvasMaterial(raw?: string | null): string | null {
  if (!raw || typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  if (/frame|oak|walnut|metal|brass|acrylic/i.test(trimmed)) {
    return 'Gallery-Wrapped Canvas';
  }
  return trimmed;
}

/**
 * Maps a single real MongoDB Product document into strictly validated UI/3D fields
 * without inventing missing dimensions, prices, or unavailable records.
 */
export function mapProductToFeaturedCanvas(product: Product): FeaturedCanvasProduct | null {
  if (!product?._id || !product?.title || !product?.slug) return null;

  const activeVariants = (product.variants || []).filter((v) => v && v.isActive !== false);
  const inStockVariant = activeVariants.find((v) => (v.availableStock ?? 0) > 0);
  const activeVariant = inStockVariant || activeVariants[0] || product.variants?.[0];

  const variantBase = toPositiveNumber(activeVariant?.price);
  const variantDiscount = toPositiveNumber(activeVariant?.discountPrice);
  const prodBase = toPositiveNumber(product.basePrice);
  const prodDiscount = toPositiveNumber(product.discountPrice);

  const rawBase = variantBase ?? prodBase;
  const rawDiscount = variantBase !== null ? variantDiscount : prodDiscount;

  let sellingPrice: number | null = null;
  let originalPrice: number | null = null;

  if (rawDiscount !== null && rawBase !== null && rawDiscount < rawBase) {
    sellingPrice = rawDiscount;
    originalPrice = rawBase;
  } else if (rawBase !== null) {
    sellingPrice = rawBase;
    originalPrice = null;
  } else if (rawDiscount !== null) {
    sellingPrice = rawDiscount;
    originalPrice = null;
  }

  const rawDimensions =
    activeVariant?.size?.trim() ||
    product.availableSizes?.find((s) => Boolean(s && s.trim()))?.trim() ||
    null;

  const rawPrimaryImg =
    activeVariant?.image?.trim() ||
    product.images?.find((img) => img?.isPrimary && img.url?.trim())?.url?.trim() ||
    product.images?.find((img) => Boolean(img?.url?.trim()))?.url?.trim() ||
    null;

  const resolvedImg = rawPrimaryImg ? resolveImageUrl(rawPrimaryImg, product.slug) : null;
  const fallbackImageUrl = getFallbackCanvasImage(product.slug || product.title);

  const totalVariantStock = activeVariants.reduce(
    (sum, v) => sum + Math.max(0, v.availableStock || 0),
    0
  );
  const availableStock =
    product.productType === 'digital'
      ? 999
      : activeVariant
        ? Math.max(0, activeVariant.availableStock || 0)
        : totalVariantStock;
  const inStock = product.productType === 'digital' || availableStock > 0;

  const categoryLabel =
    typeof product.category === 'object' && product.category?.name
      ? product.category.name
      : null;

  const materialLabel = sanitizeCanvasMaterial(
    activeVariant?.material || product.materials?.[0] || null
  );

  return {
    id: product._id,
    variantId: activeVariant?._id,
    slug: product.slug,
    title: product.title,
    categoryLabel,
    shortDescription: product.shortDescription?.trim() || null,
    dimensionsLabel: formatDatabaseDimensions(rawDimensions),
    materialLabel,
    sellingPrice,
    originalPrice,
    imageUrl: resolvedImg,
    fallbackImageUrl,
    hasProductImage: Boolean(resolvedImg),
    inStock,
    availableStock,
    orientation: activeVariant?.orientation || product.orientation || 'portrait',
  };
}

/**
 * Selects the primary real published physical canvas artwork from the database homepage payload.
 * Returns null if no real published canvas products are present.
 */
export function resolveFeaturedCanvasProduct(
  data?: HomepagePayload | null
): FeaturedCanvasProduct | null {
  if (!data) return null;

  const candidates = [
    ...(data.bestsellers || []),
    ...(data.featured || []),
    ...(data.limitedEdition || []),
    ...(data.canvasCollection || []),
    ...(data.newArrivals || []),
  ];

  const seen = new Set<string>();
  const validProducts: Product[] = [];

  for (const product of candidates) {
    if (!product?._id || seen.has(product._id)) continue;
    seen.add(product._id);
    if (product.status && product.status !== 'published') continue;
    if (product.productType !== 'physical' || isRollerBlindProduct(product)) continue;
    validProducts.push(product);
  }

  if (validProducts.length === 0) return null;

  // Prefer an in-stock canvas with a valid image and valid price
  const mappedList = validProducts
    .map(mapProductToFeaturedCanvas)
    .filter((item): item is FeaturedCanvasProduct => Boolean(item));

  const preferred =
    mappedList.find((p) => p.inStock && p.hasProductImage && p.sellingPrice !== null) ||
    mappedList.find((p) => p.hasProductImage && p.sellingPrice !== null) ||
    mappedList[0] ||
    null;

  return preferred;
}

export const DEFAULT_SHOWCASE_ARTWORKS: ShowcaseArtwork[] = [
  {
    key: 'showcase-abstract-golden-horizon',
    slug: 'abstract-golden-horizon',
    title: 'Abstract Golden Horizon',
    sizeLabel: '24 × 36 Inches',
    price: 2499,
    originalPrice: 3499,
    imageUrl: '/images/showcase/gold-abstract-horizon.jpg',
    fallbackUrl: '/images/showcase/gold-abstract-horizon.jpg',
    categoryLabel: 'Signature Canvas',
    materialLabel: '380 GSM Gallery-Wrapped Canvas',
    orientation: 'landscape',
    frameTone: 'charcoal',
    inStock: true,
    dimensionsMeters: [2.42, 1.32],
  },
];

export function buildShowcaseArtworksFromHomepage(data?: HomepagePayload | null): ShowcaseArtwork[] {
  const featured = resolveFeaturedCanvasProduct(data);
  if (!featured) return [];
  return [
    {
      key: `db-${featured.id}`,
      productId: featured.id,
      variantId: featured.variantId,
      slug: featured.slug,
      title: featured.title,
      sizeLabel: featured.dimensionsLabel || '',
      price: featured.sellingPrice ?? 0,
      originalPrice: featured.originalPrice ?? undefined,
      imageUrl: featured.imageUrl || featured.fallbackImageUrl,
      fallbackUrl: featured.fallbackImageUrl,
      categoryLabel: featured.categoryLabel || 'Canvas Art',
      materialLabel: featured.materialLabel || 'Gallery-Wrapped Canvas',
      orientation: featured.orientation,
      frameTone: 'charcoal',
      inStock: featured.inStock,
      dimensionsMeters: [2.35, 1.55],
    },
  ];
}

export const GALLERY_COLLECTION_SPOTS: GalleryCollectionSpot[] = [
  {
    key: 'abstract-collection',
    label: 'Abstract Collection',
    subtitle: 'Impasto gold leaf, charcoal & warm mineral canvas reliefs',
    href: '/shop?category=abstract-art',
    title: 'Abstract Golden Horizon',
    imageUrl: '/images/showcase/gold-abstract-horizon.jpg',
    fallbackUrl: '/images/impasto-terracotta-oak.jpg',
    position: [-7.9, 1.96, -10.5],
    rotationY: Math.PI / 2,
    sizeMeters: [2.5, 1.36],
    frameTone: 'charcoal',
  },
];
