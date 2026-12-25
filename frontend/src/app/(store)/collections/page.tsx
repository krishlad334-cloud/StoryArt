import React from 'react';
import { cookies } from 'next/headers';
import { CollectionsClient } from '@/components/collections/CollectionsClient';
import { API_BASE_URL, SESSION_ACCESS_COOKIE } from '@/lib/api';
import { Category } from '@/types';

export const dynamic = 'force-dynamic';

async function getCategories(): Promise<Category[]> {
  try {
    const cookieStore = await cookies();
    const token =
      cookieStore.get(SESSION_ACCESS_COOKIE)?.value || cookieStore.get('accessToken')?.value;
    if (!token) {
      return [];
    }
    const res = await fetch(`${API_BASE_URL}/categories`, {
      cache: 'no-store',
      headers: {
        Authorization: `Bearer ${token}`,
      },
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
