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
  if (!url) return '/images/impasto-terracotta-oak.jpg';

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
