import type { Metadata } from 'next';
import React from 'react';
import { CollectionsClient } from '@/components/collections/CollectionsClient';
import { API_BASE_URL } from '@/lib/api';
import { BRAND_INFO } from '@/lib/siteConfig';
import { Category } from '@/types';

export const revalidate = 60;

export const metadata: Metadata = {
  title: 'Canvas Art Collections',
  description:
    'Explore Story Art Studio canvas collections across abstract, spiritual, botanical, landscape, and modern wall art categories.',
  alternates: {
    canonical: '/collections',
  },
  openGraph: {
    title: `Canvas Art Collections | ${BRAND_INFO.studioName}`,
    description: 'Browse curated canvas wall art collections for modern homes.',
    url: '/collections',
  },
};

async function getCategories(): Promise<Category[]> {
  try {
    const res = await fetch(`${API_BASE_URL}/categories`, {
      next: { revalidate: 60 },
      signal: AbortSignal.timeout(4000),
    });
    if (res.ok) {
      const json = (await res.json()) as { data?: Category[] };
      return json.data || [];
    }
  } catch {
    // Client component automatically retries if SSR timed out during backend wakeup
  }
  return [];
}

export default async function CollectionsPage() {
  const categories = await getCategories();

  return (
    <div className="gallery-container py-12 sm:py-16">
      <div className="max-w-2xl border-b border-border pb-8">
        <p className="text-xs font-semibold uppercase tracking-[0.25em] text-terracotta">
          Canvas Art, Curated
        </p>
        <h1 className="mt-2 font-serif text-4xl font-medium text-brown sm:text-5xl">
          Canvas Collections
        </h1>
        <p className="mt-3 text-base text-brown-muted">
          Explore unframed canvas art by style, colour, and subject. Every collection is made for
          walls that feel like your own.
        </p>
      </div>

      <CollectionsClient initialCategories={categories} />
    </div>
  );
}
