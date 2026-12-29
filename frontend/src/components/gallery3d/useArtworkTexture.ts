'use client';

import { useEffect, useState } from 'react';
import * as THREE from 'three';
import { getSingleArtworkCropRect, type NormalizedCropRect } from './artworkCrops';

const MAX_GPU_TEXTURE_CACHE = 20;

const loadedArtworkCache = new Map<string, THREE.Texture>();
const inflightLoads = new Map<string, Promise<THREE.Texture | null>>();
const pinnedTextureUrls = new Map<string, number>();

function touchCacheEntry(url: string, tex: THREE.Texture): void {
  if (loadedArtworkCache.has(url)) {
    loadedArtworkCache.delete(url);
  }
  loadedArtworkCache.set(url, tex);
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

function getCachedTexture(url?: string | null): THREE.Texture | null {
  if (!url) return null;
  const cached = loadedArtworkCache.get(url);
  if (cached) {
    touchCacheEntry(url, cached);
    return cached;
  }
  return null;
}

/**
 * Extracts only the inner canvas painting rectangle onto an offscreen HTMLCanvasElement
 * when the catalog photo depicts a canvas hung on a mockup wall/sofa background.
 */
function buildCroppedCanvasTexture(
  sourceTex: THREE.Texture,
  cropRect: NormalizedCropRect
): THREE.Texture {
  const img = sourceTex.image as HTMLImageElement | HTMLCanvasElement | undefined;
  const w = img && 'naturalWidth' in img ? img.naturalWidth || img.width : img?.width || 0;
  const h = img && 'naturalHeight' in img ? img.naturalHeight || img.height : img?.height || 0;

  if (!img || w <= 0 || h <= 0) {
    return sourceTex;
  }

  const [x0, y0, x1, y1] = cropRect;
  const sx = Math.max(0, Math.round(x0 * w));
  const sy = Math.max(0, Math.round(y0 * h));
  const sw = Math.max(8, Math.round((x1 - x0) * w));
  const sh = Math.max(8, Math.round((y1 - y0) * h));

  const maxDim =
    typeof window !== 'undefined' && window.innerWidth < 768 ? 640 : 1280;
  const scale = Math.min(1, maxDim / Math.max(sw, sh));
  const outW = Math.max(8, Math.round(sw * scale));
  const outH = Math.max(8, Math.round(sh * scale));

  const canvas = document.createElement('canvas');
  canvas.width = outW;
  canvas.height = outH;
  const ctx = canvas.getContext('2d');
  if (!ctx) return sourceTex;

  ctx.drawImage(img, sx, sy, sw, sh, 0, 0, outW, outH);

  const cropped = new THREE.CanvasTexture(canvas);
  cropped.colorSpace = THREE.SRGBColorSpace;
  cropped.anisotropy = typeof window !== 'undefined' && window.innerWidth < 768 ? 2 : 8;
  cropped.minFilter = THREE.LinearMipmapLinearFilter;
  cropped.magFilter = THREE.LinearFilter;
  cropped.generateMipmaps = true;
  cropped.needsUpdate = true;

  sourceTex.dispose();
  return cropped;
}

function loadImageTextureViaFetchCors(url: string): Promise<THREE.Texture | null> {
  return fetch(url, { mode: 'cors', cache: 'no-store' })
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

function loadTextureSafe(url: string): Promise<THREE.Texture | null> {
  if (typeof window === 'undefined' || !url) return Promise.resolve(null);
  const existing = getCachedTexture(url);
  if (existing) return Promise.resolve(existing);

  const pending = inflightLoads.get(url);
  if (pending) return pending;

  const cropRect = getSingleArtworkCropRect(url);
  const isCrossOrigin =
    /^https?:\/\//i.test(url) && !url.startsWith(`${window.location.origin}/`);

  const finalize = (rawTex: THREE.Texture | null): THREE.Texture | null => {
    if (!rawTex) return null;
    let finalTex: THREE.Texture = rawTex;
    if (cropRect) {
      try {
        finalTex = buildCroppedCanvasTexture(rawTex, cropRect);
      } catch {
        finalTex = rawTex;
      }
    }
    finalTex.colorSpace = THREE.SRGBColorSpace;
    finalTex.anisotropy =
      typeof window !== 'undefined' && window.innerWidth < 768 ? 2 : 8;
    finalTex.minFilter = THREE.LinearMipmapLinearFilter;
    finalTex.magFilter = THREE.LinearFilter;
    finalTex.generateMipmaps = true;
    finalTex.needsUpdate = true;
    touchCacheEntry(url, finalTex);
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
    inflightLoads.delete(url);
  });

  inflightLoads.set(url, promise);
  return promise;
}

/**
 * Warms the bounded GPU texture cache for upcoming/previous scroll artworks
 * without loading every product image into GPU memory simultaneously.
 */
export function preloadArtworkTexture(
  primaryUrl?: string | null,
  fallbackUrl?: string | null
): void {
  if (typeof window === 'undefined') return;
  const targetUrl = primaryUrl || fallbackUrl;
  if (!targetUrl) return;
  if (loadedArtworkCache.has(targetUrl) || inflightLoads.has(targetUrl)) {
    const cached = loadedArtworkCache.get(targetUrl);
    if (cached) touchCacheEntry(targetUrl, cached);
    return;
  }

  void loadTextureSafe(targetUrl).then((tex) => {
    if (!tex && fallbackUrl && fallbackUrl !== targetUrl) {
      void loadTextureSafe(fallbackUrl);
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
 * mockup-free canvas extraction, and bounded LRU cleanup.
 */
export function useArtworkTexture(primaryUrl: string, fallbackUrl: string): THREE.Texture | null {
  const urlKey = `${primaryUrl}|${fallbackUrl}`;
  const [loadedState, setLoadedState] = useState<{
    urlKey: string;
    texture: THREE.Texture | null;
  }>(() => ({
    urlKey,
    texture: getCachedTexture(primaryUrl) || (!primaryUrl ? getCachedTexture(fallbackUrl) : null),
  }));

  useEffect(() => {
    let active = true;
    let mountedUrl: string | null = null;

    const primaryCached = getCachedTexture(primaryUrl);
    if (primaryCached) {
      mountedUrl = primaryUrl;
      pinUrl(primaryUrl);
      setLoadedState({ urlKey, texture: primaryCached });
      return () => {
        active = false;
        unpinUrl(mountedUrl);
      };
    }

    const resolveTex = async () => {
      if (primaryUrl) {
        const primary = await loadTextureSafe(primaryUrl);
        if (!active) return;
        if (primary) {
          mountedUrl = primaryUrl;
          pinUrl(primaryUrl);
          setLoadedState({ urlKey, texture: primary });
          return;
        }
      }
      if (fallbackUrl && fallbackUrl !== primaryUrl) {
        const fb = await loadTextureSafe(fallbackUrl);
        if (!active) return;
        if (fb) {
          mountedUrl = fallbackUrl;
          pinUrl(fallbackUrl);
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
      unpinUrl(mountedUrl);
    };
  }, [urlKey, primaryUrl, fallbackUrl]);

  if (loadedState.urlKey === urlKey) {
    return loadedState.texture;
  }
  return getCachedTexture(primaryUrl) || (!primaryUrl ? getCachedTexture(fallbackUrl) : null);
}
