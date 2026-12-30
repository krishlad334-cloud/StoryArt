import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

const dateFormatter = new Intl.DateTimeFormat('en-IN', {
  day: '2-digit',
  month: 'short',
  year: 'numeric',
  timeZone: 'Asia/Kolkata',
});

const timeFormatter = new Intl.DateTimeFormat('en-IN', {
  hour: 'numeric',
  minute: '2-digit',
  hour12: true,
  timeZone: 'Asia/Kolkata',
});

const numberFormatter = new Intl.NumberFormat('en-IN', {
  maximumFractionDigits: 2,
});

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

const LOCAL_BACKEND_HOSTS = new Set(['localhost', '127.0.0.1']);

export function resolveLocalhostUrl(url: string, pageHostname?: string): string {
  if (!pageHostname || LOCAL_BACKEND_HOSTS.has(pageHostname.toLowerCase())) return url;

  try {
    const parsedUrl = new URL(url);
    if (!LOCAL_BACKEND_HOSTS.has(parsedUrl.hostname.toLowerCase())) return url;
    parsedUrl.hostname = pageHostname;
    return parsedUrl.toString().replace(/\/$/, '');
  } catch {
    return url;
  }
}

export function resolveBackendUrl(url: string): string {
  if (typeof window === 'undefined') return url;

  try {
    const parsedUrl = new URL(url);
    const isLocalTarget = LOCAL_BACKEND_HOSTS.has(parsedUrl.hostname.toLowerCase());
    if (!isLocalTarget) return url;

    if (window.location.protocol === 'https:' && !LOCAL_BACKEND_HOSTS.has(window.location.hostname.toLowerCase())) {
      const renderOrigin = new URL(
        process.env.NEXT_PUBLIC_PRODUCTION_BACKEND_ORIGIN || 'https://storyart-backend.onrender.com'
      );
      parsedUrl.protocol = renderOrigin.protocol;
      parsedUrl.hostname = renderOrigin.hostname;
      parsedUrl.port = renderOrigin.port;
      return parsedUrl.toString().replace(/\/$/, '');
    }

    return resolveLocalhostUrl(url, window.location.hostname);
  } catch {
    return url;
  }
}

export function getBackendOrigin(): string {
  const apiDerivedOrigin = (() => {
    const rawApi = process.env.NEXT_PUBLIC_API_URL?.trim();
    if (!rawApi) return '';
    try {
      return new URL(rawApi).origin;
    } catch {
      return '';
    }
  })();

  const origin =
    process.env.NEXT_PUBLIC_BACKEND_ORIGIN ||
    apiDerivedOrigin ||
    (process.env.NODE_ENV === 'production'
      ? 'https://storyart-backend.onrender.com'
      : 'http://localhost:5000');
  return resolveBackendUrl(origin).replace(/\/+$/, '');
}

export function formatDate(value: string | number | Date): string {
  return dateFormatter.format(new Date(value));
}

export function formatDateTime(value: string | number | Date): string {
  const date = new Date(value);
  const time = timeFormatter.format(date).replace(/am|pm/i, (period) => period.toUpperCase());
  return `${dateFormatter.format(date)}, ${time}`;
}

export function formatNumber(value: number): string {
  return numberFormatter.format(Number.isFinite(value) ? value : 0);
}

export function formatINR(amount: number): string {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(Number.isFinite(amount) ? amount : 0);
}

/** Resolves effective selling price while guarding against invalid discountPrice >= basePrice. */
export function resolveProductPrice(
  basePrice?: number | null,
  discountPrice?: number | null
): { sellingPrice: number; originalPrice: number | null; hasDiscount: boolean } {
  const safeBase =
    typeof basePrice === 'number' && Number.isFinite(basePrice) && basePrice > 0 ? basePrice : 0;
  const validDiscount =
    typeof discountPrice === 'number' &&
    Number.isFinite(discountPrice) &&
    discountPrice > 0 &&
    (safeBase === 0 || discountPrice < safeBase);
  const sellingPrice = validDiscount ? (discountPrice as number) : safeBase;
  const hasDiscount = Boolean(validDiscount && safeBase > sellingPrice);
  return {
    sellingPrice,
    originalPrice: hasDiscount ? safeBase : null,
    hasDiscount,
  };
}

export function formatBytes(bytes: number): string {
  if (!bytes || bytes <= 0) return '0 KB';
  const units = ['B', 'KB', 'MB', 'GB'];
  let idx = 0;
  let val = bytes;
  while (val >= 1024 && idx < units.length - 1) {
    val /= 1024;
    idx++;
  }
  return `${val.toFixed(1)} ${units[idx]}`;
}

export const GALLERY_FALLBACK_IMAGES = [
  '/images/canvas-earth-horizon.jpg',
  '/images/impasto-terracotta-oak.jpg',
  '/images/canvas-art/coastal-horizon-canvas.jpg',
  '/images/canvas-art/emerald-mist-valleys-canvas.jpg',
  '/images/canvas-art/travertine-arches-canvas.jpg',
  '/images/canvas-art/ochre-forest-abstract-canvas.jpg',
] as const;

export function getFallbackCanvasImage(seed?: string | null): string {
  const input = (seed || '').trim();
  if (!input) return GALLERY_FALLBACK_IMAGES[0];
  let hash = 0;
  for (let i = 0; i < input.length; i += 1) {
    hash = (hash * 31 + input.charCodeAt(i)) >>> 0;
  }
  return GALLERY_FALLBACK_IMAGES[hash % GALLERY_FALLBACK_IMAGES.length];
}

const LEGACY_SVG_REPLACEMENTS: Record<string, string> = {
  '/images/canvas-art/hero-room.svg': '/images/canvas-art/wall-art-living-room.jpg',
  '/images/canvas-art/terracotta-horizon.svg': '/images/impasto-terracotta-oak.jpg',
  '/images/canvas-art/abstract-earth.svg': '/images/canvas-earth-horizon.jpg',
  '/images/canvas-art/botanical.svg': '/images/canvas-art/eucalyptus-diptych-canvas.jpg',
  '/images/canvas-art/meadow.svg': '/images/canvas-art/wildflower-meadow-canvas.jpg',
};

const KNOWN_UPLOAD_BACKEND_URL_RE =
  /^https?:\/\/(localhost|127\.0\.0\.1|storyart-backend\.onrender\.com|api\.storyart\.studio)(:\d+)?(\/uploads\/.+)$/i;

export function resolveImageUrl(url?: string | null, fallbackSeed?: string): string {
  if (!url || typeof url !== 'string') {
    return getFallbackCanvasImage(fallbackSeed);
  }

  const cleaned = url.trim().replace(/\\/g, '/');
  if (!cleaned || cleaned === 'null' || cleaned === 'undefined') {
    return getFallbackCanvasImage(fallbackSeed);
  }

  if (/^data:image\/(?:png|jpeg|jpg|webp|gif);base64,/i.test(cleaned)) {
    return cleaned;
  }

  if (/^(?:javascript|vbscript|data):/i.test(cleaned)) {
    return getFallbackCanvasImage(fallbackSeed);
  }

  const withLeadingSlash =
    cleaned.startsWith('images/') || cleaned.startsWith('uploads/')
      ? `/${cleaned}`
      : cleaned;

  const normalized = LEGACY_SVG_REPLACEMENTS[withLeadingSlash] || withLeadingSlash;
  const backendOrigin = getBackendOrigin();

  if (normalized.startsWith('/images/')) {
    return normalized;
  }

  const uploadMatch = normalized.match(KNOWN_UPLOAD_BACKEND_URL_RE);
  if (uploadMatch?.[3]) {
    return `${backendOrigin}${uploadMatch[3]}`;
  }

  if (normalized.startsWith('/uploads/')) {
    return `${backendOrigin}${normalized}`;
  }

  if (normalized.startsWith('http://') || normalized.startsWith('https://')) {
    return normalized.replace(/^http:\/\/res\.cloudinary\.com\//i, 'https://res.cloudinary.com/');
  }

  return normalized.startsWith('/') ? normalized : getFallbackCanvasImage(fallbackSeed);
}

export function getAuctionArtworkImage(auction: {
  mainImage: string;
  product?: { images?: Array<{ url: string; isPrimary?: boolean }> } | string | null;
}): string {
  const product =
    typeof auction.product === 'object' && auction.product !== null
      ? auction.product
      : null;
  return (
    product?.images?.find((image) => image.isPrimary)?.url ||
    product?.images?.[0]?.url ||
    auction.mainImage
  );
}

const CANVAS_ARTWORK_IMAGES: Record<string, string> = {
  'terracotta-horizon-impasto-canvas': '/images/impasto-terracotta-oak.jpg',
  'raw-linen-sienna-earth-canvas': '/images/canvas-earth-horizon.jpg',
};

const CANVAS_CATEGORY_IMAGES: Record<string, string> = {
  'abstract-art': '/images/impasto-terracotta-oak.jpg',
  'canvas-art': '/images/canvas-earth-horizon.jpg',
  'limited-edition': '/images/canvas-art/eucalyptus-diptych-canvas.jpg',
  'modern-art': '/images/canvas-art/bauhaus-gallery-canvas.jpg',
  'nature-art': '/images/canvas-art/wildflower-meadow-canvas.jpg',
  'premium-collection': '/images/canvas-art/travertine-arches-canvas.jpg',
  'roller-blinds': '/images/roller-blinds/emerald-leaf-trellis-blind.jpg',
  'vintage-art': '/images/canvas-art/tuscan-triptych-canvas.jpg',
  'wall-art': '/images/canvas-art/wall-art-living-room.jpg',
};

const CANVAS_CATEGORY_LABELS: Record<string, string> = {
  'abstract-art': 'Abstract Canvas',
  'canvas-art': 'Canvas Art',
  'roller-blinds': 'Roller Blinds',
  'wall-art': 'Canvas Wall Art',
};

const CANVAS_CATEGORY_DESCRIPTIONS: Record<string, string> = {
  'abstract-art': 'Expressive shapes, layered textures, and warm colour on canvas.',
  'canvas-art': 'Unframed, gallery-wrapped artwork made for the spaces you love.',
  'roller-blinds': 'Printed blackout and light-filtering window roller blinds with smooth chain-pull hardware.',
  'wall-art': 'Discover unframed canvas artwork for everyday rooms.',
};

export function getCanvasArtworkImageUrl(slug: string, url?: string | null): string {
  return CANVAS_ARTWORK_IMAGES[slug] || resolveImageUrl(url, slug);
}

export function getCanvasCategoryImageUrl(slug: string, url?: string | null): string {
  return CANVAS_CATEGORY_IMAGES[slug] || resolveImageUrl(url);
}

export function getCanvasCategoryLabel(slug: string, label?: string): string {
  return CANVAS_CATEGORY_LABELS[slug] || label || 'Canvas Art';
}

export function getCanvasCategoryDescription(slug: string, description?: string): string {
  return CANVAS_CATEGORY_DESCRIPTIONS[slug] || description || 'Explore unframed canvas artwork in this collection.';
}

export function getCanvasVariantLabel(slug?: string | null, label?: string | null): string {
  const variantLabel = label || 'Gallery-wrapped canvas';
  if (!slug || !CANVAS_ARTWORK_IMAGES[slug]) return variantLabel;
  const size = variantLabel.split('·')[0]?.trim();
  return size ? `${size} · Gallery Wrap` : 'Gallery-wrapped canvas';
}

export function getCanvasProductDescription(slug: string, description: string): string {
  if (
    CANVAS_ARTWORK_IMAGES[slug] &&
    /\b(frames?|framing|framed|walnut|oak|brass|mat)\b/i.test(description)
  ) {
    return 'Unframed, gallery-wrapped canvas artwork made to add warmth and character to your walls.';
  }
  return description;
}

export function isRollerBlindProduct(product?: {
  slug?: string;
  tags?: string[];
  category?: { slug?: string } | string | null;
} | null): boolean {
  if (!product) return false;
  if (typeof product.category === 'object' && product.category?.slug === 'roller-blinds') {
    return true;
  }
  if (Array.isArray(product.tags) && product.tags.includes('roller-blinds')) {
    return true;
  }
  return Boolean(product.slug && /roller-blind/i.test(product.slug));
}

export function getOrCreateGuestSessionId(): string {
  if (typeof window === 'undefined') return '';
  const key = 'story_art_guest_session_id';
  let existing = window.localStorage.getItem(key);
  if (!existing || existing.length < 8) {
    existing = `sa_guest_${Math.random().toString(36).slice(2, 12)}_${Date.now().toString(36)}`;
    window.localStorage.setItem(key, existing);
  }
  return existing;
}

export function formatStatusLabel(status: string): string {
  return status
    .replace(/_/g, ' ')
    .replace(/\b\w/g, (char) => char.toUpperCase());
}

const INR_ONES = [
  '',
  'One',
  'Two',
  'Three',
  'Four',
  'Five',
  'Six',
  'Seven',
  'Eight',
  'Nine',
  'Ten',
  'Eleven',
  'Twelve',
  'Thirteen',
  'Fourteen',
  'Fifteen',
  'Sixteen',
  'Seventeen',
  'Eighteen',
  'Nineteen',
];

const INR_TENS = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];

function twoDigitsToWords(n: number): string {
  if (n < 20) return INR_ONES[n];
  return `${INR_TENS[Math.floor(n / 10)]}${n % 10 ? ` ${INR_ONES[n % 10]}` : ''}`.trim();
}

function threeDigitsToWords(n: number): string {
  const hundreds = Math.floor(n / 100);
  const rem = n % 100;
  const parts: string[] = [];
  if (hundreds > 0) parts.push(`${INR_ONES[hundreds]} Hundred`);
  if (rem > 0) parts.push(twoDigitsToWords(rem));
  return parts.join(' ');
}

export function formatInrAmountInWords(amount: number): string {
  const whole = Math.max(0, Math.round(amount));
  if (whole === 0) return 'Rupees Zero Only';

  const crore = Math.floor(whole / 10_000_000);
  const lakh = Math.floor((whole % 10_000_000) / 100_000);
  const thousand = Math.floor((whole % 100_000) / 1_000);
  const remainder = whole % 1_000;

  const chunks: string[] = [];
  if (crore > 0) chunks.push(`${threeDigitsToWords(crore)} Crore`);
  if (lakh > 0) chunks.push(`${twoDigitsToWords(lakh)} Lakh`);
  if (thousand > 0) chunks.push(`${twoDigitsToWords(thousand)} Thousand`);
  if (remainder > 0) chunks.push(threeDigitsToWords(remainder));

  return `Rupees ${chunks.join(' ')} Only`;
}

export function getPaymentStatusBadgeVariant(
  status?: string
): 'sage' | 'champagne' | 'danger' {
  if (status === 'paid' || status === 'captured') return 'sage';
  if (status === 'failed' || status === 'refunded') return 'danger';
  return 'champagne';
}

export function getFulfillmentStatusTextClass(status?: string): string {
  if (status === 'delivered') return 'font-medium text-terracotta';
  if (status === 'cancelled' || status === 'returned' || status === 'refunded') {
    return 'font-medium text-[#8E3535]';
  }
  return 'font-medium text-brown-muted sm:text-brown';
}
