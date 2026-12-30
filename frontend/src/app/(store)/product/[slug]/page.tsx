import type { Metadata } from 'next';
import React from 'react';
import { ProductDetailClient, ProductReviewRecord } from '@/components/shop/ProductDetailClient';
import { API_BASE_URL } from '@/lib/api';
import { BRAND_INFO, getSiteUrl } from '@/lib/siteConfig';
import { getCanvasArtworkImageUrl, resolveProductPrice } from '@/lib/utils';
import { Product } from '@/types';

export const revalidate = 60;

async function fetchProductDetail(slug: string): Promise<{
  product: Product | null;
  reviews: ProductReviewRecord[];
  related: Product[];
}> {
  try {
    const [prodRes, relRes] = await Promise.allSettled([
      fetch(`${API_BASE_URL}/products/${encodeURIComponent(slug)}`, {
        next: { revalidate: 60 },
        signal: AbortSignal.timeout(4000),
      }),
      fetch(`${API_BASE_URL}/products/${encodeURIComponent(slug)}/related`, {
        next: { revalidate: 60 },
        signal: AbortSignal.timeout(4000),
      }),
    ]);

    let product: Product | null = null;
    let reviews: ProductReviewRecord[] = [];
    if (prodRes.status === 'fulfilled' && prodRes.value.ok) {
      const json = (await prodRes.value.json()) as {
        data?: {
          product: Product;
          reviews?: ProductReviewRecord[];
          digitalMetadata?: Product['digitalAsset'];
        };
      };
      if (json.data?.product) {
        product = {
          ...json.data.product,
          digitalAsset: json.data.digitalMetadata || json.data.product.digitalAsset,
        };
        reviews = json.data.reviews || [];
      }
    }

    let related: Product[] = [];
    if (relRes.status === 'fulfilled' && relRes.value.ok) {
      const json = (await relRes.value.json()) as { data?: Product[] };
      related = json.data || [];
    }

    return { product, reviews, related };
  } catch {
    return { product: null, reviews: [], related: [] };
  }
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const { product } = await fetchProductDetail(slug);
  const siteUrl = getSiteUrl();

  if (!product) {
    return {
      title: 'Canvas Artwork | Story Art Studio',
      description: BRAND_INFO.description,
      alternates: { canonical: `/product/${slug}` },
    };
  }

  const primaryVariant = product.variants?.[0];
  const { sellingPrice } = primaryVariant
    ? resolveProductPrice(primaryVariant.price, primaryVariant.discountPrice)
    : resolveProductPrice(product.basePrice, product.discountPrice);
  const rawImg = getCanvasArtworkImageUrl(product.slug, product.images?.[0]?.url);
  const absImg = rawImg.startsWith('http')
    ? rawImg
    : `${siteUrl}${rawImg.startsWith('/') ? '' : '/'}${rawImg}`;

  const title = product.seo?.title || `${product.title} — ₹${sellingPrice.toLocaleString('en-IN')}`;
  const description =
    product.seo?.description ||
    product.shortDescription ||
    `${product.title} curated by Story Art Studio. Unframed gallery-wrapped canvas artwork with Pan-India insured delivery.`;

  return {
    title,
    description,
    alternates: { canonical: `/product/${product.slug}` },
    openGraph: {
      type: 'website',
      url: `${siteUrl}/product/${product.slug}`,
      title,
      description,
      siteName: BRAND_INFO.studioName,
      images: [{ url: absImg, alt: product.title }],
    },
    twitter: {
      card: 'summary_large_image',
      title,
      description,
      images: [absImg],
    },
  };
}

export default async function ProductDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const { product, reviews, related } = await fetchProductDetail(slug);

  return (
    <ProductDetailClient
      initialSlug={slug}
      initialProduct={product}
      initialReviews={reviews}
      initialRelated={related}
    />
  );
}
