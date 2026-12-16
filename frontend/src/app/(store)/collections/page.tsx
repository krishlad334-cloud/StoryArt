import React from 'react';
import { CollectionsClient } from '@/components/collections/CollectionsClient';
import { API_BASE_URL } from '@/lib/api';
import { Category } from '@/types';

async function getCategories(): Promise<Category[]> {
  try {
    const res = await fetch(`${API_BASE_URL}/categories`, {
      cache: 'no-store',
      signal: AbortSignal.timeout(4000),
    });
    if (res.ok) {
      const json = (await res.json()) as { data?: Category[] };
      return json.data || [];
    }
  } catch {
    // Client component automatically retries if SSR timed out during Render wakeup
  }
  return [];
}

export default async function CollectionsPage() {
  const categories = await getCategories();

  return (
    <div className="gallery-container py-12 sm:py-16">
      <div className="max-w-2xl border-b border-border pb-8">
        <p className="text-xs font-semibold uppercase tracking-[0.25em] text-terracotta">
          Curated Mediums &amp; Themes
        </p>
        <h1 className="mt-2 font-serif text-4xl font-medium text-brown sm:text-5xl">
          Gallery Collections
        </h1>
        <p className="mt-3 text-base text-brown-muted">
          From solid timber picture frames and brushed metal profiles to museum-grade canvases and
          instant digital print masters.
        </p>
      </div>

      <CollectionsClient initialCategories={categories} />
    </div>
  );
}
