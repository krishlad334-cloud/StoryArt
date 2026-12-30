'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { ExternalLink, Loader2, RefreshCw, RotateCcw, Upload } from 'lucide-react';
import { resolveGalleryCollections } from '@/components/gallery3d/showcaseCatalog';
import type { GalleryBayOverride, GalleryCurationConfig } from '@/components/gallery3d/types';
import type { HomepagePayload } from '@/components/home/HomepageClient';
import { SafeImage } from '@/components/ui/SafeImage';
import { Badge, Button } from '@/components/ui/primitives';
import { apiFetch } from '@/lib/api';
import { formatINR, resolveImageUrl } from '@/lib/utils';
import { useStoryArtStore } from '@/store/useStore';
import type { Product } from '@/types';

interface CurationApiResponse {
  curation: GalleryCurationConfig;
  catalogProducts: Product[];
}

const TOTAL_BAYS = 15;
const CENTER_BAY_INDEX = 7;

function getWallLabel(idx: number): { label: string; isCenter: boolean } {
  if (idx === CENTER_BAY_INDEX) {
    return { label: `Center Wall · #${idx + 1}`, isCenter: true };
  }
  if (idx < CENTER_BAY_INDEX) {
    return { label: `Left Wall · #${idx + 1}`, isCenter: false };
  }
  return { label: `Right Wall · #${idx + 1}`, isCenter: false };
}

function emptyBayOverride(bayIndex: number): GalleryBayOverride {
  return {
    bayIndex,
    productId: null,
    customImageUrl: null,
    customTitle: null,
    customPrice: null,
    cropRect: null,
  };
}

function extractFallbackCanvasProducts(
  adminProds?: Product[],
  homepage?: HomepagePayload | null
): Product[] {
  const rawPool = [
    ...(homepage?.canvasCollection || []),
    ...(adminProds || []),
    ...(homepage?.featured || []),
    ...(homepage?.bestsellers || []),
    ...(homepage?.newArrivals || []),
    ...(homepage?.limitedEdition || []),
  ];

  const seen = new Set<string>();
  const filtered: Product[] = [];
  for (const prod of rawPool) {
    if (!prod?._id || seen.has(prod._id)) continue;
    seen.add(prod._id);
    if (prod.status && prod.status !== 'published') continue;
    if (prod.productType !== 'physical') continue;
    const catSlug =
      typeof prod.category === 'object' && prod.category && 'slug' in prod.category
        ? String((prod.category as { slug?: string }).slug || '')
        : '';
    if (
      catSlug === 'roller-blinds' ||
      /roller-blind/i.test(prod.slug || '') ||
      (prod.tags || []).includes('roller-blinds')
    ) {
      continue;
    }
    filtered.push(prod);
  }
  return filtered.sort((a, b) => (b.isFeatured ? 1 : 0) - (a.isFeatured ? 1 : 0));
}

async function compressGalleryPhotoIfLarge(file: File): Promise<File> {
  if (typeof document === 'undefined' || file.size <= 2.5 * 1024 * 1024) {
    return file;
  }
  try {
    const imgUrl = URL.createObjectURL(file);
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Image load failed'));
      el.src = imgUrl;
    });
    URL.revokeObjectURL(imgUrl);

    const maxDim = 2048;
    const scale = Math.min(1, maxDim / Math.max(img.naturalWidth || 1, img.naturalHeight || 1));
    const width = Math.max(64, Math.round((img.naturalWidth || 1024) * scale));
    const height = Math.max(64, Math.round((img.naturalHeight || 1024) * scale));

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) return file;
    ctx.drawImage(img, 0, 0, width, height);

    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, 'image/jpeg', 0.9)
    );
    if (!blob || blob.size >= file.size) return file;
    return new File([blob], file.name.replace(/\.[^.]+$/, '.jpg'), { type: 'image/jpeg' });
  } catch {
    return file;
  }
}

export default function AdminGalleryCurationPage() {
  const user = useStoryArtStore((s) => s.user);
  const pushToast = useStoryArtStore((s) => s.pushToast);

  const canWrite =
    user?.role === 'super_admin' || Boolean(user?.permissions?.includes('homepage:write'));

  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [usingSettingsFallback, setUsingSettingsFallback] = useState(false);
  const [busySlot, setBusySlot] = useState<number | null>(null);
  const [resettingAll, setResettingAll] = useState(false);

  const [catalogProducts, setCatalogProducts] = useState<Product[]>([]);
  const [livingRoomProductId, setLivingRoomProductId] = useState<string | null>(null);
  const [bayOverrides, setBayOverrides] = useState<GalleryBayOverride[]>(() =>
    Array.from({ length: TOTAL_BAYS }, (_, i) => emptyBayOverride(i))
  );
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const applyServerState = useCallback((data: CurationApiResponse) => {
    if (!mountedRef.current) return;
    setCatalogProducts(data.catalogProducts || []);
    setLivingRoomProductId(data.curation?.livingRoomProductId || null);

    const byBay = new Map((data.curation?.bays || []).map((b) => [b.bayIndex, b]));
    setBayOverrides(
      Array.from({ length: TOTAL_BAYS }, (_, idx) => ({
        ...emptyBayOverride(idx),
        ...(byBay.get(idx) || {}),
        bayIndex: idx,
      }))
    );
  }, []);

  const loadCuration = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const res = await apiFetch<CurationApiResponse>('/admin/gallery-curation', {
        cache: 'no-store',
      });
      if (!mountedRef.current) return;
      setUsingSettingsFallback(false);
      applyServerState(res.data);
    } catch (primaryErr) {
      // If connected API does not yet expose /admin/gallery-curation (404), fall back cleanly to existing routes
      const [hpRes, settingsRes, adminProdsRes] = await Promise.allSettled([
        apiFetch<HomepagePayload>('/homepage', { cache: 'no-store' }),
        apiFetch<{ settings?: Array<{ key: string; value: unknown }> }>('/admin/settings', {
          cache: 'no-store',
        }),
        apiFetch<Product[]>('/admin/products?limit=200', { cache: 'no-store' }),
      ]);
      if (!mountedRef.current) return;

      const homepageData = hpRes.status === 'fulfilled' ? hpRes.value.data : null;
      const adminProdsData = adminProdsRes.status === 'fulfilled' ? adminProdsRes.value.data : [];
      const fallbackProducts = extractFallbackCanvasProducts(adminProdsData, homepageData);

      if (fallbackProducts.length > 0) {
        const settingList =
          settingsRes.status === 'fulfilled' ? settingsRes.value.data?.settings || [] : [];
        const savedCuration = settingList.find((s) => s.key === 'luxury_gallery_curation')?.value as
          | Partial<GalleryCurationConfig>
          | undefined;

        setUsingSettingsFallback(true);
        applyServerState({
          curation: {
            livingRoomProductId: savedCuration?.livingRoomProductId || null,
            bays: Array.isArray(savedCuration?.bays) ? savedCuration.bays : [],
          },
          catalogProducts: fallbackProducts,
        });
      } else {
        const msg =
          primaryErr instanceof Error ? primaryErr.message : 'Unable to reach gallery API';
        setLoadError(msg);
        pushToast({
          title: 'Could not load Luxury Gallery images',
          description: msg,
          variant: 'error',
        });
      }
    } finally {
      if (mountedRef.current) {
        setLoading(false);
      }
    }
  }, [applyServerState, pushToast]);

  useEffect(() => {
    void loadCuration();
  }, [loadCuration]);

  const liveBays = useMemo(() => {
    const simulatedHomepage: HomepagePayload = {
      sections: [],
      categories: [],
      featured: catalogProducts.filter((p) => p.isFeatured),
      bestsellers: catalogProducts.filter((p) => p.isBestseller),
      newArrivals: catalogProducts.filter((p) => p.isNewArrival),
      limitedEdition: catalogProducts.filter((p) => p.isLimitedEdition),
      canvasCollection: catalogProducts,
      curatedGalleryProducts: catalogProducts,
      galleryCuration: {
        livingRoomProductId,
        bays: bayOverrides,
      },
      liveAuctions: [],
    };
    return resolveGalleryCollections(simulatedHomepage, TOTAL_BAYS);
  }, [catalogProducts, livingRoomProductId, bayOverrides]);

  const persistBays = async (nextBays: GalleryBayOverride[], nextLivingId = livingRoomProductId) => {
    const activeOverrides = nextBays.filter((b) =>
      Boolean(
        b.productId ||
          (b.customImageUrl && b.customImageUrl.trim()) ||
          (b.customTitle && b.customTitle.trim()) ||
          (typeof b.customPrice === 'number' && b.customPrice > 0) ||
          b.cropRect
      )
    );

    const payload = {
      livingRoomProductId: nextLivingId,
      bays: activeOverrides,
    };

    if (!usingSettingsFallback) {
      try {
        const res = await apiFetch<GalleryCurationConfig>('/admin/gallery-curation', {
          method: 'PUT',
          body: JSON.stringify(payload),
        });
        return res.data;
      } catch (err) {
        const status =
          typeof err === 'object' && err !== null && 'status' in err
            ? Number((err as { status?: number }).status)
            : 0;
        if (status !== 404) {
          throw err;
        }
        setUsingSettingsFallback(true);
      }
    }

    await apiFetch('/admin/settings', {
      method: 'PATCH',
      body: JSON.stringify({
        settings: [
          {
            key: 'luxury_gallery_curation',
            group: 'general',
            value: payload,
            description: 'Curated 3D Living Room & Luxury Art Gallery bay artwork assignments',
          },
        ],
      }),
    });
    return payload;
  };

  const handleReplacePhoto = async (bayIndex: number, file?: File) => {
    if (!file || !canWrite) return;
    setBusySlot(bayIndex);
    try {
      const readyFile = await compressGalleryPhotoIfLarge(file);
      const fd = new FormData();
      fd.append('image', readyFile);
      fd.append('folder', 'story-art/gallery');
      const uploadRes = await apiFetch<{ url: string }>('/uploads/admin-media', {
        method: 'POST',
        body: fd,
      });

      const currentProductId =
        bayOverrides[bayIndex]?.productId || liveBays[bayIndex]?.artworks[0]?.productId || null;

      const nextBays = bayOverrides.map((bay) =>
        bay.bayIndex === bayIndex
          ? {
              ...bay,
              productId: currentProductId,
              customImageUrl: uploadRes.data.url,
              cropRect: null,
            }
          : bay
      );

      const saved = await persistBays(nextBays);
      const byBay = new Map((saved?.bays || nextBays).map((b) => [b.bayIndex, b]));
      setBayOverrides(
        Array.from({ length: TOTAL_BAYS }, (_, idx) => ({
          ...emptyBayOverride(idx),
          ...(byBay.get(idx) || {}),
          bayIndex: idx,
        }))
      );

      const wall = getWallLabel(bayIndex);
      pushToast({
        title: `${wall.label} photo updated & saved!`,
        description: 'Live 3D Luxury Gallery now displays your new image permanently.',
        variant: 'success',
      });
    } catch (err) {
      pushToast({
        title: 'Failed to replace photo',
        description: err instanceof Error ? err.message : undefined,
        variant: 'error',
      });
    } finally {
      setBusySlot(null);
    }
  };

  const handleResetAll = async () => {
    if (!canWrite) return;
    setResettingAll(true);
    try {
      const cleared = Array.from({ length: TOTAL_BAYS }, (_, i) => emptyBayOverride(i));
      await persistBays(cleared, null);
      setLivingRoomProductId(null);
      setBayOverrides(cleared);
      pushToast({ title: 'All gallery photos restored to defaults', variant: 'success' });
    } catch (err) {
      pushToast({
        title: 'Reset failed',
        description: err instanceof Error ? err.message : undefined,
        variant: 'error',
      });
    } finally {
      setResettingAll(false);
    }
  };

  const replacedCount = bayOverrides.filter((b) => Boolean(b.customImageUrl)).length;

  if (loading) {
    return (
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {Array.from({ length: 6 }).map((_, idx) => (
          <div
            key={idx}
            className="h-64 animate-pulse rounded-[4px] border border-border bg-white/75"
          />
        ))}
      </div>
    );
  }

  return (
    <div className="space-y-6 pb-8">
      {/* Clean Simple Header */}
      <div className="flex flex-col gap-3 rounded-[4px] border border-border bg-white p-4 shadow-card sm:flex-row sm:items-center sm:justify-between sm:p-5">
        <h2 className="font-serif text-2xl font-medium text-brown">Luxury Gallery Images</h2>

        <div className="flex shrink-0 flex-wrap items-center gap-2">
          {replacedCount > 0 && canWrite && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={resettingAll}
              onClick={handleResetAll}
            >
              {resettingAll ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <RotateCcw className="h-3.5 w-3.5" />
              )}
              Restore All ({replacedCount})
            </Button>
          )}
          <Link href="/" target="_blank">
            <Button type="button" size="sm" variant="outline">
              <ExternalLink className="h-3.5 w-3.5" /> View Live Gallery
            </Button>
          </Link>
        </div>
      </div>

      {liveBays.length === 0 ? (
        <div className="rounded-[4px] border border-border bg-white p-10 text-center shadow-card">
          <p className="font-serif text-xl text-brown">Gallery photos could not be loaded</p>
          <p className="mt-1.5 text-xs text-brown-muted">
            {loadError || 'No published canvas artworks are currently available in your catalog.'}
          </p>
          <Button type="button" size="sm" className="mt-4" onClick={() => void loadCuration()}>
            <RefreshCw className="h-3.5 w-3.5" /> Try Again
          </Button>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {liveBays.map((bay, idx) => {
            const art = bay.artworks[0];
            const wall = getWallLabel(idx);
            const isReplaced = Boolean(bayOverrides[idx]?.customImageUrl);
            const isBusy = busySlot === idx;
            const imgSrc = resolveImageUrl(
              bayOverrides[idx]?.customImageUrl || art?.imageUrl,
              art?.slug || `gallery-${idx}`
            );

            return (
              <div
                key={bay.key}
                className={`flex flex-col overflow-hidden rounded-[4px] border bg-white shadow-card ${
                  wall.isCenter ? 'border-terracotta ring-1 ring-terracotta/25' : 'border-border'
                }`}
              >
                <div className="relative aspect-[4/3] w-full overflow-hidden bg-ivory">
                  <SafeImage
                    src={imgSrc}
                    fallbackSeed={art?.slug || `gallery-${idx}`}
                    alt={art?.title || wall.label}
                    className="h-full w-full object-cover"
                  />
                  <div className="absolute left-2.5 top-2.5 flex flex-wrap gap-1.5">
                    <Badge variant={wall.isCenter ? 'terracotta' : 'champagne'}>{wall.label}</Badge>
                    {isReplaced && <Badge variant="sage">Replaced</Badge>}
                  </div>
                </div>

                <div className="flex flex-1 flex-col justify-between p-3.5">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-brown" title={art?.title}>
                      {art?.title || `Gallery Wall #${idx + 1}`}
                    </p>
                    {typeof art?.sellingPrice === 'number' && art.sellingPrice > 0 && (
                      <p className="mt-0.5 text-xs text-brown-muted">
                        {formatINR(art.sellingPrice)}
                      </p>
                    )}
                  </div>

                  {canWrite && (
                    <div className="mt-3 flex items-center">
                      <label
                        className={`inline-flex h-9 flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-[3px] bg-brown px-3 text-xs font-medium text-white transition-colors hover:bg-brown-deep ${
                          isBusy ? 'pointer-events-none opacity-65' : ''
                        }`}
                      >
                        {isBusy ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <Upload className="h-3.5 w-3.5" />
                        )}
                        <span>{isBusy ? 'Updating...' : 'Replace Photo'}</span>
                        <input
                          type="file"
                          accept="image/jpeg,image/png,image/webp"
                          disabled={isBusy}
                          className="sr-only"
                          onChange={(e) => {
                            const file = e.target.files?.[0];
                            e.target.value = '';
                            void handleReplacePhoto(idx, file);
                          }}
                        />
                      </label>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
