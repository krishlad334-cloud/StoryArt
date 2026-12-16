import React from 'react';
import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import { API_BASE_URL } from '@/lib/api';
import { resolveImageUrl } from '@/lib/utils';
import { Category } from '@/types';

async function getCategories(): Promise<Category[]> {
  try {
    const res = await fetch(`${API_BASE_URL}/categories`, { cache: 'no-store' });
    if (res.ok) {
      const json = (await res.json()) as { data?: Category[] };
      return json.data || [];
    }
  } catch {
    // Fallback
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

      <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
        {categories.map((cat) => (
          <Link
            key={cat._id}
            href={`/shop?category=${cat.slug}`}
            className="group flex flex-col overflow-hidden rounded-[4px] border border-border bg-white shadow-card transition-all hover:-translate-y-1 hover:shadow-elevated"
          >
            <div className="aspect-[4/3] overflow-hidden bg-champagne/30">
              <img
                src={resolveImageUrl(cat.image)}
                alt={cat.name}
                className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-105"
              />
            </div>
            <div className="flex flex-1 flex-col p-6">
              <h2 className="font-serif text-2xl font-medium text-brown group-hover:text-terracotta">
                {cat.name}
              </h2>
              <p className="mt-2 flex-1 text-sm text-brown-muted">
                {cat.description || 'Explore curated artworks and museum frames in this series.'}
              </p>
              <span className="mt-5 inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-brown">
                Browse Collection <ArrowRight className="h-3.5 w-3.5" />
              </span>
            </div>
          </Link>
        ))}
      </div>
    </div>
  );
}
