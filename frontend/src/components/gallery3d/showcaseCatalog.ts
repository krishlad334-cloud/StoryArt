import type { HomepagePayload } from '@/components/home/HomepageClient';
import { getCanvasArtworkImageUrl, isRollerBlindProduct } from '@/lib/utils';
import type { Product } from '@/types';
import type { GalleryCollectionSpot, ShowcaseArtwork } from './types';

export const DEFAULT_SHOWCASE_ARTWORKS: ShowcaseArtwork[] = [
  {
    key: 'showcase-abstract-golden-horizon',
    slug: 'abstract-golden-horizon',
    title: 'Abstract Golden Horizon',
    sizeLabel: '24 × 36 Inches',
    price: 2499,
    originalPrice: 3499,
    imageUrl: '/images/canvas-earth-horizon.jpg',
    fallbackUrl: '/images/canvas-earth-horizon.jpg',
    categoryLabel: 'Signature Canvas',
    materialLabel: '380 GSM Unframed Gallery-Wrapped Canvas',
    orientation: 'landscape',
    frameTone: 'brass',
    inStock: true,
    dimensionsMeters: [1.85, 1.32],
  },
  {
    key: 'showcase-terracotta-impasto',
    slug: 'terracotta-horizon-impasto-canvas',
    title: 'Terracotta Horizon Impasto Canvas',
    sizeLabel: '24 × 30 Inches',
    price: 5490,
    originalPrice: 6490,
    imageUrl: '/images/impasto-terracotta-oak.jpg',
    fallbackUrl: '/images/impasto-terracotta-oak.jpg',
    categoryLabel: 'Abstract Collection',
    materialLabel: 'Textured Belgian Linen Canvas',
    orientation: 'portrait',
    frameTone: 'walnut',
    inStock: true,
    dimensionsMeters: [1.42, 1.72],
  },
  {
    key: 'showcase-coastal-serenity',
    slug: 'coastal-horizon-tranquility-canvas',
    title: 'Coastal Horizon Tranquility Canvas',
    sizeLabel: '30 × 40 Inches',
    price: 4950,
    originalPrice: 5890,
    imageUrl: '/images/canvas-art/coastal-horizon-canvas.jpg',
    fallbackUrl: '/images/canvas-art/coastal-horizon-canvas.jpg',
    categoryLabel: 'Serene Horizon',
    materialLabel: 'Cotton-Linen Gallery Wrap',
    orientation: 'landscape',
    frameTone: 'charcoal',
    inStock: true,
    dimensionsMeters: [1.92, 1.36],
  },
];

function computeDimensionsMeters(
  orientation: Product['orientation'] | undefined,
  variantSize?: string
): [number, number] {
  if (variantSize) {
    const match = variantSize.match(/(\d+(?:\.\d+)?)\s*[x×]\s*(\d+(?:\.\d+)?)/i);
    if (match) {
      const a = Number(match[1]);
      const b = Number(match[2]);
      if (Number.isFinite(a) && Number.isFinite(b) && a > 0 && b > 0) {
        const aspect =
          orientation === 'landscape' || orientation === 'panoramic'
            ? Math.max(a, b) / Math.min(a, b)
            : Math.min(a, b) / Math.max(a, b);
        const clampedAspect = Math.min(1.85, Math.max(0.66, aspect));
        if (clampedAspect >= 1) {
          return [1.85, Number((1.85 / clampedAspect).toFixed(2))];
        }
        return [Number((1.72 * clampedAspect).toFixed(2)), 1.72];
      }
    }
  }
  if (orientation === 'square') return [1.55, 1.55];
  if (orientation === 'landscape' || orientation === 'panoramic') return [1.92, 1.34];
  return [1.38, 1.72];
}

function formatInchesLabel(raw?: string): string {
  if (!raw) return '24 × 36 Inches';
  const cleaned = raw.replace(/in\b/i, 'Inches').replace(/x/i, ' × ').replace(/\s+/g, ' ').trim();
  return cleaned;
}

const FRAME_TONES: Array<ShowcaseArtwork['frameTone']> = ['brass', 'walnut', 'charcoal'];

export function buildShowcaseArtworksFromHomepage(data?: HomepagePayload | null): ShowcaseArtwork[] {
  if (!data) return DEFAULT_SHOWCASE_ARTWORKS;

  const pool = [...(data.bestsellers || []), ...(data.featured || []), ...(data.newArrivals || [])];
  const seen = new Set<string>();
  const canvasProducts: Product[] = [];

  for (const product of pool) {
    if (!product || seen.has(product._id)) continue;
    seen.add(product._id);
    if (product.productType !== 'physical' || isRollerBlindProduct(product)) continue;
    canvasProducts.push(product);
    if (canvasProducts.length >= 3) break;
  }

  if (canvasProducts.length === 0) {
    return DEFAULT_SHOWCASE_ARTWORKS;
  }

  const mapped: ShowcaseArtwork[] = canvasProducts.map((product, index) => {
    const activeVariant = product.variants?.find((v) => v.isActive) || product.variants?.[0];
    const effectivePrice =
      activeVariant?.discountPrice ?? activeVariant?.price ?? product.discountPrice ?? product.basePrice;
    const baseOriginal = activeVariant?.price ?? product.basePrice;
    const hasOriginal = Boolean(baseOriginal && baseOriginal > effectivePrice);
    const totalStock =
      product.variants?.reduce((sum, v) => sum + (v.availableStock || 0), 0) ??
      activeVariant?.availableStock ??
      1;
    const catName =
      typeof product.category === 'object' && product.category?.name
        ? product.category.name
        : 'Curated Canvas';
    const rawImg = product.images?.find((img) => img.isPrimary)?.url || product.images?.[0]?.url;
    const fallbackUrl =
      DEFAULT_SHOWCASE_ARTWORKS[index % DEFAULT_SHOWCASE_ARTWORKS.length]?.fallbackUrl ||
      '/images/canvas-earth-horizon.jpg';

    return {
      key: `db-${product._id}`,
      productId: product._id,
      variantId: activeVariant?._id,
      slug: product.slug,
      title: product.title,
      sizeLabel: formatInchesLabel(activeVariant?.size || product.availableSizes?.[0]),
      price: effectivePrice,
      originalPrice: hasOriginal ? baseOriginal : undefined,
      imageUrl: getCanvasArtworkImageUrl(product.slug, rawImg),
      fallbackUrl,
      categoryLabel: catName,
      materialLabel: activeVariant?.material || product.materials?.[0] || 'Gallery-Wrapped Canvas',
      orientation: activeVariant?.orientation || product.orientation || 'portrait',
      frameTone: FRAME_TONES[index % FRAME_TONES.length],
      inStock: totalStock > 0,
      dimensionsMeters: computeDimensionsMeters(
        activeVariant?.orientation || product.orientation,
        activeVariant?.size || product.availableSizes?.[0]
      ),
    };
  });

  // Pad cleanly to 3 canvases if DB currently has fewer than 3 non-blind artworks
  while (mapped.length < 3) {
    const fallback = DEFAULT_SHOWCASE_ARTWORKS[mapped.length];
    if (!mapped.some((item) => item.slug === fallback.slug)) {
      mapped.push(fallback);
    } else {
      break;
    }
  }

  return mapped;
}

export const GALLERY_COLLECTION_SPOTS: GalleryCollectionSpot[] = [
  {
    key: 'abstract-collection',
    label: 'Abstract Collection',
    subtitle: 'Warm mineral impasto & expressive palette-knife forms',
    href: '/shop?category=abstract-art',
    title: 'Ochre Forest Abstract Canvas',
    imageUrl: '/images/canvas-art/ochre-forest-abstract-canvas.jpg',
    fallbackUrl: '/images/impasto-terracotta-oak.jpg',
    position: [0.3, 1.9, -6.2],
    rotationY: Math.PI / 2,
    sizeMeters: [1.95, 1.48],
    frameTone: 'walnut',
  },
  {
    key: 'nature-collection',
    label: 'Nature Collection',
    subtitle: 'Botanical eucalyptus, emerald valleys & wildflower studies',
    href: '/shop?category=nature-art',
    title: 'Emerald Mist Valleys Canvas',
    imageUrl: '/images/canvas-art/emerald-mist-valleys-canvas.jpg',
    fallbackUrl: '/images/canvas-art/wildflower-meadow-canvas.jpg',
    position: [8.1, 1.9, -10.2],
    rotationY: -Math.PI / 2,
    sizeMeters: [1.95, 1.48],
    frameTone: 'brass',
  },
  {
    key: 'modern-art',
    label: 'Modern Art',
    subtitle: 'Architectural Bauhaus arches in clay terracotta & sage',
    href: '/shop?category=modern-art',
    title: 'Bauhaus Geometry Canvas',
    imageUrl: '/images/canvas-art/bauhaus-gallery-canvas.jpg',
    fallbackUrl: '/images/canvas-art/travertine-arches-canvas.jpg',
    position: [0.3, 1.9, -14.2],
    rotationY: Math.PI / 2,
    sizeMeters: [1.85, 1.55],
    frameTone: 'charcoal',
  },
  {
    key: 'minimalist-collection',
    label: 'Minimalist Collection',
    subtitle: 'Quiet ink linework & tactile unframed Belgian linen',
    href: '/shop?category=canvas-art',
    title: 'Ink Minimalist Studio Study',
    imageUrl: '/images/canvas-art/ink-minimalist-canvas.jpg',
    fallbackUrl: '/images/canvas-earth-horizon.jpg',
    position: [8.1, 1.9, -18.2],
    rotationY: -Math.PI / 2,
    sizeMeters: [1.55, 1.92],
    frameTone: 'walnut',
  },
  {
    key: 'luxury-canvas-collection',
    label: 'Luxury Canvas Collection',
    subtitle: 'Collector diptychs, multi-panel sets & gallery centerpieces',
    href: '/collections',
    title: 'Travertine Arches Grand Edition',
    imageUrl: '/images/canvas-art/travertine-arches-canvas.jpg',
    fallbackUrl: '/images/canvas-art/tuscan-triptych-canvas.jpg',
    position: [2.25, 1.95, -23.0],
    rotationY: Math.PI / 6,
    sizeMeters: [2.1, 1.55],
    frameTone: 'brass',
  },
];
