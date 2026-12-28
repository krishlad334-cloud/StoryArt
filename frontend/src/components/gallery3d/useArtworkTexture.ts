'use client';

import { useEffect, useState } from 'react';
import * as THREE from 'three';

const MAX_GPU_TEXTURE_CACHE = 4;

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

function loadTextureSafe(url: string): Promise<THREE.Texture | null> {
  if (typeof window === 'undefined' || !url) return Promise.resolve(null);
  const existing = getCachedTexture(url);
  if (existing) return Promise.resolve(existing);

  const pending = inflightLoads.get(url);
  if (pending) return pending;

  const promise = new Promise<THREE.Texture | null>((resolve) => {
    const loader = new THREE.TextureLoader();
    loader.setCrossOrigin('anonymous');
    loader.load(
      url,
      (tex) => {
        tex.colorSpace = THREE.SRGBColorSpace;
        tex.anisotropy = 8;
        tex.minFilter = THREE.LinearMipmapLinearFilter;
        tex.magFilter = THREE.LinearFilter;
        tex.generateMipmaps = true;
        tex.needsUpdate = true;
        touchCacheEntry(url, tex);
        inflightLoads.delete(url);
        resolve(tex);
      },
      undefined,
      () => {
        inflightLoads.delete(url);
        resolve(null);
      }
    );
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
 * resolution (never prematurely replaced by a preloaded fallback), and bounded LRU cleanup.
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

    // Only short-circuit synchronously when the PRIMARY artwork URL is already cached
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
