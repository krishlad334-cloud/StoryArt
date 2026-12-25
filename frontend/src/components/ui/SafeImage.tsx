'use client';

import React, { useEffect, useRef, useState } from 'react';
import { getFallbackCanvasImage, resolveImageUrl } from '@/lib/utils';

export interface SafeImageProps extends Omit<React.ImgHTMLAttributes<HTMLImageElement>, 'src'> {
  src?: string | null;
  fallbackSrc?: string;
  fallbackSeed?: string;
}

/**
 * Resilient gallery image element that normalizes backend/static URLs, catches both
 * live load errors and pre-hydration cached 404 failures, and swaps cleanly to a curated
 * canvas artwork fallback so no broken-image icon ever appears in storefront or admin views.
 */
export function SafeImage({
  src,
  alt = 'STORY ART Canvas Artwork',
  fallbackSrc,
  fallbackSeed,
  onError,
  ...rest
}: SafeImageProps) {
  const imgRef = useRef<HTMLImageElement | null>(null);
  const primaryUrl = resolveImageUrl(src, fallbackSeed || (typeof alt === 'string' ? alt : undefined));
  const resolvedFallback =
    fallbackSrc || getFallbackCanvasImage(fallbackSeed || (typeof alt === 'string' ? alt : undefined));

  const [useFallback, setUseFallback] = useState(false);

  useEffect(() => {
    setUseFallback(false);
  }, [primaryUrl]);

  useEffect(() => {
    const el = imgRef.current;
    if (!el || useFallback) return;
    if (el.complete && el.naturalWidth === 0) {
      setUseFallback(true);
    }
  }, [primaryUrl, useFallback]);

  const activeSrc = useFallback ? resolvedFallback : primaryUrl;

  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      ref={imgRef}
      src={activeSrc}
      alt={alt}
      onError={(e) => {
        if (!useFallback && activeSrc !== resolvedFallback) {
          setUseFallback(true);
        }
        onError?.(e);
      }}
      {...rest}
    />
  );
}
