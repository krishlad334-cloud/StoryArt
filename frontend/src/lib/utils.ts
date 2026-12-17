import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatINR(amount: number): string {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(Number.isFinite(amount) ? amount : 0);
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

export function resolveImageUrl(url?: string | null): string {
  if (!url) return '/images/canvas-art/abstract-earth.svg';

  const backendOrigin = (
    process.env.NEXT_PUBLIC_BACKEND_ORIGIN ||
    (process.env.NODE_ENV === 'production'
      ? 'https://storyart-backend.onrender.com'
      : 'http://localhost:5000')
  ).replace(/\/+$/, '');

  if (url.startsWith('/images/')) {
    return url;
  }

  if (/^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?\/uploads\//i.test(url)) {
    const uploadPath = url.replace(/^https?:\/\/[^/]+/i, '');
    return `${backendOrigin}${uploadPath}`;
  }

  if (url.startsWith('http://') || url.startsWith('https://')) {
    return url;
  }

  if (url.startsWith('/uploads/')) {
    return `${backendOrigin}${url}`;
  }
  return url;
}

const CANVAS_ARTWORK_IMAGES: Record<string, string> = {
  'terracotta-horizon-impasto-canvas': '/images/canvas-art/terracotta-horizon.svg',
  'raw-linen-sienna-earth-canvas': '/images/canvas-art/abstract-earth.svg',
};

const CANVAS_CATEGORY_IMAGES: Record<string, string> = {
  'abstract-art': '/images/canvas-art/terracotta-horizon.svg',
  'canvas-art': '/images/canvas-art/abstract-earth.svg',
  'limited-edition': '/images/canvas-art/botanical.svg',
  'modern-art': '/images/canvas-art/abstract-earth.svg',
  'nature-art': '/images/canvas-art/meadow.svg',
  'premium-collection': '/images/canvas-art/terracotta-horizon.svg',
  'vintage-art': '/images/canvas-art/meadow.svg',
  'wall-art': '/images/canvas-art/hero-room.svg',
};

const CANVAS_CATEGORY_LABELS: Record<string, string> = {
  'abstract-art': 'Abstract Canvas',
  'canvas-art': 'Canvas Art',
  'wall-art': 'Canvas Wall Art',
};

const CANVAS_CATEGORY_DESCRIPTIONS: Record<string, string> = {
  'abstract-art': 'Expressive shapes, layered textures, and warm colour on canvas.',
  'canvas-art': 'Unframed, gallery-wrapped artwork made for the spaces you love.',
  'wall-art': 'Discover unframed canvas artwork for everyday rooms.',
};

export function getCanvasArtworkImageUrl(slug: string, url?: string | null): string {
  return CANVAS_ARTWORK_IMAGES[slug] || resolveImageUrl(url);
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
