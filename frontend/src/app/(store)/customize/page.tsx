'use client';

import React, { Suspense, useEffect, useMemo, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { Frame, ImagePlus, Layers, Check, ShoppingBag, Sparkles } from 'lucide-react';
import { SafeImage } from '@/components/ui/SafeImage';
import { StoryArtLoader } from '@/components/ui/StoryArtLoader';
import { Badge, Button } from '@/components/ui/primitives';
import { apiFetch } from '@/lib/api';
import { formatINR, resolveImageUrl } from '@/lib/utils';
import { useStoryArtStore } from '@/store/useStore';
import { Product } from '@/types';

const FRAME_DESIGNS = [
  { name: 'Gallery Minimal', desc: 'Clean 18mm museum profile', extra: 0 },
  { name: 'Classic Bevel', desc: 'Stepped architectural border', extra: 350 },
  { name: 'Floating Shadowbox', desc: 'Recessed 28mm depth gallery reveal', extra: 650 },
  { name: 'Heritage Fillet', desc: 'Dual molding with warm brass inlay', extra: 850 },
];

const FRAME_SIZES = [
  { name: '8x10 in', ratio: 'aspect-[4/5]', extra: 0 },
  { name: '12x16 in', ratio: 'aspect-[3/4]', extra: 450 },
  { name: '18x24 in', ratio: 'aspect-[3/4]', extra: 950 },
  { name: '24x36 in', ratio: 'aspect-[2/3]', extra: 1650 },
  { name: '30x40 in', ratio: 'aspect-[3/4]', extra: 2350 },
];

const FRAME_MATERIALS = [
  { name: 'Solid White Oak', borderColor: '#C9A87C', texture: 'Warm European grain', extra: 450 },
  { name: 'American Walnut', borderColor: '#5B4031', texture: 'Deep espresso timber', extra: 650 },
  { name: 'Brushed Champagne Metal', borderColor: '#D4B684', texture: 'Anodized satin brass', extra: 500 },
  { name: 'Museum Clear Acrylic', borderColor: '#DCE5E8', texture: 'Floating crystal glaze', extra: 750 },
];

const FRAME_COLORS = [
  { name: 'Natural Oak', swatch: '#C9A87C' },
  { name: 'Espresso Walnut', swatch: '#4B3629' },
  { name: 'Champagne Brass', swatch: '#D6B98C' },
  { name: 'Matte Ivory', swatch: '#EAE3D5' },
];

const MAT_OPTIONS = [
  { name: 'No Mat', paddingClass: 'p-0', bgClass: 'bg-transparent', extra: 0 },
  { name: 'Warm Ivory Museum Mat (2 in)', paddingClass: 'p-6 sm:p-8', bgClass: 'bg-[#F6F1E6]', extra: 300 },
  { name: 'Deep Gallery Mat (3 in)', paddingClass: 'p-8 sm:p-12', bgClass: 'bg-[#FBF9F4]', extra: 480 },
  { name: 'Float Mount Raised', paddingClass: 'p-7 sm:p-9', bgClass: 'bg-[#EFE7DA]', extra: 600 },
];

const SAMPLE_ARTWORKS = [
  { label: 'Terracotta Impasto', url: '/images/impasto-terracotta-oak.jpg' },
  { label: 'Botanical Sage', url: '/images/botanical-sage-brass.jpg' },
  { label: 'Alpine Meadow', url: '/images/nature-misty-meadow.jpg' },
];

function CustomFrameBuilderContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const productSlugParam = searchParams.get('product') || '';

  const [customProduct, setCustomProduct] = useState<Product | null>(null);
  const [frameDesign, setFrameDesign] = useState(FRAME_DESIGNS[0].name);
  const [size, setSize] = useState(FRAME_SIZES[1].name);
  const [material, setMaterial] = useState(FRAME_MATERIALS[0].name);
  const [frameColor, setFrameColor] = useState(FRAME_COLORS[0].name);
  const [matOption, setMatOption] = useState(MAT_OPTIONS[1].name);

  const [uploadedImageUrl, setUploadedImageUrl] = useState(SAMPLE_ARTWORKS[0].url);
  const [uploadedFilename, setUploadedFilename] = useState('terracotta-study.jpg');
  const [uploading, setUploading] = useState(false);
  const [wallView, setWallView] = useState<'ivory' | 'sage' | 'champagne'>('ivory');

  const [pricing, setPricing] = useState({ basePrice: 2490, customizationExtra: 1200, totalUnitPrice: 3690 });
  const [adding, setAdding] = useState(false);

  const user = useStoryArtStore((s) => s.user);
  const addToCart = useStoryArtStore((s) => s.addToCart);
  const pushToast = useStoryArtStore((s) => s.pushToast);

  useEffect(() => {
    let active = true;
    const loadProduct = async () => {
      if (productSlugParam) {
        try {
          const slugRes = await apiFetch<{ product: Product }>(`/products/${productSlugParam}`);
          if (active && slugRes.data?.product) {
            setCustomProduct(slugRes.data.product);
            return;
          }
        } catch {
          // Fall through to customizable/default product lookup
        }
      }
      try {
        const res = await apiFetch<Product[]>('/products?productType=customizable&limit=1');
        if (active && res.data[0]) {
          setCustomProduct(res.data[0]);
          return;
        }
        const fallbackRes = await apiFetch<Product[]>('/products?limit=1');
        if (active && fallbackRes.data[0]) {
          setCustomProduct(fallbackRes.data[0]);
        }
      } catch {
        // Ignore catalog lookup error cleanly
      }
    };
    void loadProduct();
    return () => {
      active = false;
    };
  }, [productSlugParam]);

  useEffect(() => {
    apiFetch<{ basePrice: number; customizationExtra: number; totalUnitPrice: number }>(
      '/products/custom-frame-price',
      {
        method: 'POST',
        body: JSON.stringify({
          productId: customProduct?._id,
          frameDesign,
          size,
          material,
          frameColor,
          matOption,
        }),
      }
    )
      .then((res) => setPricing(res.data))
      .catch(() => undefined);
  }, [customProduct?._id, frameDesign, size, material, frameColor, matOption]);

  const activeColorHex = useMemo(
    () => FRAME_COLORS.find((c) => c.name === frameColor)?.swatch || '#C9A87C',
    [frameColor]
  );

  const activeMat = useMemo(
    () => MAT_OPTIONS.find((m) => m.name === matOption) || MAT_OPTIONS[1],
    [matOption]
  );

  const activeSizeObj = useMemo(
    () => FRAME_SIZES.find((s) => s.name === size) || FRAME_SIZES[1],
    [size]
  );

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!user) {
      pushToast({
        title: 'Sign in required',
        description: 'Sign in to upload personal photographs for custom framing.',
        variant: 'default',
      });
      router.push(`/login?redirect=${encodeURIComponent('/customize')}`);
      return;
    }

    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      pushToast({
        title: 'Unsupported image format',
        description: 'Please upload a JPG, PNG, or WEBP photograph.',
        variant: 'error',
      });
      return;
    }

    if (file.size > 10 * 1024 * 1024) {
      pushToast({
        title: 'Image too large',
        description: 'Maximum file size is 10 MB.',
        variant: 'error',
      });
      return;
    }

    setUploading(true);
    try {
      const formData = new FormData();
      formData.append('image', file);
      const res = await apiFetch<{ url: string; filename: string }>('/uploads/custom-frame', {
        method: 'POST',
        body: formData,
      });
      setUploadedImageUrl(res.data.url);
      setUploadedFilename(res.data.filename);
      pushToast({ title: 'Photograph uploaded to frame preview', variant: 'success' });
    } catch (err) {
      pushToast({
        title: 'Upload failed',
        description: err instanceof Error ? err.message : undefined,
        variant: 'error',
      });
    } finally {
      setUploading(false);
    }
  };

  const handleAddCustomFrame = async () => {
    if (!user) {
      pushToast({
        title: 'Sign in required',
        description: 'Sign in to add your bespoke framed artwork to your bag.',
        variant: 'default',
      });
      router.push(`/login?redirect=${encodeURIComponent('/customize')}`);
      return;
    }
    if (!customProduct) {
      pushToast({ title: 'Custom frame product unavailable', variant: 'error' });
      return;
    }
    setAdding(true);
    await addToCart({
      productId: customProduct._id,
      variantId: customProduct.variants[0]?._id,
      quantity: 1,
      customConfig: {
        frameDesign,
        size,
        material,
        frameColor,
        matOption,
        uploadedImageUrl,
        uploadedImageFilename: uploadedFilename,
        previewSummary: `${frameDesign} · ${size} · ${material} · ${frameColor} · ${matOption}`,
      },
    });
    setAdding(false);
  };

  const wallClass =
    wallView === 'sage'
      ? 'bg-[#DDE5DF]'
      : wallView === 'champagne'
      ? 'bg-[#E9E0CE]'
      : 'bg-[#F3EDE0]';

  return (
    <div className="gallery-container py-8 pb-24 sm:py-14 lg:pb-14">
      <div className="border-b border-border pb-8">
        <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.25em] text-terracotta">
          <Sparkles className="h-4 w-4" /> Interactive 2D Framing Studio
        </div>
        <h1 className="mt-2 font-serif text-4xl font-medium text-brown sm:text-5xl">
          Custom Frame Builder
        </h1>
        <p className="mt-2 max-w-2xl text-sm text-brown-muted sm:text-base">
          Upload your photograph or test with studio works, configure hardwood or brushed metal
          moldings, preview archival mats, and commission your bespoke frame.
        </p>
      </div>

      <div className="mt-8 grid gap-10 lg:grid-cols-12">
        {/* Left: Interactive 2D Preview Stage */}
        <div className="lg:col-span-6">
          <div className="sticky top-28 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-semibold uppercase tracking-wider text-brown-muted">
                Live 2D Wall Preview
              </span>
              <div className="flex flex-wrap items-center gap-1.5 text-xs sm:gap-2">
                <span className="text-brown-muted">Wall Tone:</span>
                {(['ivory', 'champagne', 'sage'] as const).map((tone) => (
                  <button
                    key={tone}
                    type="button"
                    onClick={() => setWallView(tone)}
                    className={`rounded-[2px] border px-2.5 py-1 capitalize ${
                      wallView === tone
                        ? 'border-brown bg-white font-semibold text-brown'
                        : 'border-border bg-white/60 text-brown-muted'
                    }`}
                  >
                    {tone}
                  </button>
                ))}
              </div>
            </div>

            <div
              className={`flex min-h-[300px] items-center justify-center rounded-[4px] border border-border p-5 transition-colors sm:min-h-[440px] sm:p-10 lg:min-h-[520px] lg:p-14 ${wallClass}`}
            >
              {/* Outer Picture Frame */}
              <div
                style={{
                  borderColor: activeColorHex,
                  borderWidth:
                    frameDesign === 'Floating Shadowbox'
                      ? '16px'
                      : frameDesign === 'Heritage Fillet'
                      ? '18px'
                      : '12px',
                  boxShadow:
                    '0 24px 48px -12px rgba(67, 52, 40, 0.35), inset 0 2px 6px rgba(0,0,0,0.18)',
                }}
                className={`relative w-[min(78vw,340px)] max-w-none border-solid transition-all duration-300 ${activeSizeObj.ratio}`}
              >
                {/* Inner Mat Board */}
                <div
                  className={`h-full w-full transition-all duration-300 ${activeMat.paddingClass} ${activeMat.bgClass}`}
                >
                  <div className="h-full w-full overflow-hidden border border-black/10 bg-white shadow-inner">
                    <SafeImage
                      src={resolveImageUrl(uploadedImageUrl)}
                      fallbackSrc="/images/canvas-earth-horizon.jpg"
                      alt="Custom Frame Artwork Preview"
                      className="h-full w-full bg-white object-contain"
                    />
                  </div>
                </div>
              </div>
            </div>

            <div className="rounded-[4px] border border-border bg-white p-4 text-xs text-brown-muted">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span>
                  <strong className="text-brown">Configuration:</strong> {frameDesign} · {size} ·{' '}
                  {material} ({frameColor}) · {matOption}
                </span>
                <Badge variant="sage">Archival UV Glazing Included</Badge>
              </div>
            </div>
          </div>
        </div>

        {/* Right: Step-by-Step Controls */}
        <div className="space-y-6 lg:col-span-6">
          {/* Step 1: Upload Personal Photo */}
          <div className="rounded-[4px] border border-border bg-white p-6 shadow-card">
            <div className="flex items-center justify-between">
              <h2 className="flex items-center gap-2 font-serif text-xl font-medium text-brown">
                <ImagePlus className="h-5 w-5 text-terracotta" />
                1. Upload Personal Artwork or Photo
              </h2>
              <span className="text-[11px] text-brown-muted">JPG / PNG / WEBP · Max 10MB</span>
            </div>

            <div className="mt-4 flex flex-wrap items-center gap-3">
              <label className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-[3px] bg-brown px-4 text-xs font-medium uppercase tracking-wider text-white hover:bg-brown-deep">
                <ImagePlus className="h-4 w-4" />
                {uploading ? 'Uploading...' : 'Choose Photograph'}
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={handlePhotoUpload}
                  className="hidden"
                />
              </label>
              <span className="text-xs text-brown-muted">Active file: {uploadedFilename}</span>
            </div>

            <div className="mt-4 flex flex-wrap items-center gap-2">
              <span className="text-xs text-brown-muted">Or preview with gallery study:</span>
              {SAMPLE_ARTWORKS.map((art) => (
                <button
                  key={art.label}
                  type="button"
                  onClick={() => {
                    setUploadedImageUrl(art.url);
                    setUploadedFilename(art.label);
                  }}
                  className={`rounded-[2px] border px-2.5 py-1 text-xs ${
                    uploadedImageUrl === art.url
                      ? 'border-brown bg-champagne/60 font-medium text-brown'
                      : 'border-border text-brown-muted hover:border-brown/40'
                  }`}
                >
                  {art.label}
                </button>
              ))}
            </div>
          </div>

          {/* Step 2: Frame Design */}
          <div className="rounded-[4px] border border-border bg-white p-6 shadow-card">
            <h2 className="flex items-center gap-2 font-serif text-xl font-medium text-brown">
              <Frame className="h-5 w-5 text-terracotta" />
              2. Select Frame Profile
            </h2>
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              {FRAME_DESIGNS.map((d) => (
                <button
                  key={d.name}
                  type="button"
                  onClick={() => setFrameDesign(d.name)}
                  className={`flex flex-col items-start rounded-[3px] border p-3.5 text-left ${
                    frameDesign === d.name
                      ? 'border-brown bg-champagne/45'
                      : 'border-border hover:border-brown/40'
                  }`}
                >
                  <div className="flex w-full items-center justify-between text-sm font-medium text-brown">
                    <span>{d.name}</span>
                    <span>{d.extra === 0 ? 'Included' : `+${formatINR(d.extra)}`}</span>
                  </div>
                  <span className="mt-1 text-xs text-brown-muted">{d.desc}</span>
                </button>
              ))}
            </div>
          </div>

          {/* Step 3: Size */}
          <div className="rounded-[4px] border border-border bg-white p-6 shadow-card">
            <h2 className="font-serif text-xl font-medium text-brown">3. Frame Dimensions</h2>
            <div className="mt-4 flex flex-wrap gap-2.5">
              {FRAME_SIZES.map((s) => (
                <button
                  key={s.name}
                  type="button"
                  onClick={() => setSize(s.name)}
                  className={`rounded-[3px] border px-4 py-2 text-xs font-medium ${
                    size === s.name
                      ? 'border-brown bg-brown text-white'
                      : 'border-border bg-ivory/60 text-brown hover:border-brown/50'
                  }`}
                >
                  {s.name} {s.extra > 0 ? `(+${formatINR(s.extra)})` : ''}
                </button>
              ))}
            </div>
          </div>

          {/* Step 4: Material & Colour */}
          <div className="rounded-[4px] border border-border bg-white p-6 shadow-card">
            <h2 className="font-serif text-xl font-medium text-brown">4. Material &amp; Finish</h2>
            <div className="mt-4 grid gap-2.5 sm:grid-cols-2">
              {FRAME_MATERIALS.map((m) => (
                <button
                  key={m.name}
                  type="button"
                  onClick={() => setMaterial(m.name)}
                  className={`flex items-center justify-between rounded-[3px] border p-3 text-left text-xs ${
                    material === m.name
                      ? 'border-brown bg-champagne/45 font-semibold text-brown'
                      : 'border-border text-brown-muted hover:border-brown/40'
                  }`}
                >
                  <div>
                    <div className="text-sm font-medium text-brown">{m.name}</div>
                    <div className="text-[11px] text-brown-muted">{m.texture}</div>
                  </div>
                  <span>+{formatINR(m.extra)}</span>
                </button>
              ))}
            </div>

            <div className="mt-5">
              <p className="text-xs font-semibold uppercase tracking-wider text-brown-muted">
                Frame Color Tone
              </p>
              <div className="mt-2.5 flex flex-wrap gap-3">
                {FRAME_COLORS.map((c) => (
                  <button
                    key={c.name}
                    type="button"
                    onClick={() => setFrameColor(c.name)}
                    className={`inline-flex items-center gap-2 rounded-[3px] border px-3 py-1.5 text-xs ${
                      frameColor === c.name
                        ? 'border-brown bg-champagne/40 font-semibold text-brown'
                        : 'border-border bg-white text-brown-muted'
                    }`}
                  >
                    <span
                      className="h-4 w-4 rounded-full border border-black/15"
                      style={{ backgroundColor: c.swatch }}
                    />
                    {c.name}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Step 5: Mat Option */}
          <div className="rounded-[4px] border border-border bg-white p-6 shadow-card">
            <h2 className="flex items-center gap-2 font-serif text-xl font-medium text-brown">
              <Layers className="h-5 w-5 text-terracotta" />
              5. Acid-Free Museum Mat &amp; Border
            </h2>
            <div className="mt-4 grid gap-2.5 sm:grid-cols-2">
              {MAT_OPTIONS.map((mat) => (
                <button
                  key={mat.name}
                  type="button"
                  onClick={() => setMatOption(mat.name)}
                  className={`flex items-center justify-between rounded-[3px] border p-3 text-left text-xs ${
                    matOption === mat.name
                      ? 'border-brown bg-champagne/45 font-semibold text-brown'
                      : 'border-border text-brown-muted hover:border-brown/40'
                  }`}
                >
                  <span className="inline-flex items-center gap-1.5">
                    {matOption === mat.name && <Check className="h-3.5 w-3.5 text-terracotta" />}
                    {mat.name}
                  </span>
                  <span>{mat.extra === 0 ? 'Included' : `+${formatINR(mat.extra)}`}</span>
                </button>
              ))}
            </div>
          </div>

          {/* Summary & Add to Cart */}
          <div className="rounded-[4px] border border-brown/25 bg-white p-5 shadow-elevated sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <p className="text-xs uppercase tracking-wider text-brown-muted">
                  Custom Atelier Total
                </p>
                <p className="mt-1 font-serif text-3xl font-semibold tabular-nums text-brown">
                  {formatINR(pricing.totalUnitPrice)}
                </p>
              </div>
              <Button
                size="lg"
                onClick={handleAddCustomFrame}
                disabled={adding || uploading}
                className="w-full sm:w-auto"
              >
                <ShoppingBag className="h-4 w-4" />
                {adding ? 'Adding to Bag...' : 'Add Custom Frame to Bag'}
              </Button>
            </div>
          </div>
        </div>
      </div>

      {/* Mobile & Tablet Sticky Price + Add Bar */}
      <div className="safe-pb fixed inset-x-0 bottom-0 z-40 flex items-center justify-between gap-3 border-t border-border bg-white/95 px-4 pt-3 backdrop-blur-md lg:hidden">
        <div className="min-w-0 flex-1">
          <div className="truncate text-[11px] text-brown-muted">
            {size} · {frameColor}
          </div>
          <div className="text-base font-semibold tabular-nums text-brown">
            {formatINR(pricing.totalUnitPrice)}
          </div>
        </div>
        <Button
          size="md"
          onClick={handleAddCustomFrame}
          disabled={adding || uploading}
          className="shrink-0"
        >
          <ShoppingBag className="h-4 w-4" />
          {adding ? 'Adding...' : 'Add to Bag'}
        </Button>
      </div>
    </div>
  );
}

export default function CustomFrameBuilderPage() {
  return (
    <Suspense fallback={<StoryArtLoader fullScreen />}>
      <CustomFrameBuilderContent />
    </Suspense>
  );
}
