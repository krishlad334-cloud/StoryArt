'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import dynamic from 'next/dynamic';
import { apiFetch } from '@/lib/api';
import { ProductInfoPanel } from '@/components/gallery3d/ProductInfoPanel';
import {
  resolveGalleryCollections,
  resolveLivingRoomShowcaseProducts,
} from '@/components/gallery3d/showcaseCatalog';
import type { GalleryCurationConfig } from '@/components/gallery3d/types';
import type { Auction, Category, HomepageSection, Product } from '@/types';

export interface HomepagePayload {
  sections: HomepageSection[];
  categories: Category[];
  featured: Product[];
  bestsellers: Product[];
  newArrivals: Product[];
  limitedEdition?: Product[];
  canvasCollection?: Product[];
  curatedGalleryProducts?: Product[];
  galleryCuration?: GalleryCurationConfig | null;
  rollerBlinds?: Product[];
  liveAuctions: Auction[];
  publicSettings?: {
    brandName?: string;
    brandTagline?: string;
  };
}

const LivingRoomShowcase = dynamic(
  () => import('@/components/gallery3d/LivingRoomShowcase').then((mod) => mod.LivingRoomShowcase),
  {
    ssr: false,
    loading: () => null,
  }
);

const RETRY_DELAYS_MS = [1800, 3200, 5000];

export function HomepageClient({ initialData }: { initialData: HomepagePayload }) {
  const [data, setData] = useState<HomepagePayload>(initialData);

  const initialProducts = useMemo(
    () => resolveLivingRoomShowcaseProducts(initialData),
    [initialData]
  );
  const [loading, setLoading] = useState(initialProducts.length === 0);
  const [error, setError] = useState<string | null>(null);
  const [fetchNonce, setFetchNonce] = useState(0);
  const [stageMounted, setStageMounted] = useState(false);

  const handleStageMounted = useCallback(() => {
    setStageMounted(true);
  }, []);

  const retryFetch = useCallback(() => {
    setError(null);
    setLoading(true);
    setFetchNonce((n) => n + 1);
  }, []);

  useEffect(() => {
    const backgroundOnly = initialProducts.length > 0 && fetchNonce === 0;
    if (backgroundOnly) {
      setLoading(false);
    }

    let active = true;
    let retryTimer: ReturnType<typeof setTimeout> | null = null;

    const loadCatalog = async (attempt = 0) => {
      try {
        if (active && attempt === 0 && !backgroundOnly) {
          setLoading(true);
          setError(null);
        }
        const res = await apiFetch<HomepagePayload>('/homepage', { cache: 'no-store' });
        if (!active) return;
        if (res.data) {
          let nextPayload = res.data;
          // If connected to an older backend before /homepage included galleryCuration, read from /settings cleanly
          if (nextPayload.galleryCuration === undefined) {
            try {
              const settingsRes = await apiFetch<{
                settings?: Array<{ key: string; value: unknown }>;
              }>('/settings', { cache: 'no-store' });
              const rawCuration = (settingsRes.data?.settings || []).find(
                (item) => item.key === 'luxury_gallery_curation'
              )?.value as GalleryCurationConfig | undefined;
              if (rawCuration && typeof rawCuration === 'object' && active) {
                nextPayload = {
                  ...nextPayload,
                  galleryCuration: {
                    livingRoomProductId: rawCuration.livingRoomProductId || null,
                    bays: Array.isArray(rawCuration.bays) ? rawCuration.bays : [],
                  },
                };
              }
            } catch {
              // Optional settings fallback ignored safely
            }
          }
          if (!active) return;
          setData(nextPayload);
          setError(null);
          setLoading(false);
        } else if (!backgroundOnly) {
          setLoading(false);
        }
      } catch (err) {
        if (!active || backgroundOnly) return;
        if (attempt < RETRY_DELAYS_MS.length) {
          retryTimer = setTimeout(() => void loadCatalog(attempt + 1), RETRY_DELAYS_MS[attempt]);
        } else {
          setError(
            err instanceof Error
              ? err.message
              : 'Could not reach the Story Art catalog server.'
          );
          setLoading(false);
        }
      }
    };

    void loadCatalog();
    return () => {
      active = false;
      if (retryTimer) clearTimeout(retryTimer);
    };
  }, [initialProducts.length, fetchNonce]);

  const showcaseProducts = useMemo(
    () => resolveLivingRoomShowcaseProducts(data),
    [data]
  );

  const galleryCollections = useMemo(() => resolveGalleryCollections(data), [data]);

  return (
    <div className="relative w-full">
      {!stageMounted && (
        <section
          aria-label="Story Art Studio Living Room Preview"
          className="pointer-events-none relative h-[100dvh] w-full overflow-hidden bg-gradient-to-b from-[#ECE4D6] via-[#F2ECE1] to-[#E5DBCA]"
        >
          <h1 className="sr-only">
            Story Art Studio — Interactive 3D Living Room &amp; Luxury Canvas Art Gallery
          </h1>
          <ProductInfoPanel
            product={showcaseProducts[0] || null}
            loading={loading}
            error={error}
            onRetry={retryFetch}
            activeIndex={0}
            totalCount={showcaseProducts.length}
            visible
          />
        </section>
      )}
      <div className={!stageMounted ? 'pointer-events-none absolute inset-0 opacity-0' : undefined}>
        <LivingRoomShowcase
          products={showcaseProducts}
          collections={galleryCollections}
          brandName={data.publicSettings?.brandName}
          sections={data.sections}
          loading={loading}
          error={error}
          onRetry={retryFetch}
          onMounted={handleStageMounted}
        />
      </div>
    </div>
  );
}
