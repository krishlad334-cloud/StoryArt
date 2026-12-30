'use client';

import { useEffect, useState } from 'react';
import * as THREE from 'three';
import { getSingleArtworkCropRect, type NormalizedCropRect } from './artworkCrops';

const MAX_GPU_TEXTURE_CACHE = 20;

const loadedArtworkCache = new Map<string, THREE.Texture>();
const inflightLoads = new Map<string, Promise<THREE.Texture | null>>();
const pinnedTextureUrls = new Map<string, number>();

function buildCacheKey(url: string, cropOverride?: NormalizedCropRect | null): string {
  if (!cropOverride) return url;
  return `${url}|crop:${cropOverride.map((v) => v.toFixed(4)).join(',')}`;
}

function touchCacheEntry(cacheKey: string, tex: THREE.Texture): void {
  if (loadedArtworkCache.has(cacheKey)) {
    loadedArtworkCache.delete(cacheKey);
  }
  loadedArtworkCache.set(cacheKey, tex);
  evictUnusedTextures();
}

function evictUnusedTextures(): void {
  if (loadedArtworkCache.size <= MAX_GPU_TEXTURE_CACHE) return;
  for (const [key, tex] of loadedArtworkCache.entries()) {
    if (loadedArtworkCache.size <= MAX_GPU_TEXTURE_CACHE) break;
    if ((pinnedTextureUrls.get(key) || 0) > 0) continue;
    loadedArtworkCache.delete(key);
    tex.dispose();
  }
}

function getCachedTexture(
  url?: string | null,
  cropOverride?: NormalizedCropRect | null
): THREE.Texture | null {
  if (!url) return null;
  const key = buildCacheKey(url, cropOverride);
  const cached = loadedArtworkCache.get(key);
  if (cached) {
    touchCacheEntry(key, cached);
    return cached;
  }
  return null;
}

/**
 * Extracts either a normalized crop sub-rectangle or downscales oversized full textures
 * onto an offscreen canvas so 4K catalog photos never saturate mobile WebGL VRAM.
 */
function buildCanvasTextureFromSource(
  sourceTex: THREE.Texture,
  cropRect: NormalizedCropRect | null
): THREE.Texture {
  const img = sourceTex.image as HTMLImageElement | HTMLCanvasElement | undefined;
  const w = img && 'naturalWidth' in img ? img.naturalWidth || img.width : img?.width || 0;
  const h = img && 'naturalHeight' in img ? img.naturalHeight || img.height : img?.height || 0;

  if (!img || w <= 0 || h <= 0) {
    return sourceTex;
  }

  const [x0, y0, x1, y1] = cropRect || [0, 0, 1, 1];
  const sx = Math.max(0, Math.round(x0 * w));
  const sy = Math.max(0, Math.round(y0 * h));
  const sw = Math.max(8, Math.round((x1 - x0) * w));
  const sh = Math.max(8, Math.round((y1 - y0) * h));

  const isMobile = typeof window !== 'undefined' && window.innerWidth < 768;
  const maxDim = cropRect ? (isMobile ? 640 : 1280) : isMobile ? 1024 : 1536;
  const needsCrop = Boolean(cropRect);
  const needsDownscale = Math.max(sw, sh) > maxDim;
  if (!needsCrop && !needsDownscale) {
    return sourceTex;
  }

  const scale = Math.min(1, maxDim / Math.max(sw, sh));
  const outW = Math.max(8, Math.round(sw * scale));
  const outH = Math.max(8, Math.round(sh * scale));

  const canvas = document.createElement('canvas');
  canvas.width = outW;
  canvas.height = outH;
  const ctx = canvas.getContext('2d');
  if (!ctx) return sourceTex;

  ctx.drawImage(img, sx, sy, sw, sh, 0, 0, outW, outH);

  const optimized = new THREE.CanvasTexture(canvas);
  optimized.colorSpace = THREE.SRGBColorSpace;
  optimized.anisotropy = isMobile ? 1 : 4;
  optimized.minFilter = THREE.LinearMipmapLinearFilter;
  optimized.magFilter = THREE.LinearFilter;
  optimized.generateMipmaps = true;
  optimized.needsUpdate = true;

  sourceTex.dispose();
  return optimized;
}

function loadImageTextureViaFetchCors(url: string): Promise<THREE.Texture | null> {
  return fetch(url, { mode: 'cors', cache: 'default' })
    .then((res) => (res.ok ? res.blob() : Promise.reject(new Error('HTTP error'))))
    .then(
      (blob) =>
        new Promise<THREE.Texture | null>((resolve) => {
          const objUrl = URL.createObjectURL(blob);
          const loader = new THREE.TextureLoader();
          loader.load(
            objUrl,
            (tex) => {
              URL.revokeObjectURL(objUrl);
              resolve(tex);
            },
            undefined,
            () => {
              URL.revokeObjectURL(objUrl);
              resolve(null);
            }
          );
        })
    )
    .catch(() => null);
}

function loadTextureSafe(
  url: string,
  cropOverride?: NormalizedCropRect | null
): Promise<THREE.Texture | null> {
  if (typeof window === 'undefined' || !url) return Promise.resolve(null);
  const cacheKey = buildCacheKey(url, cropOverride);
  const existing = getCachedTexture(url, cropOverride);
  if (existing) return Promise.resolve(existing);

  const pending = inflightLoads.get(cacheKey);
  if (pending) return pending;

  const cropRect = cropOverride || getSingleArtworkCropRect(url);
  const isCrossOrigin =
    /^https?:\/\//i.test(url) && !url.startsWith(`${window.location.origin}/`);

  const finalize = (rawTex: THREE.Texture | null): THREE.Texture | null => {
    if (!rawTex) return null;
    let finalTex: THREE.Texture = rawTex;
    try {
      finalTex = buildCanvasTextureFromSource(rawTex, cropRect);
    } catch {
      finalTex = rawTex;
    }
    finalTex.colorSpace = THREE.SRGBColorSpace;
    finalTex.anisotropy =
      typeof window !== 'undefined' && window.innerWidth < 768 ? 1 : 4;
    finalTex.minFilter = THREE.LinearMipmapLinearFilter;
    finalTex.magFilter = THREE.LinearFilter;
    finalTex.generateMipmaps = true;
    finalTex.needsUpdate = true;
    touchCacheEntry(cacheKey, finalTex);
    return finalTex;
  };

  const promise = (
    isCrossOrigin
      ? loadImageTextureViaFetchCors(url).then(finalize)
      : new Promise<THREE.Texture | null>((resolve) => {
          const loader = new THREE.TextureLoader();
          loader.load(
            url,
            (rawTex) => resolve(finalize(rawTex)),
            undefined,
            () => resolve(null)
          );
        })
  ).finally(() => {
    inflightLoads.delete(cacheKey);
  });

  inflightLoads.set(cacheKey, promise);
  return promise;
}

/**
 * Warms the bounded GPU texture cache for upcoming/previous scroll artworks
 * without loading every product image into GPU memory simultaneously.
 */
export function preloadArtworkTexture(
  primaryUrl?: string | null,
  fallbackUrl?: string | null,
  cropOverride?: NormalizedCropRect | null
): void {
  if (typeof window === 'undefined') return;
  const targetUrl = primaryUrl || fallbackUrl;
  if (!targetUrl) return;
  const cacheKey = buildCacheKey(targetUrl, cropOverride);
  if (loadedArtworkCache.has(cacheKey) || inflightLoads.has(cacheKey)) {
    const cached = loadedArtworkCache.get(cacheKey);
    if (cached) touchCacheEntry(cacheKey, cached);
    return;
  }

  void loadTextureSafe(targetUrl, cropOverride).then((tex) => {
    if (!tex && fallbackUrl && fallbackUrl !== targetUrl) {
      void loadTextureSafe(fallbackUrl, cropOverride);
    }
  });
}

function pinUrl(url: string | null): void {
  if (!url) return;
  pinnedTextureUrls.set(url, (pinnedTextureUrls.get(url) || 0) + 1);
}

function unpinUrl(url: string | null): void {
  if (!url) return;
  const count = (pinnedTextureUrls.get(url) || 0) - 1;
  if (count <= 0) {
    pinnedTextureUrls.delete(url);
    evictUnusedTextures();
  } else {
    pinnedTextureUrls.set(url, count);
  }
}

/**
 * Loads product artwork onto a 3D canvas face with CORS support, exact primary-first
 * mockup-free canvas extraction, optional admin custom crop rect, and bounded LRU cleanup.
 */
export function useArtworkTexture(
  primaryUrl: string,
  fallbackUrl: string,
  cropOverride?: NormalizedCropRect | null
): THREE.Texture | null {
  const cropKey = cropOverride ? cropOverride.map((v) => v.toFixed(4)).join(',') : '';
  const urlKey = `${primaryUrl}|${fallbackUrl}|${cropKey}`;
  const [loadedState, setLoadedState] = useState<{
    urlKey: string;
    texture: THREE.Texture | null;
  }>(() => ({
    urlKey,
    texture:
      getCachedTexture(primaryUrl, cropOverride) ||
      (!primaryUrl ? getCachedTexture(fallbackUrl, cropOverride) : null),
  }));

  useEffect(() => {
    let active = true;
    let mountedKey: string | null = null;

    const primaryCached = getCachedTexture(primaryUrl, cropOverride);
    if (primaryCached) {
      mountedKey = buildCacheKey(primaryUrl, cropOverride);
      pinUrl(mountedKey);
      setLoadedState({ urlKey, texture: primaryCached });
      return () => {
        active = false;
        unpinUrl(mountedKey);
      };
    }

    const resolveTex = async () => {
      if (primaryUrl) {
        const primary = await loadTextureSafe(primaryUrl, cropOverride);
        if (!active) return;
        if (primary) {
          mountedKey = buildCacheKey(primaryUrl, cropOverride);
          pinUrl(mountedKey);
          setLoadedState({ urlKey, texture: primary });
          return;
        }
      }
      if (fallbackUrl && fallbackUrl !== primaryUrl) {
        const fb = await loadTextureSafe(fallbackUrl, cropOverride);
        if (!active) return;
        if (fb) {
          mountedKey = buildCacheKey(fallbackUrl, cropOverride);
          pinUrl(mountedKey);
          setLoadedState({ urlKey, texture: fb });
          return;
        }
      }
      if (active) {
        setLoadedState({ urlKey, texture: null });
      }
    };

    void resolveTex();
    return () => {
      active = false;
      unpinUrl(mountedKey);
    };
  }, [urlKey, primaryUrl, fallbackUrl, cropOverride]);

  if (loadedState.urlKey === urlKey) {
    return loadedState.texture;
  }
  return (
    getCachedTexture(primaryUrl, cropOverride) ||
    (!primaryUrl ? getCachedTexture(fallbackUrl, cropOverride) : null)
  );
}
