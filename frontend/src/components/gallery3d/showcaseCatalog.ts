import {
  GALLERY_AXIS_X,
  GALLERY_CHAMBER_STEP_Z,
  GALLERY_FIRST_CHAMBER_Z,
  GALLERY_WALL_EAST_X,
  GALLERY_WALL_WEST_X,
} from './scrollProgressMath';
import type { HomepagePayload } from '@/components/home/HomepageClient';
import {
  getFallbackCanvasImage,
  isRollerBlindProduct,
  resolveImageUrl,
} from '@/lib/utils';
import type { Product } from '@/types';
import type {
  FeaturedCanvasProduct,
  GalleryBayArtwork,
  GalleryCollectionSection,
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

export const DEFAULT_SHOWCASE_LIMIT = 8;

/**
 * Selects an ordered curated collection of published physical canvas artworks
 * from the database homepage payload for sequential showcase scrolling.
 */
export function resolveShowcaseCanvasProducts(
  data?: HomepagePayload | null,
  maxItems = DEFAULT_SHOWCASE_LIMIT
): FeaturedCanvasProduct[] {
  if (!data || maxItems <= 0) return [];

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

  if (validProducts.length === 0) return [];

  const mappedList = validProducts
    .map(mapProductToFeaturedCanvas)
    .filter((item): item is FeaturedCanvasProduct => Boolean(item));

  // Prioritize complete, in-stock canvas artworks with valid images and pricing first
  const tier1 = mappedList.filter((p) => p.inStock && p.hasProductImage && p.sellingPrice !== null);
  const tier2 = mappedList.filter(
    (p) => !(p.inStock && p.hasProductImage && p.sellingPrice !== null) && p.hasProductImage && p.sellingPrice !== null
  );
  const tier3 = mappedList.filter((p) => !p.hasProductImage || p.sellingPrice === null);

  return [...tier1, ...tier2, ...tier3].slice(0, maxItems);
}

/**
 * Selects the primary real published physical canvas artwork from the database homepage payload.
 * Returns null if no real published canvas products are present.
 */
export function resolveFeaturedCanvasProduct(
  data?: HomepagePayload | null
): FeaturedCanvasProduct | null {
  return resolveShowcaseCanvasProducts(data, DEFAULT_SHOWCASE_LIMIT)[0] || null;
}

/**
 * Selects the single centerpiece artwork kept on the Living Room front wall above the sectional sofa:
 * prioritizes the 5-piece panoramic sunset canvas (6th showcase artwork), returning at most 1 product
 * so all remaining artworks are showcased one-by-one inside the Luxury Showroom Gallery.
 */
/**
 * Selects the single centerpiece artwork kept on the Living Room front wall above the sectional sofa:
 * prioritizes Admin's featured panoramic centerpiece or the primary published canvas artwork,
 * returning [] when no published canvas products exist in the database.
 */
export function resolveLivingRoomShowcaseProducts(
  data?: HomepagePayload | null
): FeaturedCanvasProduct[] {
  const pinnedLivingId = data?.galleryCuration?.livingRoomProductId;
  if (pinnedLivingId) {
    const searchPool = [
      ...(data?.curatedGalleryProducts || []),
      ...(data?.bestsellers || []),
      ...(data?.featured || []),
      ...(data?.limitedEdition || []),
      ...(data?.canvasCollection || []),
      ...(data?.newArrivals || []),
    ];
    const match = searchPool.find((p) => p?._id === pinnedLivingId);
    if (match) {
      const mapped = mapProductToFeaturedCanvas(match);
      if (mapped) return [mapped];
    }
  }

  const candidates = resolveShowcaseCanvasProducts(data, 24);
  if (candidates.length === 0) return [];

  const fivePanel = candidates.find(
    (p) =>
      p.slug.includes('majestic-mountain-sunset') ||
      /5-piece|five-panel|five\s*piece/i.test(p.title)
  );
  const chosen = fivePanel || candidates[0];
  return chosen ? [chosen] : [];
}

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

function getOrientationSizeMeters(
  orientation: FeaturedCanvasProduct['orientation']
): [number, number] {
  switch (orientation) {
    case 'panoramic':
      return [2.85, 1.75];
    case 'landscape':
      return [2.55, 1.85];
    case 'square':
      return [2.15, 2.15];
    case 'portrait':
    default:
      return [1.68, 2.34];
  }
}

const VIGNETTE_CYCLE: ReadonlyArray<'mattress' | 'daybed' | 'bench'> = [
  'mattress',
  'bench',
  'daybed',
];

/**
 * Resolves Luxury Showroom Gallery exhibition bays exclusively from real published
 * canvas artworks added in Admin / MongoDB (West wall -> North Centerpiece -> East wall).
 * Returns [] if no published canvas products exist in the database.
 */
export function resolveGalleryCollections(
  data?: HomepagePayload | null,
  maxItems = 15
): GalleryCollectionSection[] {
  if (!data || maxItems <= 0) return [];

  const rawPool = [
    ...(data.canvasCollection || []),
    ...(data.featured || []),
    ...(data.bestsellers || []),
    ...(data.limitedEdition || []),
    ...(data.newArrivals || []),
    ...(data.curatedGalleryProducts || []),
  ];

  const seenProdIds = new Set<string>();
  const allCanvasEntries: Array<{
    feat: FeaturedCanvasProduct;
    catSlug: string;
    isFeatured: boolean;
  }> = [];
  const productById = new Map<string, { feat: FeaturedCanvasProduct; catSlug: string }>();

  for (const prod of rawPool) {
    if (!prod?._id || seenProdIds.has(prod._id)) continue;
    seenProdIds.add(prod._id);
    if (prod.status && prod.status !== 'published') continue;
    if (prod.productType !== 'physical' || isRollerBlindProduct(prod)) continue;
    const feat = mapProductToFeaturedCanvas(prod);
    if (!feat || !feat.hasProductImage || !feat.imageUrl) continue;
    const catSlug =
      typeof prod.category === 'object' && prod.category?.slug ? prod.category.slug : 'canvas-art';
    const entry = { feat, catSlug, isFeatured: Boolean(prod.isFeatured) };
    productById.set(prod._id, { feat, catSlug });
    allCanvasEntries.push(entry);
  }

  if (allCanvasEntries.length === 0) {
    return [];
  }

  const RETIRED_GALLERY_BAY_SLUGS = new Set([
    'botanical-eucalyptus-diptych-canvas',
    'silver-eucalyptus-brushwork-canvas',
    'coastal-horizon-tranquility-canvas',
  ]);

  // Keep living-room centerpiece separate when 2+ canvas artworks exist in the catalog
  const centerpiece = resolveLivingRoomShowcaseProducts(data)[0];
  const withoutCenterpiece = centerpiece
    ? allCanvasEntries.filter((entry) => entry.feat.id !== centerpiece.id)
    : allCanvasEntries;
  const curatedPool = withoutCenterpiece.filter(
    (entry) => !RETIRED_GALLERY_BAY_SLUGS.has(entry.feat.slug)
  );
  const candidateEntries =
    curatedPool.length >= maxItems
      ? curatedPool
      : withoutCenterpiece.length > 0
        ? withoutCenterpiece
        : allCanvasEntries;

  // Match Admin curation ordering identically: named artworks -> priced -> featured -> pool order
  const rankedEntries = [...candidateEntries].sort((a, b) => {
    const aWhatsApp = /^whatsapp\s+image/i.test(a.feat.title) ? 1 : 0;
    const bWhatsApp = /^whatsapp\s+image/i.test(b.feat.title) ? 1 : 0;
    if (aWhatsApp !== bWhatsApp) return aWhatsApp - bWhatsApp;

    const aPriced = a.feat.sellingPrice !== null && a.feat.sellingPrice > 0 ? 0 : 1;
    const bPriced = b.feat.sellingPrice !== null && b.feat.sellingPrice > 0 ? 0 : 1;
    if (aPriced !== bPriced) return aPriced - bPriced;

    return (b.isFeatured ? 1 : 0) - (a.isFeatured ? 1 : 0);
  });

  const selected = rankedEntries.slice(0, maxItems);
  const totalCount = selected.length;
  const pairCount = Math.max(1, Math.floor((totalCount - 1) / 2));
  const northIndex = pairCount;

  // Pin specific flagship artworks to their curated gallery wall locations when present
  const pinSlugToIndex = (slug: string, targetIdx: number) => {
    if (targetIdx < 0 || targetIdx >= selected.length) return;
    const currentIdx = selected.findIndex((entry) => entry.feat.slug === slug);
    if (currentIdx === -1 || currentIdx === targetIdx) return;
    const temp = selected[targetIdx];
    selected[targetIdx] = selected[currentIdx];
    selected[currentIdx] = temp;
  };

  pinSlugToIndex('divine-ganesha-impasto-canvas', northIndex);
  pinSlugToIndex('royal-peacock-jharokha-canvas', 1);
  pinSlugToIndex('mothers-warmth-impasto-canvas', Math.max(0, northIndex - 1));

  const bayOverrides = new Map(
    (data.galleryCuration?.bays || []).map((bay) => [bay.bayIndex, bay])
  );

  return selected.map((baseEntry, index) => {
    const override = bayOverrides.get(index);
    const matchedProd = override?.productId ? productById.get(override.productId) : undefined;
    const activeEntry = matchedProd || baseEntry;
    const { feat, catSlug } = activeEntry;

    const customUrl = override?.customImageUrl?.trim()
      ? resolveImageUrl(override.customImageUrl.trim(), feat.slug)
      : null;
    const resolvedTitle = override?.customTitle?.trim() || feat.title;
    const resolvedPrice =
      typeof override?.customPrice === 'number' && override.customPrice > 0
        ? override.customPrice
        : feat.sellingPrice;

    const isFinalNorthBay = totalCount >= 2 && index === northIndex;
    const isWestWall = index < northIndex;
    const chamberZ = isFinalNorthBay
      ? -(pairCount - 1) * GALLERY_CHAMBER_STEP_Z - 5.2
      : isWestWall
        ? GALLERY_FIRST_CHAMBER_Z - index * GALLERY_CHAMBER_STEP_Z
        : GALLERY_FIRST_CHAMBER_Z - (totalCount - 1 - index) * GALLERY_CHAMBER_STEP_Z;

    const position: [number, number, number] = isFinalNorthBay
      ? [GALLERY_AXIS_X, 2.38, chamberZ + 0.14]
      : [isWestWall ? GALLERY_WALL_WEST_X : GALLERY_WALL_EAST_X, 2.16, chamberZ];
    const rotationY = isFinalNorthBay ? 0 : isWestWall ? Math.PI / 2 : -Math.PI / 2;
    const resolvedHref =
      !matchedProd && customUrl && !override?.productId ? '/shop' : `/product/${feat.slug}`;

    const artwork: GalleryBayArtwork = {
      key: `bay-${index}-${feat.id}`,
      productId: feat.id,
      slug: feat.slug,
      title: resolvedTitle,
      imageUrl: customUrl || feat.imageUrl || feat.fallbackImageUrl,
      fallbackUrl: feat.fallbackImageUrl,
      dimensionsLabel: feat.dimensionsLabel,
      sellingPrice: resolvedPrice,
      cropRect: override?.cropRect ?? null,
      position,
      rotationY,
      sizeMeters: getOrientationSizeMeters(feat.orientation),
    };

    return {
      key: `bay-${index}-${feat.id}`,
      name: feat.categoryLabel || 'Canvas Art',
      subtitle: feat.shortDescription || '',
      categorySlug: catSlug,
      href: resolvedHref,
      vignetteStyle: VIGNETTE_CYCLE[index % VIGNETTE_CYCLE.length],
      artworks: [artwork],
    };
  });
}
