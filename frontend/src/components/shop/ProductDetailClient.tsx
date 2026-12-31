'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import {
  Camera,
  Check,
  FileDown,
  Heart,
  Minus,
  Plus,
  ShieldCheck,
  ShoppingBag,
  Star,
  Truck,
  X,
  ZoomIn,
} from 'lucide-react';
import { ProductCard } from '@/components/shop/ProductCard';
import { RoomScaleVisualizer } from '@/components/shop/RoomScaleVisualizer';
import { ShareArtworkActions } from '@/components/ui/ShareArtworkActions';
import { SafeImage } from '@/components/ui/SafeImage';
import { Badge, Button, Input, Skeleton, Textarea } from '@/components/ui/primitives';
import { trackAddToCart, trackViewItem } from '@/lib/analytics';
import { apiFetch } from '@/lib/api';
import { PRODUCTION_SITE_URL } from '@/lib/siteConfig';
import {
  formatBytes,
  formatDate,
  formatINR,
  getCanvasArtworkImageUrl,
  isRollerBlindProduct,
  resolveImageUrl,
  resolveProductPrice,
} from '@/lib/utils';
import { useStoryArtStore } from '@/store/useStore';
import { OrderRecord, Product } from '@/types';

export interface ProductReviewRecord {
  _id: string;
  rating: number;
  title: string;
  comment: string;
  images?: string[];
  isVerifiedPurchase: boolean;
  createdAt: string;
  user?: { name: string };
}

interface ProductDetailClientProps {
  initialSlug?: string;
  initialProduct?: Product | null;
  initialReviews?: ProductReviewRecord[];
  initialRelated?: Product[];
}

export function ProductDetailClient({
  initialSlug,
  initialProduct = null,
  initialReviews = [],
  initialRelated = [],
}: ProductDetailClientProps) {
  const params = useParams<{ slug: string }>();
  const slug = initialSlug || params.slug;
  const router = useRouter();

  const [product, setProduct] = useState<Product | null>(initialProduct);
  const [reviews, setReviews] = useState<ProductReviewRecord[]>(initialReviews);
  const [related, setRelated] = useState<Product[]>(initialRelated);
  const [loading, setLoading] = useState(!initialProduct);

  const [activeImageIdx, setActiveImageIdx] = useState(0);
  const [zoomed, setZoomed] = useState(false);
  const [zoomOrigin, setZoomOrigin] = useState('50% 50%');
  const [selectedVariantId, setSelectedVariantId] = useState(initialProduct?.variants?.[0]?._id || '');
  const [quantity, setQuantity] = useState(1);
  const [adding, setAdding] = useState(false);

  // Review state
  const [eligibleOrderId, setEligibleOrderId] = useState('');
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewTitle, setReviewTitle] = useState('');
  const [reviewComment, setReviewComment] = useState('');
  const [reviewImages, setReviewImages] = useState<string[]>([]);
  const [uploadingReviewPhoto, setUploadingReviewPhoto] = useState(false);
  const [submittingReview, setSubmittingReview] = useState(false);

  const user = useStoryArtStore((s) => s.user);
  const wishlistIds = useStoryArtStore((s) => s.wishlistIds);
  const toggleWishlist = useStoryArtStore((s) => s.toggleWishlist);
  const addToCart = useStoryArtStore((s) => s.addToCart);
  const addRecentlyViewed = useStoryArtStore((s) => s.addRecentlyViewed);
  const recentlyViewed = useStoryArtStore((s) => s.recentlyViewed);
  const pushToast = useStoryArtStore((s) => s.pushToast);

  useEffect(() => {
    if (product) {
      const firstVar = product.variants?.[0];
      const resolved = firstVar
        ? resolveProductPrice(firstVar.price, firstVar.discountPrice)
        : resolveProductPrice(product.basePrice, product.discountPrice);
      trackViewItem({
        id: product._id,
        title: product.title,
        price: resolved.sellingPrice,
        category: typeof product.category === 'object' ? product.category?.name : undefined,
      });
    }
  }, [product]);

  useEffect(() => {
    if (initialProduct && initialProduct.slug === slug) {
      addRecentlyViewed(initialProduct);
      return undefined;
    }
    let active = true;
    const load = async () => {
      setLoading(true);
      try {
        const [prodResult, relResult] = await Promise.allSettled([
          apiFetch<{
            product: Product;
            reviews: ProductReviewRecord[];
            digitalMetadata?: Product['digitalAsset'];
          }>(`/products/${slug}`),
          apiFetch<Product[]>(`/products/${slug}/related`),
        ]);

        if (!active) return;

        if (prodResult.status === 'fulfilled') {
          const loadedProd = {
            ...prodResult.value.data.product,
            digitalAsset:
              prodResult.value.data.digitalMetadata || prodResult.value.data.product.digitalAsset,
          };
          setProduct(loadedProd);
          setReviews(prodResult.value.data.reviews || []);
          setSelectedVariantId(loadedProd.variants?.[0]?._id || '');
          addRecentlyViewed(loadedProd);
          if (typeof document !== 'undefined') {
            document.title = `${loadedProd.title} | Story Art Studio`;
          }
        } else {
          setProduct(null);
        }

        if (relResult.status === 'fulfilled') {
          setRelated(relResult.value.data);
        }
      } catch {
        if (active) setProduct(null);
      } finally {
        if (active) setLoading(false);
      }
    };
    if (slug) void load();
    return () => {
      active = false;
    };
  }, [slug, initialProduct, addRecentlyViewed]);

  // Check if current logged-in customer has an eligible paid order for this product
  useEffect(() => {
    if (!user || !product) return;
    apiFetch<OrderRecord[]>('/orders?limit=20')
      .then((res) => {
        const eligible = res.data.find(
          (o) =>
            o.paymentStatus === 'paid' &&
            o.items.some((item) => String(item.product) === product._id)
        );
        if (eligible) setEligibleOrderId(eligible._id);
      })
      .catch(() => undefined);
  }, [user, product]);

  if (loading) {
    return (
      <div className="gallery-container py-12">
        <div className="grid gap-10 lg:grid-cols-12">
          <Skeleton className="aspect-square lg:col-span-6" />
          <div className="space-y-4 lg:col-span-6">
            <Skeleton className="h-10 w-3/4" />
            <Skeleton className="h-6 w-1/4" />
            <Skeleton className="h-28 w-full" />
          </div>
        </div>
      </div>
    );
  }

  if (!product) {
    return (
      <div className="gallery-container py-20 text-center">
        <h1 className="font-serif text-3xl text-brown">Artwork Not Found</h1>
        <Link href="/shop" className="mt-6 inline-block">
          <Button>Return to Gallery</Button>
        </Link>
      </div>
    );
  }

  const activeVariant =
    product.variants.find((v) => v._id === selectedVariantId) || product.variants[0];
  const {
    sellingPrice: displayPrice,
    originalPrice: resolvedOriginalPrice,
    hasDiscount,
  } = activeVariant
    ? resolveProductPrice(activeVariant.price, activeVariant.discountPrice)
    : resolveProductPrice(product.basePrice, product.discountPrice);
  const originalPrice = resolvedOriginalPrice ?? displayPrice;
  const availableStock =
    product.productType === 'digital' ? 999 : activeVariant?.availableStock ?? 0;

  const isWishlisted = wishlistIds.includes(product._id);
  const productImages = (product.images || []).map((image, idx) => ({
    ...image,
    url:
      idx === 0
        ? getCanvasArtworkImageUrl(product.slug, image.url)
        : resolveImageUrl(image.url),
  }));
  const currentImg = productImages[activeImageIdx]?.url || productImages[0]?.url;
  const isRollerBlind = isRollerBlindProduct(product);
  const frameDetails = /\b(frames?|framing|framed|walnut|oak|brass|mat)\b/i;
  const displayShortDescription =
    !isRollerBlind && frameDetails.test(product.shortDescription)
      ? 'Gallery-wrapped canvas artwork, made to add warmth and character to your walls.'
      : product.shortDescription;
  const displayDescription =
    !isRollerBlind && frameDetails.test(product.description)
      ? `${product.title} is presented as an unframed canvas artwork with clean, gallery-wrapped edges.`
      : product.description;
  const canvasMaterials = isRollerBlind
    ? product.materials
    : product.materials.filter((material) => /canvas|linen|stretcher|pigment/i.test(material));

  const handleMouseMoveZoom = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!zoomed) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * 100;
    const y = ((e.clientY - rect.top) / rect.height) * 100;
    setZoomOrigin(`${x}% ${y}%`);
  };

  const handleAdd = async (buyNow = false) => {
    if (availableStock <= 0) return;
    if (!user) {
      pushToast({
        title: 'Sign in required',
        description: `Please sign in to purchase "${product.title}".`,
        variant: 'default',
      });
      router.push(`/login?redirect=${encodeURIComponent(`/product/${product.slug}`)}`);
      return;
    }
    setAdding(true);
    const ok = await addToCart({
      productId: product._id,
      variantId: activeVariant?._id,
      quantity,
      openDrawer: !buyNow,
    });
    if (ok) {
      trackAddToCart({
        id: product._id,
        title: product.title,
        price: displayPrice,
        quantity,
        variant: activeVariant?.label,
      });
    }
    setAdding(false);
    if (ok && buyNow) {
      router.push('/checkout');
    }
  };

  const handleReviewPhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    e.target.value = '';
    if (files.length === 0) return;

    const remainingSlots = Math.max(0, 3 - reviewImages.length);
    const toUpload = files.slice(0, remainingSlots);
    if (toUpload.length === 0) {
      pushToast({ title: 'Maximum 3 review photos allowed', variant: 'error' });
      return;
    }

    setUploadingReviewPhoto(true);
    try {
      const uploadedUrls: string[] = [];
      for (const file of toUpload) {
        const fd = new FormData();
        fd.append('image', file);
        const res = await apiFetch<{ url: string }>('/uploads/review-media', {
          method: 'POST',
          body: fd,
        });
        if (res.data?.url) uploadedUrls.push(res.data.url);
      }
      setReviewImages((prev) => [...prev, ...uploadedUrls].slice(0, 3));
      pushToast({ title: `${uploadedUrls.length} review photo(s) attached`, variant: 'success' });
    } catch (err) {
      pushToast({
        title: 'Photo upload failed',
        description: err instanceof Error ? err.message : undefined,
        variant: 'error',
      });
    } finally {
      setUploadingReviewPhoto(false);
    }
  };

  const handleReviewSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!eligibleOrderId) return;
    setSubmittingReview(true);
    try {
      const res = await apiFetch<ProductReviewRecord>('/reviews', {
        method: 'POST',
        body: JSON.stringify({
          productId: product._id,
          orderId: eligibleOrderId,
          rating: reviewRating,
          title: reviewTitle,
          comment: reviewComment,
          ...(reviewImages.length > 0 ? { images: reviewImages } : {}),
        }),
      });
      setReviews((prev) => [res.data, ...prev]);
      setReviewTitle('');
      setReviewComment('');
      setReviewImages([]);
      pushToast({ title: 'Thank you for submitting your verified review!', variant: 'success' });
    } catch (err) {
      pushToast({
        title: 'Could not submit review',
        description: err instanceof Error ? err.message : undefined,
        variant: 'error',
      });
    } finally {
      setSubmittingReview(false);
    }
  };

  const productUrl = `${PRODUCTION_SITE_URL}/product/${product.slug}`;
  const isBlind = isRollerBlindProduct(product);
  const structuredData = [
    {
      '@context': 'https://schema.org',
      '@type': 'Product',
      name: product.title,
      description: product.shortDescription,
      sku: activeVariant?.sku || product.sku,
      brand: {
        '@type': 'Brand',
        name: 'Story Art Studio',
      },
      url: productUrl,
      image: resolveImageUrl(currentImg),
      offers: {
        '@type': 'Offer',
        url: productUrl,
        priceCurrency: 'INR',
        price: displayPrice,
        availability:
          availableStock > 0
            ? 'https://schema.org/InStock'
            : 'https://schema.org/OutOfStock',
      },
      ...(product.ratingCount > 0
        ? {
            aggregateRating: {
              '@type': 'AggregateRating',
              ratingValue: product.ratingAvg,
              reviewCount: product.ratingCount,
            },
          }
        : {}),
    },
    {
      '@context': 'https://schema.org',
      '@type': 'BreadcrumbList',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: 'Story Art Studio', item: PRODUCTION_SITE_URL },
        { '@type': 'ListItem', position: 2, name: 'Shop', item: `${PRODUCTION_SITE_URL}/shop` },
        { '@type': 'ListItem', position: 3, name: product.title, item: productUrl },
      ],
    },
  ];

  return (
    <div className="pb-24 lg:pb-14">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(structuredData).replace(/</g, '\\u003c'),
        }}
      />

      <div className="gallery-container py-8 sm:py-12">
        {/* Breadcrumb */}
        <nav className="mb-6 flex flex-wrap items-center gap-2 text-xs text-brown-muted">
          <Link href="/" className="hover:text-brown">
            Home
          </Link>
          <span>/</span>
          <Link href="/shop" className="hover:text-brown">
            Shop
          </Link>
          {typeof product.category === 'object' && (
            <>
              <span>/</span>
              <Link href={`/shop?category=${product.category.slug}`} className="hover:text-brown">
                {product.category.name}
              </Link>
            </>
          )}
          <span>/</span>
          <span className="text-brown">{product.title}</span>
        </nav>

        {/* Product Primary Grid */}
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:gap-10">
          {/* Gallery */}
          <div className="min-w-0 lg:col-span-7">
            <div
              onClick={() => setZoomed((z) => !z)}
              onMouseMove={handleMouseMoveZoom}
              onMouseLeave={() => setZoomed(false)}
              className="relative aspect-[4/4.5] cursor-zoom-in overflow-hidden rounded-[4px] border border-border bg-white shadow-card"
            >
              <SafeImage
                src={currentImg}
                fallbackSeed={product.slug || product.title}
                alt={`${product.title} — ${
                  isBlind ? 'Designer Printed Roller Blind' : 'Unframed Gallery-Wrapped Canvas Art'
                } by Story Art Studio`}
                width={900}
                height={1012}
                decoding="async"
                style={{ transformOrigin: zoomOrigin }}
                className={`h-full w-full ${
                  product.orientation === 'landscape' ? 'object-contain' : 'object-cover'
                } transition-transform duration-300 ${
                  zoomed ? 'scale-150 cursor-zoom-out' : 'scale-100'
                }`}
              />
              <span className="pointer-events-none absolute bottom-3 right-3 inline-flex items-center gap-1 rounded-[2px] border border-border bg-white/90 px-2.5 py-1 text-[11px] text-brown">
                <ZoomIn className="h-3.5 w-3.5" /> {zoomed ? 'Click to reset' : 'Click to inspect'}
              </span>
            </div>

            {productImages.length > 1 && (
              <div className="mt-4 flex gap-3 overflow-x-auto pb-1">
                {productImages.map((img, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => {
                      setActiveImageIdx(idx);
                      setZoomed(false);
                    }}
                    className={`h-20 w-20 shrink-0 overflow-hidden rounded-[3px] border transition-all ${
                      activeImageIdx === idx
                        ? 'border-brown ring-2 ring-terracotta/60'
                        : 'border-border opacity-75 hover:opacity-100'
                    }`}
                  >
                    <SafeImage
                      src={resolveImageUrl(img.url, product.slug || product.title)}
                      fallbackSeed={product.slug || product.title}
                      alt={img.alt || `${product.title} — Story Art Studio view ${idx + 1}`}
                      width={160}
                      height={160}
                      loading="lazy"
                      decoding="async"
                      className="h-full w-full object-cover"
                    />
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Specifications & Actions */}
          <div className="min-w-0 lg:col-span-5">
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="champagne">Canvas art</Badge>
              {product.isLimitedEdition && <Badge variant="default">Limited Edition</Badge>}
              {product.isBestseller && <Badge variant="terracotta">Bestseller</Badge>}
              {product.ratingCount > 0 && (
                <span className="inline-flex items-center gap-1 text-xs font-medium text-brown">
                  <Star className="h-3.5 w-3.5 fill-terracotta text-terracotta" />
                  {product.ratingAvg} ({product.ratingCount})
                </span>
              )}
            </div>

            <h1 className="mt-3 font-serif text-3xl font-medium text-brown sm:text-4xl">
              {product.title}
            </h1>
            <p className="mt-2 text-sm text-brown-muted">{displayShortDescription}</p>

            <div className="mt-5 flex items-baseline gap-3">
              <span className="font-serif text-3xl font-semibold tabular-nums text-brown">
                {formatINR(displayPrice)}
              </span>
              {hasDiscount && (
                <span className="text-base text-brown-soft line-through tabular-nums">
                  {formatINR(originalPrice)}
                </span>
              )}
              <span className="text-xs text-brown-muted">
                {isRollerBlind
                  ? 'Printed canvas roller blind · Chain hardware included'
                  : 'Unframed canvas artwork'}
              </span>
            </div>

            {/* Variants */}
            {product.variants.length > 0 && (
              <div className="mt-6 border-t border-border pt-5">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold uppercase tracking-wider text-brown">
                    {isRollerBlind ? 'Select Window Width × Drop' : 'Select Canvas Size'}
                  </span>
                  <span className="text-brown-muted">SKU: {activeVariant?.sku || product.sku}</span>
                </div>
                <div className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  {product.variants.map((v) => {
                    const selected = v._id === activeVariant?._id;
                    const { sellingPrice: vSellingPrice } = resolveProductPrice(
                      v.price,
                      v.discountPrice
                    );
                    return (
                      <button
                        key={v._id}
                        type="button"
                        onClick={() => setSelectedVariantId(v._id)}
                        className={`flex min-w-0 w-full flex-col items-start rounded-[3px] border p-3 text-left transition-colors ${
                          selected
                            ? 'border-brown bg-champagne/40'
                            : 'border-border bg-white hover:border-brown/40'
                        }`}
                      >
                        <div className="flex w-full min-w-0 items-center justify-between gap-2">
                          <span className="min-w-0 break-words text-xs font-semibold text-brown">
                            {v.label || `${v.size} · Gallery-wrapped canvas`}
                          </span>
                          {selected && <Check className="h-3.5 w-3.5 shrink-0 text-terracotta" />}
                        </div>
                        <span className="mt-1 text-xs text-brown-muted">
                          {formatINR(vSellingPrice)} ·{' '}
                          {product.productType === 'digital'
                            ? 'Instant'
                            : v.availableStock > 0
                            ? `${v.availableStock} left`
                            : 'Sold out'}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Digital Art Dedicated Metadata Panel */}
            {product.productType === 'digital' && product.digitalAsset && (
              <div className="mt-6 rounded-[4px] border border-sage/60 bg-sage/15 p-4 text-xs text-brown">
                <div className="flex items-center gap-2 font-semibold uppercase tracking-wider">
                  <FileDown className="h-4 w-4 text-terracotta" />
                  Digital Print Master Specifications
                </div>
                <dl className="mt-3 grid grid-cols-2 gap-y-2 gap-x-4">
                  <div>
                    <dt className="text-brown-muted">Format</dt>
                    <dd className="font-medium">{product.digitalAsset.fileFormat}</dd>
                  </div>
                  <div>
                    <dt className="text-brown-muted">Dimensions</dt>
                    <dd className="font-medium">{product.digitalAsset.dimensionsLabel}</dd>
                  </div>
                  <div>
                    <dt className="text-brown-muted">File Size</dt>
                    <dd className="font-medium">{formatBytes(product.digitalAsset.fileSizeBytes)}</dd>
                  </div>
                  <div>
                    <dt className="text-brown-muted">Download Allowance</dt>
                    <dd className="font-medium">
                      {product.digitalAsset.defaultDownloadLimit} downloads ({product.digitalAsset.defaultExpiryDays} days)
                    </dd>
                  </div>
                </dl>
                <p className="mt-3 border-t border-sage/40 pt-2.5 text-[11px] leading-relaxed text-brown-muted">
                  <strong>License:</strong> {product.digitalAsset.licenseText} Secure link unlocked
                  in Account Downloads strictly after verified payment.
                </p>
              </div>
            )}

            {/* Quantity & CTA Buttons */}
            <div className="mt-6 space-y-3 border-t border-border pt-6">
              <>
                  <div className="flex items-center gap-2 sm:gap-3">
                    {product.productType !== 'digital' && (
                      <div className="inline-flex h-11 shrink-0 items-center rounded-[3px] border border-border bg-white sm:h-12">
                        <button
                          type="button"
                          onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                          className="flex h-full w-8 items-center justify-center text-brown hover:bg-champagne/40 sm:w-10"
                          aria-label="Decrease quantity"
                        >
                          <Minus className="h-3.5 w-3.5" />
                        </button>
                        <span className="w-7 text-center text-sm font-semibold tabular-nums sm:w-10">
                          {quantity}
                        </span>
                        <button
                          type="button"
                          onClick={() => setQuantity((q) => Math.min(availableStock, q + 1))}
                          className="flex h-full w-8 items-center justify-center text-brown hover:bg-champagne/40 sm:w-10"
                          aria-label="Increase quantity"
                        >
                          <Plus className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    )}

                    <Button
                      onClick={() => void handleAdd(false)}
                      disabled={adding || availableStock <= 0}
                      size="lg"
                      className="h-11 min-w-0 flex-1 whitespace-nowrap px-2.5 text-xs sm:h-12 sm:px-6 sm:text-sm"
                    >
                      <ShoppingBag className="h-4 w-4 shrink-0" />
                      {availableStock <= 0
                        ? 'Out of Stock'
                        : adding
                        ? 'Adding...'
                        : 'Add to Bag'}
                    </Button>

                    <button
                      type="button"
                      onClick={() => {
                        if (!user) {
                          void toggleWishlist(product._id);
                          router.push(`/login?redirect=${encodeURIComponent(`/product/${product.slug}`)}`);
                          return;
                        }
                        void toggleWishlist(product._id);
                      }}
                      aria-label="Save to wishlist"
                      className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[3px] border border-border bg-white text-brown hover:border-brown sm:h-12 sm:w-12"
                    >
                      <Heart
                        className={`h-5 w-5 ${
                          isWishlisted ? 'fill-terracotta text-terracotta' : ''
                        }`}
                      />
                    </button>
                  </div>

                  <Button
                    variant="secondary"
                    size="lg"
                    disabled={adding || availableStock <= 0}
                    onClick={() => void handleAdd(true)}
                    className="w-full"
                  >
                    Buy Now
                  </Button>
                </>
              <div className="pt-2">
                <ShareArtworkActions
                  title={product.title}
                  priceText={formatINR(displayPrice)}
                  path={`/product/${product.slug}`}
                />
              </div>
            </div>

            {product.productType !== 'digital' && currentImg && (
              <RoomScaleVisualizer
                title={product.title}
                imageUrl={currentImg}
                sizeLabel={activeVariant?.size || product.availableSizes?.[0]}
                orientation={product.orientation}
                isRollerBlind={isRollerBlind}
              />
            )}

            {/* Trust & Delivery Specs */}
            <div className="mt-6 space-y-2.5 rounded-[4px] border border-border bg-white p-4 text-xs text-brown-muted">
              <div className="flex items-center gap-2.5">
                <Truck className="h-4 w-4 shrink-0 text-terracotta" />
                <span>
                  Estimated Delivery: <strong className="text-brown">{product.deliveryEstimateDays}</strong>
                </span>
              </div>
              <div className="flex items-center gap-2.5">
                <ShieldCheck className="h-4 w-4 shrink-0 text-sage" />
                <span>
                  Materials:{' '}
                  <strong className="text-brown">
                    {canvasMaterials.join(', ') || 'Gallery-wrapped canvas'}
                  </strong>
                </span>
              </div>
            </div>

            {/* Long Description */}
            <div className="mt-6 border-t border-border pt-6">
              <h2 className="font-serif text-xl font-medium text-brown">Curatorial Notes</h2>
              <p className="mt-2.5 whitespace-pre-line text-sm leading-relaxed text-brown-muted">
                {displayDescription}
              </p>
            </div>
          </div>
        </div>

        {/* Reviews Section */}
        <section className="mt-16 border-t border-border pt-12">
          <div className="grid gap-10 lg:grid-cols-12">
            <div className="lg:col-span-5">
              <h2 className="font-serif text-3xl font-medium text-brown">Collector Reviews</h2>
              <p className="mt-2 text-sm text-brown-muted">
                Only verified STORY ART patrons who completed a purchase may publish reviews.
              </p>

              {eligibleOrderId ? (
                <form
                  onSubmit={handleReviewSubmit}
                  className="mt-6 space-y-4 rounded-[4px] border border-border bg-white p-5"
                >
                  <h3 className="text-sm font-semibold text-brown">Write a Verified Review</h3>
                  <div className="flex items-center gap-1.5">
                    {[1, 2, 3, 4, 5].map((star) => (
                      <button
                        key={star}
                        type="button"
                        onClick={() => setReviewRating(star)}
                        className="p-0.5"
                      >
                        <Star
                          className={`h-5 w-5 ${
                            star <= reviewRating
                              ? 'fill-terracotta text-terracotta'
                              : 'text-border'
                          }`}
                        />
                      </button>
                    ))}
                  </div>
                  <Input
                    required
                    value={reviewTitle}
                    onChange={(e) => setReviewTitle(e.target.value)}
                    placeholder="Headline (e.g., Stunning oak frame craftsmanship)"
                  />
                  <Textarea
                    required
                    value={reviewComment}
                    onChange={(e) => setReviewComment(e.target.value)}
                    placeholder="Share how this artwork looks in your space..."
                  />
                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-[3px] border border-border bg-ivory px-3 py-1.5 text-xs font-medium text-brown hover:border-brown">
                        <Camera className="h-3.5 w-3.5 text-terracotta" />
                        <span>
                          {uploadingReviewPhoto
                            ? 'Uploading photo...'
                            : `Add Room Photos (${reviewImages.length}/3)`}
                        </span>
                        <input
                          type="file"
                          accept="image/jpeg,image/png,image/webp"
                          multiple
                          disabled={uploadingReviewPhoto || reviewImages.length >= 3}
                          onChange={(e) => void handleReviewPhotoUpload(e)}
                          className="sr-only"
                        />
                      </label>
                      <span className="text-[11px] text-brown-soft">JPG, PNG, WEBP up to 5MB</span>
                    </div>
                    {reviewImages.length > 0 && (
                      <div className="flex flex-wrap gap-2">
                        {reviewImages.map((url, idx) => (
                          <div
                            key={`rev-upload-${idx}`}
                            className="relative h-14 w-14 overflow-hidden rounded-[3px] border border-border bg-ivory"
                          >
                            <SafeImage
                              src={resolveImageUrl(url)}
                              alt={`Uploaded review ${idx + 1}`}
                              className="h-full w-full object-cover"
                            />
                            <button
                              type="button"
                              aria-label="Remove review photo"
                              onClick={() =>
                                setReviewImages((prev) => prev.filter((_, i) => i !== idx))
                              }
                              className="absolute right-0.5 top-0.5 flex h-4 w-4 items-center justify-center rounded-full bg-brown/85 text-white"
                            >
                              <X className="h-2.5 w-2.5" />
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                  <Button type="submit" disabled={submittingReview || uploadingReviewPhoto} size="sm">
                    {submittingReview ? 'Submitting...' : 'Publish Review'}
                  </Button>
                </form>
              ) : (
                <div className="mt-5 rounded-[4px] border border-border bg-champagne/30 p-4 text-xs text-brown-muted">
                  Verified purchase badge is automatically unlocked for your account once this
                  artwork has been purchased and verified.
                </div>
              )}
            </div>

            <div className="space-y-4 lg:col-span-7">
              {reviews.length === 0 ? (
                <p className="rounded-[4px] border border-border bg-white p-6 text-sm text-brown-muted">
                  No collector reviews yet for this piece.
                </p>
              ) : (
                reviews.map((rev) => (
                  <div key={rev._id} className="rounded-[4px] border border-border bg-white p-5">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1">
                        {Array.from({ length: rev.rating }).map((_, i) => (
                          <Star key={i} className="h-3.5 w-3.5 fill-terracotta text-terracotta" />
                        ))}
                      </div>
                      {rev.isVerifiedPurchase && <Badge variant="sage">Verified Collector</Badge>}
                    </div>
                    <h4 className="mt-2 font-serif text-lg font-medium text-brown">{rev.title}</h4>
                    <p className="mt-1 text-sm text-brown-muted">{rev.comment}</p>
                    {rev.images && rev.images.length > 0 && (
                      <div className="mt-3 flex flex-wrap gap-2">
                        {rev.images.map((imgUrl, idx) => (
                          <a
                            key={`${rev._id}-photo-${idx}`}
                            href={resolveImageUrl(imgUrl)}
                            target="_blank"
                            rel="noreferrer"
                            className="block h-16 w-16 overflow-hidden rounded-[3px] border border-border bg-ivory transition-transform hover:scale-105"
                          >
                            <SafeImage
                              src={resolveImageUrl(imgUrl)}
                              alt={`${rev.title} customer review photo ${idx + 1} — ${product.title} by Story Art Studio`}
                              width={128}
                              height={128}
                              loading="lazy"
                              decoding="async"
                              className="h-full w-full object-cover"
                            />
                          </a>
                        ))}
                      </div>
                    )}
                    <p className="mt-3 text-xs text-brown-soft">
                      {rev.user?.name || 'Collector'} ·{' '}
                      {formatDate(rev.createdAt)}
                    </p>
                  </div>
                ))
              )}
            </div>
          </div>
        </section>

        {/* Related & Recently Viewed */}
        {related.length > 0 && (
          <section className="mt-12 border-t border-border pt-8 sm:mt-16 sm:pt-12">
            <h2 className="mb-5 font-serif text-2xl font-medium text-brown sm:mb-8 sm:text-3xl">
              Pair With Curated Works
            </h2>
            <div className="grid grid-cols-2 gap-2.5 sm:gap-6 md:grid-cols-4">
              {related.map((p) => (
                <ProductCard key={p._id} product={p} />
              ))}
            </div>
          </section>
        )}

        {recentlyViewed.filter((r) => r._id !== product._id).length > 0 && (
          <section className="mt-10 border-t border-border pt-8 sm:mt-14 sm:pt-10">
            <h2 className="mb-4 font-serif text-xl font-medium text-brown sm:mb-6 sm:text-2xl">
              Recently Viewed
            </h2>
            <div className="grid grid-cols-2 gap-2.5 sm:gap-6 md:grid-cols-4">
              {recentlyViewed
                .filter((r) => r._id !== product._id)
                .slice(0, 4)
                .map((p) => (
                  <ProductCard key={p._id} product={p} />
                ))}
            </div>
          </section>
        )}
      </div>

      {/* Mobile & Tablet Sticky Add to Bag Bar */}
      {product.productType !== 'customizable' && (
        <div className="safe-pb fixed inset-x-0 bottom-0 z-40 flex items-center justify-between gap-3 border-t border-border bg-white/95 px-4 pt-3 backdrop-blur-md lg:hidden">
          <div className="min-w-0 flex-1">
            <div className="truncate text-xs text-brown-muted">{product.title}</div>
            <div className="text-base font-semibold tabular-nums text-brown">
              {formatINR(displayPrice)}
            </div>
          </div>
          <Button
            onClick={() => void handleAdd(false)}
            disabled={adding || availableStock <= 0}
            size="md"
            className="shrink-0"
          >
            {availableStock <= 0 ? 'Sold Out' : adding ? 'Adding...' : 'Add to Bag'}
          </Button>
        </div>
      )}
    </div>
  );
}
