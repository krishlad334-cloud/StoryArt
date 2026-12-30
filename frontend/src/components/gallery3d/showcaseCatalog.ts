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
export function resolveLivingRoomShowcaseProducts(
  data?: HomepagePayload | null
): FeaturedCanvasProduct[] {
  const candidates = resolveShowcaseCanvasProducts(data, 16);
  if (candidates.length === 0) return [];

  const fivePanel = candidates.find(
    (p) =>
      p.slug.includes('majestic-mountain-sunset') ||
      /5-piece|five-panel|five\s*piece/i.test(p.title)
  );
  const chosen = fivePanel || candidates[Math.min(5, candidates.length - 1)] || candidates[0];
  return chosen ? [chosen] : [];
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

interface ShowroomStationBlueprint {
  key: string;
  name: string;
  artTitle: string;
  subtitle: string;
  dimensionsLabel: string;
  categorySlug: string;
  matchSlugs: string[];
  imageUrl: string;
  sizeMeters: [number, number];
  vignetteStyle: 'mattress' | 'daybed' | 'bench';
  accentTone: string;
}

const SHOWROOM_BAY_BLUEPRINTS: ShowroomStationBlueprint[] = [
  {
    key: 'showroom-rose-quartz',
    name: 'Abstract Impasto',
    artTitle: 'Blush Quartz & Crimson Impasto',
    subtitle: 'Sculpted rose and ochre palette-knife texture framed over a warm quilted floor daybed.',
    dimensionsLabel: '36 × 36 Inches',
    categorySlug: 'abstract-art',
    matchSlugs: ['abstract-art'],
    imageUrl: '/images/showroom/01-rose-crimson-impasto.jpg',
    sizeMeters: [2.15, 2.15],
    vignetteStyle: 'mattress',
    accentTone: '#C88D8D',
  },
  {
    key: 'showroom-baroque-floral',
    name: 'Heritage Still Life',
    artTitle: 'Dutch Florals in Antique Brass',
    subtitle: 'Chiaroscuro oil botanical composition anchored above an heirloom walnut gallery console.',
    dimensionsLabel: '24 × 36 Inches',
    categorySlug: 'vintage-art',
    matchSlugs: ['vintage-art'],
    imageUrl: '/images/showroom/02-baroque-floral-brass-vase.jpg',
    sizeMeters: [1.56, 2.34],
    vignetteStyle: 'bench',
    accentTone: '#9C7B52',
  },
  {
    key: 'showroom-dusk-kites',
    name: 'Modern Narrative',
    artTitle: 'Jaipur Terrace Kite Flyers',
    subtitle: 'Sunlit coral twilight brushwork paired with warm timber gallery seating.',
    dimensionsLabel: '32 × 32 Inches',
    categorySlug: 'modern-art',
    matchSlugs: ['modern-art'],
    imageUrl: '/images/showroom/03-dusk-rooftop-kites.jpg',
    sizeMeters: [2.05, 2.05],
    vignetteStyle: 'daybed',
    accentTone: '#D48A6C',
  },
  {
    key: 'showroom-kyoto-sumi',
    name: 'Minimalist Zen',
    artTitle: 'Kyoto Dawn Sumi Ink Horizon',
    subtitle: 'Raw linen atmospheric sumi wash resting above a serene low floor mattress platform.',
    dimensionsLabel: '36 × 36 Inches',
    categorySlug: 'limited-edition',
    matchSlugs: ['limited-edition', 'canvas-art'],
    imageUrl: '/images/showroom/04-kyoto-sumi-red-sun.jpg',
    sizeMeters: [2.20, 2.20],
    vignetteStyle: 'mattress',
    accentTone: '#B55B45',
  },
  {
    key: 'showroom-sandstone-relief',
    name: 'Mineral Texture',
    artTitle: 'Limestone Strata Sculpted Relief',
    subtitle: 'Organic chalk and raw sand plaster curves presented above a curved bouclé gallery lounge.',
    dimensionsLabel: '36 × 36 Inches',
    categorySlug: 'abstract-art',
    matchSlugs: ['abstract-art'],
    imageUrl: '/images/showroom/05-sandstone-relief-minimal.jpg',
    sizeMeters: [2.20, 2.20],
    vignetteStyle: 'daybed',
    accentTone: '#CBB8A0',
  },
  {
    key: 'showroom-vermilion-ember',
    name: 'Collector Relief',
    artTitle: 'Vermilion Ember & Sienna Crest',
    subtitle: 'High-relief crimson leaf strokes suspended over carved travertine stonework.',
    dimensionsLabel: '32 × 32 Inches',
    categorySlug: 'abstract-art',
    matchSlugs: ['abstract-art'],
    imageUrl: '/images/showroom/06-vermilion-ember-impasto.jpg',
    sizeMeters: [2.10, 2.10],
    vignetteStyle: 'bench',
    accentTone: '#BA563E',
  },
  {
    key: 'showroom-golden-wisteria',
    name: 'Botanical Impression',
    artTitle: 'Saffron Canopy in Silver Mist',
    subtitle: 'Cadmium golden foliage drifting down a silvery haze above an ochre velvet daybed.',
    dimensionsLabel: '36 × 36 Inches',
    categorySlug: 'nature-art',
    matchSlugs: ['nature-art'],
    imageUrl: '/images/showroom/07-golden-wisteria-mist.jpg',
    sizeMeters: [2.18, 2.18],
    vignetteStyle: 'daybed',
    accentTone: '#CFA234',
  },
  {
    key: 'showroom-mewar-jharokha',
    name: 'Luxury Heritage Finale',
    artTitle: 'Mewar Jharokha Lotus & Peacock',
    subtitle: 'Grand royal palace pavilion miniature crowned in the apse sanctuary hall.',
    dimensionsLabel: '30 × 45 Inches',
    categorySlug: 'premium-collection',
    matchSlugs: ['premium-collection', 'limited-edition'],
    imageUrl: '/images/showroom/15-mewar-jharokha-peacock.jpg',
    sizeMeters: [1.74, 2.60],
    vignetteStyle: 'mattress',
    accentTone: '#416358',
  },
  {
    key: 'showroom-sindoor-peacock',
    name: 'Contemporary Folk',
    artTitle: 'Vermilion Veil & Azure Mayur',
    subtitle: 'Hand-finished figurative canvas in deep sindoor and indigo over a luxury floor bed.',
    dimensionsLabel: '24 × 30 Inches',
    categorySlug: 'vintage-art',
    matchSlugs: ['vintage-art', 'wall-art'],
    imageUrl: '/images/showroom/08-sindoor-peacock-folk.jpg',
    sizeMeters: [1.74, 2.18],
    vignetteStyle: 'mattress',
    accentTone: '#2E585B',
  },
  {
    key: 'showroom-ink-bonsai',
    name: 'Calligraphic Minimalism',
    artTitle: 'Windswept Ink Bonsai Study',
    subtitle: 'Expressive charcoal ink movement balanced beside a sculptural oak gallery bench.',
    dimensionsLabel: '24 × 36 Inches',
    categorySlug: 'limited-edition',
    matchSlugs: ['limited-edition'],
    imageUrl: '/images/showroom/09-windswept-ink-bonsai.jpg',
    sizeMeters: [1.56, 2.34],
    vignetteStyle: 'bench',
    accentTone: '#595046',
  },
  {
    key: 'showroom-lunar-koi',
    name: 'Modern Symbolism',
    artTitle: 'Midnight Indigo Twin Koi Moon',
    subtitle: 'Vermilion and saffron textured folk koi circling an ivory harvest moon.',
    dimensionsLabel: '24 × 30 Inches',
    categorySlug: 'modern-art',
    matchSlugs: ['modern-art'],
    imageUrl: '/images/showroom/10-indigo-lunar-koi.jpg',
    sizeMeters: [1.76, 2.20],
    vignetteStyle: 'bench',
    accentTone: '#253D61',
  },
  {
    key: 'showroom-white-stallions',
    name: 'Statement Panoramic',
    artTitle: 'Seven White Stallions at Dawn',
    subtitle: 'Bold palette-knife horsepower framed above a cognac leather collector sofa.',
    dimensionsLabel: '48 × 32 Inches',
    categorySlug: 'premium-collection',
    matchSlugs: ['premium-collection', 'wall-art'],
    imageUrl: '/images/showroom/11-seven-white-stallions.jpg',
    sizeMeters: [2.76, 1.84],
    vignetteStyle: 'daybed',
    accentTone: '#9C5C38',
  },
  {
    key: 'showroom-regatta-scull',
    name: 'Grand Coastal',
    artTitle: 'Regatta Scull at Deep Blue Dusk',
    subtitle: 'Dynamic aerial oar strokes in Prussian blue and copper leaf above a curved lounge.',
    dimensionsLabel: '48 × 32 Inches',
    categorySlug: 'premium-collection',
    matchSlugs: ['premium-collection', 'modern-art'],
    imageUrl: '/images/showroom/12-ocean-scull-rowing-crew.jpg',
    sizeMeters: [2.76, 1.84],
    vignetteStyle: 'daybed',
    accentTone: '#273E5C',
  },
  {
    key: 'showroom-chakki-spinners',
    name: 'Indian Narrative',
    artTitle: 'Saffron Courtyard Grain Spinners',
    subtitle: 'Warm architectural impasto celebration grounded by a low woven floor daybed.',
    dimensionsLabel: '36 × 36 Inches',
    categorySlug: 'vintage-art',
    matchSlugs: ['vintage-art', 'canvas-art'],
    imageUrl: '/images/showroom/13-heritage-chakki-spinners.jpg',
    sizeMeters: [2.12, 2.12],
    vignetteStyle: 'mattress',
    accentTone: '#A65432',
  },
  {
    key: 'showroom-glacial-mist',
    name: 'Alpine Landscape',
    artTitle: 'Alpine Glacier Ridge & Cloud Mist',
    subtitle: 'Broad slate-blue mountain ridges drifting through soft warm daylight mist.',
    dimensionsLabel: '48 × 32 Inches',
    categorySlug: 'nature-art',
    matchSlugs: ['nature-art'],
    imageUrl: '/images/showroom/14-glacial-mountain-mist.jpg',
    sizeMeters: [2.80, 1.86],
    vignetteStyle: 'daybed',
    accentTone: '#526A78',
  },
];

/**
 * Resolves all 15 Luxury Showroom Gallery exhibition bays along a continuous U-shaped walk
 * (West wall going North -> North Centerpiece -> East wall returning back South to Living Room Hall).
 */
export function resolveGalleryCollections(
  data?: HomepagePayload | null
): GalleryCollectionSection[] {
  const categories = data?.categories || [];
  const totalCount = SHOWROOM_BAY_BLUEPRINTS.length;
  const pairCount = Math.max(1, Math.floor((totalCount - 1) / 2));
  const northIndex = pairCount;

  // Build real DB canvas product pool for showroom price & PDP linking
  const rawPool = [
    ...(data?.bestsellers || []),
    ...(data?.featured || []),
    ...(data?.limitedEdition || []),
    ...(data?.canvasCollection || []),
    ...(data?.newArrivals || []),
  ];
  const seenProdIds = new Set<string>();
  const allCanvasEntries: Array<{ feat: FeaturedCanvasProduct; catSlug: string }> = [];

  for (const prod of rawPool) {
    if (!prod?._id || seenProdIds.has(prod._id)) continue;
    seenProdIds.add(prod._id);
    if (prod.status && prod.status !== 'published') continue;
    if (prod.productType !== 'physical' || isRollerBlindProduct(prod)) continue;
    const feat = mapProductToFeaturedCanvas(prod);
    if (!feat || feat.sellingPrice === null || feat.sellingPrice <= 0) continue;
    const catSlug = typeof prod.category === 'object' ? prod.category?.slug || '' : '';
    allCanvasEntries.push({ feat, catSlug });
  }

  // Reserve dedicated non-centerpiece entries first when multiple canvases exist
  const nonCenterpiecePool = allCanvasEntries.filter(
    (entry) =>
      !entry.feat.slug.includes('majestic-mountain-sunset') &&
      !/5-piece|five-panel|five\s*piece/i.test(entry.feat.title)
  );
  const pool = nonCenterpiecePool.length > 0 ? nonCenterpiecePool : allCanvasEntries;
  const usedIds = new Set<string>();

  return SHOWROOM_BAY_BLUEPRINTS.map((bp, index) => {
    const matchedCat = categories.find(
      (c) => bp.matchSlugs.includes(c.slug) || c.slug === bp.categorySlug
    );
    const resolvedCategorySlug = matchedCat?.slug || bp.categorySlug;

    const chosen =
      pool.find(
        (entry) =>
          !usedIds.has(entry.feat.id) &&
          (bp.matchSlugs.includes(entry.catSlug) || entry.catSlug === bp.categorySlug)
      ) ||
      pool.find(
        (entry) =>
          !usedIds.has(entry.feat.id) && !/^whatsapp\s+image/i.test(entry.feat.title)
      ) ||
      pool.find((entry) => !usedIds.has(entry.feat.id)) ||
      pool.find(
        (entry) => bp.matchSlugs.includes(entry.catSlug) || entry.catSlug === bp.categorySlug
      ) ||
      (pool.length > 0 ? pool[index % pool.length] : undefined);

    if (chosen) {
      usedIds.add(chosen.feat.id);
    }

    const sellingPrice = chosen ? chosen.feat.sellingPrice : null;
    const artworkSlug = chosen
      ? chosen.feat.slug
      : `shop?category=${encodeURIComponent(resolvedCategorySlug)}`;
    const href = chosen ? `/product/${chosen.feat.slug}` : `/shop?category=${encodeURIComponent(resolvedCategorySlug)}`;

    const isFinalNorthBay = index === northIndex;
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

    const artwork: GalleryBayArtwork = {
      key: `${bp.key}-canvas`,
      slug: artworkSlug,
      title: bp.artTitle,
      imageUrl: bp.imageUrl,
      fallbackUrl: bp.imageUrl,
      dimensionsLabel: bp.dimensionsLabel,
      sellingPrice,
      position,
      rotationY,
      sizeMeters: bp.sizeMeters,
    };

    return {
      key: bp.key,
      name: bp.name,
      subtitle: bp.subtitle,
      categorySlug: resolvedCategorySlug,
      href,
      vignetteStyle: bp.vignetteStyle,
      accentTone: bp.accentTone,
      artworks: [artwork],
    };
  });
}
