import type { Metadata } from 'next';
import React from 'react';
import { HomepageClient, HomepagePayload } from '@/components/home/HomepageClient';
import { API_BASE_URL } from '@/lib/api';
import {
  BRAND_INFO,
  buildFaqJsonLd,
  buildOrganizationJsonLd,
  buildWebsiteJsonLd,
  getSiteUrl,
} from '@/lib/siteConfig';
import { resolveImageUrl } from '@/lib/utils';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: {
    absolute: 'Story Art Studio (STORY ART) — Canvas Art & Designer Roller Blinds',
  },
  description: BRAND_INFO.description,
  alternates: {
    canonical: '/',
  },
};

async function getHomepageData(): Promise<HomepagePayload> {
  try {
    const res = await fetch(`${API_BASE_URL}/homepage`, {
      cache: 'no-store',
      signal: AbortSignal.timeout(4000),
    });
    if (res.ok) {
      const json = (await res.json()) as { data?: HomepagePayload };
      if (json.data) return json.data;
    }
  } catch {
    // Fallback to empty payload while client syncs with backend
  }
  return {
    sections: [],
    categories: [],
    featured: [],
    bestsellers: [],
    newArrivals: [],
    limitedEdition: [],
    canvasCollection: [],
    liveAuctions: [],
  };
}

function buildCatalogItemListJsonLd(siteUrl: string, initialData: HomepagePayload) {
  const showcased = [
    ...initialData.bestsellers.slice(0, 4),
    ...initialData.newArrivals.slice(0, 4),
    ...(initialData.rollerBlinds || []).slice(0, 4),
  ];
  const seen = new Set<string>();
  const uniqueItems = showcased.filter((item) => {
    if (!item?.slug || seen.has(item.slug)) return false;
    seen.add(item.slug);
    return true;
  });

  if (uniqueItems.length === 0) return null;

  return {
    '@context': 'https://schema.org',
    '@type': 'ItemList',
    name: 'Story Art Studio Featured Canvas Artworks & Printed Roller Blinds',
    itemListElement: uniqueItems.slice(0, 8).map((item, idx) => {
      const img = resolveImageUrl(item.images?.[0]?.url, item.slug);
      const absoluteImg = img.startsWith('http') ? img : `${siteUrl}${img.startsWith('/') ? '' : '/'}${img}`;
      return {
        '@type': 'ListItem',
        position: idx + 1,
        url: `${siteUrl}/product/${item.slug}`,
        name: item.title,
        image: absoluteImg,
      };
    }),
  };
}

export default async function HomePage() {
  const initialData = await getHomepageData();
  const siteUrl = getSiteUrl();
  const orgJsonLd = buildOrganizationJsonLd(siteUrl);
  const webJsonLd = buildWebsiteJsonLd(siteUrl);
  const faqJsonLd = buildFaqJsonLd();
  const catalogListJsonLd = buildCatalogItemListJsonLd(siteUrl, initialData);
  const graphs = [orgJsonLd, webJsonLd, faqJsonLd, ...(catalogListJsonLd ? [catalogListJsonLd] : [])];

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(graphs).replace(/</g, '\\u003c'),
        }}
      />
      <HomepageClient initialData={initialData} />
    </>
  );
}
