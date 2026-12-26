'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import { SafeImage } from '@/components/ui/SafeImage';
import { apiFetch } from '@/lib/api';
import {
  getCanvasCategoryDescription,
  getCanvasCategoryImageUrl,
  getCanvasCategoryLabel,
} from '@/lib/utils';
import { Category } from '@/types';

export function CollectionsClient({ initialCategories }: { initialCategories: Category[] }) {
  const [categories, setCategories] = useState<Category[]>(initialCategories);
  const [loading, setLoading] = useState(initialCategories.length === 0);

  useEffect(() => {
    let active = true;
    let timerId: ReturnType<typeof setTimeout> | null = null;

    const load = async (attempt = 0) => {
      try {
        const res = await apiFetch<Category[]>('/categories');
        if (active && res.data) {
          setCategories(res.data);
          setLoading(false);
        }
      } catch {
        if (active && attempt < 3) {
          timerId = setTimeout(() => void load(attempt + 1), 2500);
        } else if (active) {
          setLoading(false);
        }
      }
    };

    if (initialCategories.length === 0) {
      void load();
    }
    return () => {
      active = false;
      if (timerId) clearTimeout(timerId);
    };
  }, [initialCategories.length]);

  if (loading && categories.length === 0) {
    return (
      <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">
        {Array.from({ length: 6 }).map((_, i) => (
          <div key={i} className="h-80 animate-pulse rounded-[4px] border border-border bg-champagne/30" />
        ))}
      </div>
    );
  }

  return (
    <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">
      {categories.map((cat) => (
        <Link
          key={cat._id}
          href={`/shop?category=${cat.slug}`}
          className="group flex flex-col overflow-hidden rounded-[4px] border border-border bg-white shadow-card transition-all hover:-translate-y-1 hover:shadow-elevated"
        >
          <div className="aspect-[4/3] overflow-hidden bg-champagne/30">
            <SafeImage
              src={getCanvasCategoryImageUrl(cat.slug, cat.image)}
              fallbackSeed={cat.slug || cat.name}
              alt={`${getCanvasCategoryLabel(cat.slug, cat.name)} collection — Story Art Studio`}
              width={800}
              height={600}
              loading="lazy"
              decoding="async"
              className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-105"
            />
          </div>
          <div className="flex flex-1 flex-col p-6">
            <h2 className="font-serif text-2xl font-medium text-brown group-hover:text-terracotta">
              {getCanvasCategoryLabel(cat.slug, cat.name)}
            </h2>
            <p className="mt-2 flex-1 text-sm text-brown-muted">
              {getCanvasCategoryDescription(cat.slug, cat.description)}
            </p>
            <span className="mt-5 inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-brown">
              Shop Collection <ArrowRight className="h-3.5 w-3.5" />
            </span>
          </div>
        </Link>
      ))}
    </div>
  );
}
