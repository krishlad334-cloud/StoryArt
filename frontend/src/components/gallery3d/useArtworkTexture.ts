'use client';

import { useEffect, useState } from 'react';
import * as THREE from 'three';

const loadedArtworkCache = new Map<string, THREE.Texture>();
const inflightLoads = new Map<string, Promise<THREE.Texture | null>>();

function loadTextureSafe(url: string): Promise<THREE.Texture | null> {
  if (typeof window === 'undefined' || !url) return Promise.resolve(null);
  const existing = loadedArtworkCache.get(url);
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
        loadedArtworkCache.set(url, tex);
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

/** Loads product artwork onto a 3D canvas face with CORS support and graceful missing-image handling. */
export function useArtworkTexture(primaryUrl: string, fallbackUrl: string): THREE.Texture | null {
  const [texture, setTexture] = useState<THREE.Texture | null>(() => {
    return (
      (primaryUrl ? loadedArtworkCache.get(primaryUrl) : undefined) ||
      (fallbackUrl ? loadedArtworkCache.get(fallbackUrl) : undefined) ||
      null
    );
  });

  useEffect(() => {
    let active = true;

    const resolveTex = async () => {
      if (primaryUrl) {
        const primary = await loadTextureSafe(primaryUrl);
        if (active && primary) {
          setTexture(primary);
          return;
        }
      }
      if (fallbackUrl && fallbackUrl !== primaryUrl) {
        const fb = await loadTextureSafe(fallbackUrl);
        if (active && fb) {
          setTexture(fb);
          return;
        }
      }
      if (active) {
        setTexture(null);
      }
    };

    void resolveTex();
    return () => {
      active = false;
    };
  }, [primaryUrl, fallbackUrl]);

  return texture;
}
