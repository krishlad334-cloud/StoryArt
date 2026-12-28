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
    imageUrl: '/images/showcase/gold-abstract-horizon.jpg',
    fallbackUrl: '/images/showcase/gold-abstract-horizon.jpg',
    categoryLabel: 'Signature Canvas',
    materialLabel: '380 GSM Gallery-Wrapped Canvas · Matte Aluminum Frame',
    orientation: 'landscape',
    frameTone: 'charcoal',
    inStock: true,
    dimensionsMeters: [2.42, 1.32],
  },
  {
    key: 'showcase-onyx-gold-flow',
    slug: 'onyx-gold-abstract-flow',
    title: 'Onyx & Gold Leaf Horizon',
    sizeLabel: '30 × 40 Inches',
    price: 4950,
    originalPrice: 5990,
    imageUrl: '/images/showcase/portrait-gold-onyx-wave.jpg',
    fallbackUrl: '/images/showcase/portrait-gold-onyx-wave.jpg',
    categoryLabel: 'Luxury Canvas Collection',
    materialLabel: 'Cotton-Linen Texture Relief',
    orientation: 'portrait',
    frameTone: 'charcoal',
    inStock: true,
    dimensionsMeters: [1.38, 1.72],
  },
  {
    key: 'showcase-crimson-maple-sunset',
    slug: 'crimson-maple-sunset-horizon',
    title: 'Crimson Maple Sunset Panorama',
    sizeLabel: '24 × 42 Inches',
    price: 3890,
    originalPrice: 4690,
    imageUrl: '/images/showcase/crimson-maple-sunset.jpg',
    fallbackUrl: '/images/showcase/crimson-maple-sunset.jpg',
    categoryLabel: 'Nature Collection',
    materialLabel: 'Archival Pigment Fine-Art Canvas',
    orientation: 'landscape',
    frameTone: 'charcoal',
    inStock: true,
    dimensionsMeters: [2.45, 1.32],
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
        const clampedAspect = Math.min(1.9, Math.max(0.68, aspect));
        if (clampedAspect >= 1) {
          return [2.25, Number((2.25 / clampedAspect).toFixed(2))];
        }
        return [Number((1.72 * clampedAspect).toFixed(2)), 1.72];
      }
    }
  }
  if (orientation === 'square') return [1.58, 1.58];
  if (orientation === 'landscape' || orientation === 'panoramic') return [2.35, 1.34];
  return [1.36, 1.7];
}

function formatInchesLabel(raw?: string): string {
  if (!raw) return '24 × 36 Inches';
  return raw.replace(/in\b/i, 'Inches').replace(/x/i, ' × ').replace(/\s+/g, ' ').trim();
}

const FRAME_TONES: Array<ShowcaseArtwork['frameTone']> = ['charcoal', 'walnut', 'brass'];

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
      '/images/showcase/gold-abstract-horizon.jpg';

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
  {
    key: 'nature-collection',
    label: 'Nature Collection',
    subtitle: 'Alpine reflection peaks, misty valleys & organic coastal vistas',
    href: '/shop?category=nature-art',
    title: 'Alpine Lake & Pine Reflection',
    imageUrl: '/images/showcase/alpine-lake-reflection.jpg',
    fallbackUrl: '/images/canvas-art/emerald-mist-valleys-canvas.jpg',
    position: [-0.08, 1.96, -15.0],
    rotationY: -Math.PI / 2,
    sizeMeters: [2.5, 1.36],
    frameTone: 'charcoal',
  },
  {
    key: 'modern-art',
    label: 'Modern Art',
    subtitle: 'Architectural geometry in terracotta ochre, charcoal & brushed brass',
    href: '/shop?category=modern-art',
    title: 'Bauhaus Terracotta & Gold Orbit',
    imageUrl: '/images/showcase/bauhaus-terracotta-circles.jpg',
    fallbackUrl: '/images/canvas-art/bauhaus-gallery-canvas.jpg',
    position: [-7.9, 1.96, -19.5],
    rotationY: Math.PI / 2,
    sizeMeters: [2.5, 1.36],
    frameTone: 'charcoal',
  },
  {
    key: 'minimalist-collection',
    label: 'Minimalist Collection',
    subtitle: 'Sculptural cream blossoms & gold-leaf reliefs on quiet plaster walls',
    href: '/shop?category=canvas-art',
    title: 'White Blossoms Gold Relief',
    imageUrl: '/images/showcase/white-blossoms-gold.jpg',
    fallbackUrl: '/images/canvas-earth-horizon.jpg',
    position: [-0.08, 1.96, -24.0],
    rotationY: -Math.PI / 2,
    sizeMeters: [2.5, 1.36],
    frameTone: 'charcoal',
  },
  {
    key: 'luxury-canvas-collection',
    label: 'Luxury Canvas Collection',
    subtitle: 'Statement gallery collector centerpieces crafted for grand interiors',
    href: '/collections',
    title: 'Golden Serenity Stone Relief',
    imageUrl: '/images/showcase/golden-buddha-relief.jpg',
    fallbackUrl: '/images/showcase/portrait-gold-onyx-wave.jpg',
    position: [-7.9, 1.96, -28.5],
    rotationY: Math.PI / 2,
    sizeMeters: [2.5, 1.36],
    frameTone: 'charcoal',
  },
];
