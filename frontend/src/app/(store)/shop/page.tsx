'use client';

import React, { Suspense, useEffect, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { AnimatePresence, motion } from 'framer-motion';
import { SlidersHorizontal, X, Search, RotateCcw } from 'lucide-react';
import { ProductCard } from '@/components/shop/ProductCard';
import { GallerySelect } from '@/components/ui/GallerySelect';
import { StoryArtLoader } from '@/components/ui/StoryArtLoader';
import { Button, Skeleton } from '@/components/ui/primitives';
import { apiFetch } from '@/lib/api';
import { getCanvasCategoryLabel } from '@/lib/utils';
import { Category, Product } from '@/types';

const SIZES = ['12x16 in', '18x24 in', '24x30 in', '24x36 in', '30x40 in', '36x60 in', '48x72 in', '60x84 in'];
const MATERIALS = [
  'Cotton Canvas',
  'Belgian Linen Canvas',
  'Gallery-wrapped canvas',
  'Blackout Coated Canvas Fabric',
  'Light-Filtering Linen Canvas',
];
const COLORS = [
  'Terracotta',
  'Sage Green',
  'Deep Forest',
  'Warm Ivory',
  'Sienna',
  'Ochre',
  'Cerulean',
  'Travertine',
  'Espresso',
  'Charcoal',
  'Olive',
];
const ORIENTATIONS = ['portrait', 'landscape', 'square', 'panoramic'];

function ShopContent() {
  const router = useRouter();
  const searchParams = useSearchParams();

  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);

  // Filter states synchronized with URL search params
  const [search, setSearch] = useState(searchParams.get('search') || '');
  const [debouncedSearch, setDebouncedSearch] = useState(searchParams.get('search') || '');
  const [category, setCategory] = useState(searchParams.get('category') || '');
  const [orientation, setOrientation] = useState(searchParams.get('orientation') || '');
  const [size, setSize] = useState(searchParams.get('size') || '');
  const [material, setMaterial] = useState(searchParams.get('material') || '');
  const [color, setColor] = useState(searchParams.get('color') || '');
  const [minPrice, setMinPrice] = useState(searchParams.get('minPrice') || '');
  const [maxPrice, setMaxPrice] = useState(searchParams.get('maxPrice') || '');
  const [inStock, setInStock] = useState(searchParams.get('inStock') === 'true');
  const [limitedEdition, setLimitedEdition] = useState(searchParams.get('limitedEdition') === 'true');
  const [sort, setSort] = useState(searchParams.get('sort') || 'newest');
  const [page, setPage] = useState(Number(searchParams.get('page') || 1));

  const activeFilterCount = [
    category,
    orientation,
    size,
    material,
    color,
    minPrice,
    maxPrice,
    inStock ? 'inStock' : '',
    limitedEdition ? 'limited' : '',
  ].filter(Boolean).length;

  useEffect(() => {
    apiFetch<Category[]>('/categories')
      .then((res) => setCategories(res.data))
      .catch(() => undefined);
  }, []);

  useEffect(() => {
    const paramSearch = searchParams.get('search') || '';
    setCategory(searchParams.get('category') || '');
    setOrientation(searchParams.get('orientation') || '');
    setSearch(paramSearch);
    setDebouncedSearch(paramSearch);
    setSort(searchParams.get('sort') || 'newest');
    setLimitedEdition(searchParams.get('limitedEdition') === 'true');
    setPage(Number(searchParams.get('page') || 1));
  }, [searchParams]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedSearch(search);
    }, 220);
    return () => window.clearTimeout(timer);
  }, [search]);

  useEffect(() => {
    const controller = new AbortController();
    let active = true;

    const fetchProducts = async () => {
      setLoading(true);
      const params = new URLSearchParams();
      if (debouncedSearch.trim()) params.set('search', debouncedSearch.trim());
      if (category) params.set('category', category);
      if (orientation) params.set('orientation', orientation);
      if (size) params.set('size', size);
      if (material) params.set('material', material);
      if (color) params.set('color', color);
      if (minPrice) params.set('minPrice', minPrice);
      if (maxPrice) params.set('maxPrice', maxPrice);
      if (inStock) params.set('inStock', 'true');
      if (limitedEdition) params.set('limitedEdition', 'true');
      if (sort) params.set('sort', sort);
      params.set('page', String(page));
      params.set('limit', '12');

      try {
        const res = await apiFetch<Product[]>(`/products?${params.toString()}`, {
          signal: controller.signal,
        });
        if (!active) return;
        setProducts(res.data);
        setTotal(res.meta?.total || res.data.length);
        setTotalPages(res.meta?.totalPages || 1);
      } catch (err) {
        const isAbort =
          typeof DOMException !== 'undefined' &&
          err instanceof DOMException &&
          err.name === 'AbortError';
        const isApiTimeoutCode =
          typeof err === 'object' &&
          err !== null &&
          'code' in err &&
          (err as { code?: string }).code === 'REQUEST_TIMEOUT';
        if (active && !isAbort && !isApiTimeoutCode) {
          setProducts([]);
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    };
    void fetchProducts();

    return () => {
      active = false;
      controller.abort();
    };
  }, [
    debouncedSearch,
    category,
    orientation,
    size,
    material,
    color,
    minPrice,
    maxPrice,
    inStock,
    limitedEdition,
    sort,
    page,
  ]);

  const resetFilters = () => {
    setSearch('');
    setDebouncedSearch('');
    setCategory('');
    setOrientation('');
    setSize('');
    setMaterial('');
    setColor('');
    setMinPrice('');
    setMaxPrice('');
    setInStock(false);
    setLimitedEdition(false);
    setSort('newest');
    setPage(1);
    router.push('/shop');
  };

  const FiltersPanel = () => (
    <div className="space-y-6">
      <div className="flex items-center justify-between border-b border-border pb-3">
        <h2 className="font-serif text-xl font-medium text-brown">Curate Filters</h2>
        <button
          type="button"
          onClick={resetFilters}
          className="inline-flex items-center gap-1 text-xs font-medium text-brown-muted hover:text-terracotta"
        >
          <RotateCcw className="h-3 w-3" /> Reset
        </button>
      </div>

      {/* Categories */}
      <div>
        <h3 className="text-xs font-semibold uppercase tracking-wider text-brown">Category</h3>
        <div className="mt-2.5 space-y-1.5 max-h-60 overflow-y-auto pr-1">
          <button
            type="button"
            onClick={() => {
              setCategory('');
              setPage(1);
            }}
            className={`block w-full rounded-[2px] px-2.5 py-1.5 text-left text-xs transition-colors ${
              !category ? 'bg-champagne font-semibold text-brown' : 'text-brown-muted hover:bg-ivory'
            }`}
          >
            All Canvas Art
          </button>
          {categories.map((cat) => (
            <button
              key={cat._id}
              type="button"
              onClick={() => {
                setCategory(cat.slug);
                setPage(1);
              }}
              className={`block w-full rounded-[2px] px-2.5 py-1.5 text-left text-xs transition-colors ${
                category === cat.slug
                  ? 'bg-champagne font-semibold text-brown'
                  : 'text-brown-muted hover:bg-ivory'
              }`}
            >
              {getCanvasCategoryLabel(cat.slug, cat.name)}
            </button>
          ))}
        </div>
      </div>

      {/* Price Range */}
      <div>
        <h3 className="text-xs font-semibold uppercase tracking-wider text-brown">Price Range (₹)</h3>
        <div className="mt-2.5 grid grid-cols-2 gap-2">
          <input
            type="number"
            placeholder="Min"
            value={minPrice}
            onChange={(e) => {
              setMinPrice(e.target.value);
              setPage(1);
            }}
            className="h-9 rounded-[3px] border border-border bg-white px-2.5 text-xs text-brown"
          />
          <input
            type="number"
            placeholder="Max"
            value={maxPrice}
            onChange={(e) => {
              setMaxPrice(e.target.value);
              setPage(1);
            }}
            className="h-9 rounded-[3px] border border-border bg-white px-2.5 text-xs text-brown"
          />
        </div>
      </div>

      {/* Size */}
      <div>
        <h3 className="text-xs font-semibold uppercase tracking-wider text-brown">Size</h3>
        <GallerySelect
          size="sm"
          value={size}
          onChange={(val) => {
            setSize(val);
            setPage(1);
          }}
          ariaLabel="Filter by size"
          className="mt-2"
          options={[
            { value: '', label: 'All Sizes' },
            ...SIZES.map((s) => ({ value: s, label: s })),
          ]}
        />
      </div>

      {/* Material */}
      <div>
        <h3 className="text-xs font-semibold uppercase tracking-wider text-brown">Material</h3>
        <GallerySelect
          size="sm"
          value={material}
          onChange={(val) => {
            setMaterial(val);
            setPage(1);
          }}
          ariaLabel="Filter by material"
          className="mt-2"
          options={[
            { value: '', label: 'All Materials' },
            ...MATERIALS.map((m) => ({ value: m, label: m })),
          ]}
        />
      </div>

      {/* Color */}
      <div>
        <h3 className="text-xs font-semibold uppercase tracking-wider text-brown">Finish / Palette</h3>
        <GallerySelect
          size="sm"
          value={color}
          onChange={(val) => {
            setColor(val);
            setPage(1);
          }}
          ariaLabel="Filter by finish or palette"
          className="mt-2"
          options={[
            { value: '', label: 'All Colors' },
            ...COLORS.map((c) => ({ value: c, label: c })),
          ]}
        />
      </div>

      {/* Orientation */}
      <div>
        <h3 className="text-xs font-semibold uppercase tracking-wider text-brown">Orientation</h3>
        <div className="mt-2 flex flex-wrap gap-1.5">
          <button
            type="button"
            onClick={() => {
              setOrientation('');
              setPage(1);
            }}
            className={`rounded-[2px] border px-2.5 py-1 text-xs capitalize ${
              !orientation ? 'border-brown bg-champagne font-medium' : 'border-border bg-white'
            }`}
          >
            All
          </button>
          {ORIENTATIONS.map((o) => (
            <button
              key={o}
              type="button"
              onClick={() => {
                setOrientation(o);
                setPage(1);
              }}
              className={`rounded-[2px] border px-2.5 py-1 text-xs capitalize ${
                orientation === o ? 'border-brown bg-champagne font-medium' : 'border-border bg-white'
              }`}
            >
              {o}
            </button>
          ))}
        </div>
      </div>

      {/* Toggles */}
      <div className="space-y-2 border-t border-border pt-4">
        <label className="flex cursor-pointer items-center gap-2 text-xs text-brown">
          <input
            type="checkbox"
            checked={inStock}
            onChange={(e) => {
              setInStock(e.target.checked);
              setPage(1);
            }}
            className="accent-brown"
          />
          In Stock / Ready Now Only
        </label>
        <label className="flex cursor-pointer items-center gap-2 text-xs text-brown">
          <input
            type="checkbox"
            checked={limitedEdition}
            onChange={(e) => {
              setLimitedEdition(e.target.checked);
              setPage(1);
            }}
            className="accent-brown"
          />
          Limited Edition Works Only
        </label>
      </div>
    </div>
  );

  const isRollerBlindsCategory = category === 'roller-blinds';

  return (
    <div className="gallery-container py-6 sm:py-14">
      <div className="border-b border-border pb-5 sm:pb-8">
        <p className="text-[10.5px] font-semibold uppercase tracking-[0.22em] text-terracotta sm:text-xs sm:tracking-[0.25em]">
          {isRollerBlindsCategory
            ? 'The Story Art Window Architecture Collection'
            : 'The Story Art Canvas Collection'}
        </p>
        <h1 className="mt-1.5 font-serif text-3xl font-medium text-brown sm:mt-2 sm:text-5xl">
          {isRollerBlindsCategory ? 'Designer Printed Roller Blinds' : 'Canvas Art for Every Room'}
        </h1>
        <p className="mt-1.5 max-w-2xl text-xs text-brown-muted sm:mt-2 sm:text-base">
          {isRollerBlindsCategory
            ? 'Architectural blackout and light-filtering canvas window blinds printed in botanical, Bauhaus, and heirloom motifs with weighted aluminum rails and chain-pull hardware.'
            : 'Find your favourite colours, textures, and subjects in unframed, gallery-wrapped canvas art, available in a range of sizes.'}
        </p>
      </div>

      {/* Top Toolbar */}
      <div className="my-6 flex flex-col gap-3.5 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
        <div className="flex flex-1 items-center gap-2.5 sm:gap-3">
          <button
            type="button"
            onClick={() => setMobileFiltersOpen(true)}
            className="inline-flex h-11 shrink-0 items-center gap-2 rounded-[3px] border border-border bg-white px-3.5 text-xs font-semibold uppercase tracking-wider text-brown lg:hidden"
          >
            <SlidersHorizontal className="h-4 w-4" />
            <span>Filters{activeFilterCount > 0 ? ` (${activeFilterCount})` : ''}</span>
          </button>

          <div className="relative min-w-0 flex-1 max-w-md">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-brown-muted" />
            <input
              type="text"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Search canvas art, colours, subjects..."
              className="h-11 w-full rounded-[3px] border border-border bg-white pl-9 pr-3 text-sm text-brown placeholder:text-brown-soft focus:border-brown focus:outline-none"
            />
          </div>
        </div>

        <div className="flex items-center justify-between gap-4 sm:justify-end">
          <span className="text-xs text-brown-muted">
            Showing <strong className="text-brown">{products.length}</strong> of {total} works
          </span>
          <GallerySelect
            value={sort}
            onChange={(val) => {
              setSort(val);
              setPage(1);
            }}
            ariaLabel="Sort products"
            className="w-44 sm:w-48"
            triggerClassName="text-xs font-medium"
            options={[
              { value: 'newest', label: 'Sort: Newest' },
              { value: 'bestselling', label: 'Sort: Best-Selling' },
              { value: 'popularity', label: 'Sort: Popularity' },
              { value: 'price_asc', label: 'Price: Low to High' },
              { value: 'price_desc', label: 'Price: High to Low' },
            ]}
          />
        </div>
      </div>

      {/* Mobile & Tablet Native App Quick Category Pill Strip */}
      <div className="mb-5 -mx-1 flex gap-2 overflow-x-auto px-1 pb-1 no-scrollbar lg:hidden">
        <button
          type="button"
          onClick={() => {
            setCategory('');
            setPage(1);
          }}
          className={`shrink-0 whitespace-nowrap rounded-full border px-3.5 py-2 text-xs font-medium transition-colors ${
            category === ''
              ? 'border-brown bg-brown text-white'
              : 'border-border bg-white text-brown hover:bg-champagne/40'
          }`}
        >
          All Works
        </button>
        {categories.map((cat) => (
          <button
            key={cat._id}
            type="button"
            onClick={() => {
              setCategory(cat.slug);
              setPage(1);
            }}
            className={`shrink-0 whitespace-nowrap rounded-full border px-3.5 py-2 text-xs font-medium transition-colors ${
              category === cat.slug
                ? 'border-brown bg-brown text-white'
                : 'border-border bg-white text-brown hover:bg-champagne/40'
            }`}
          >
            {getCanvasCategoryLabel(cat.slug, cat.name)}
          </button>
        ))}
      </div>

      {/* Main Split */}
      <div className="grid gap-8 lg:grid-cols-12">
        <aside className="hidden lg:col-span-3 lg:block 2xl:col-span-2">
          <div className="sticky top-28 rounded-[4px] border border-border bg-white p-5 shadow-card 2xl:p-6">
            <FiltersPanel />
          </div>
        </aside>

        <div className="lg:col-span-9 2xl:col-span-10">
          {loading ? (
            <div className="grid grid-cols-2 gap-2.5 sm:gap-5 md:grid-cols-3 xl:grid-cols-4">
              {Array.from({ length: 6 }).map((_, i) => (
                <div key={i} className="space-y-2.5 rounded-[4px] border border-border bg-white p-2 sm:space-y-3 sm:p-3">
                  <Skeleton className="aspect-[4/5] w-full" />
                  <Skeleton className="h-4 w-3/4" />
                  <Skeleton className="h-4 w-1/3" />
                </div>
              ))}
            </div>
          ) : products.length === 0 ? (
            <div className="rounded-[4px] border border-border bg-white px-6 py-16 text-center">
              <p className="font-serif text-2xl text-brown">No matching artworks found</p>
              <p className="mt-2 text-sm text-brown-muted">
                Try clearing a filter or browse all of our canvas art.
              </p>
              <Button onClick={resetFilters} variant="outline" className="mt-6">
                Reset All Filters
              </Button>
            </div>
          ) : (
            <>
              <div className="grid grid-cols-2 gap-2.5 sm:gap-5 md:grid-cols-3 xl:grid-cols-4">
                {products.map((product) => (
                  <ProductCard key={product._id} product={product} />
                ))}
              </div>

              {totalPages > 1 && (
                <div className="mt-10 flex items-center justify-center gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={page <= 1}
                    onClick={() => setPage((p) => p - 1)}
                  >
                    Previous
                  </Button>
                  <span className="px-3 text-xs text-brown-muted">
                    Page {page} of {totalPages}
                  </span>
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={page >= totalPages}
                    onClick={() => setPage((p) => p + 1)}
                  >
                    Next
                  </Button>
                </div>
              )}
            </>
          )}
        </div>
      </div>

      {/* Mobile Filter Drawer */}
      <AnimatePresence>
        {mobileFiltersOpen && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setMobileFiltersOpen(false)}
              className="fixed inset-0 z-[70] bg-brown/35 lg:hidden"
            />
            <motion.div
              initial={{ y: '100%' }}
              animate={{ y: 0 }}
              exit={{ y: '100%' }}
              transition={{ type: 'spring', damping: 28, stiffness: 280 }}
              className="safe-pb fixed inset-x-0 bottom-0 z-[75] max-h-[85vh] overflow-y-auto rounded-t-[8px] border-t border-border bg-white px-5 pt-5 shadow-elevated sm:px-6 sm:pt-6 lg:hidden"
            >
              <div className="mb-4 flex items-center justify-between">
                <span className="font-serif text-xl text-brown">Filter Artworks</span>
                <button
                  type="button"
                  onClick={() => setMobileFiltersOpen(false)}
                  aria-label="Close filters"
                >
                  <X className="h-5 w-5 text-brown" />
                </button>
              </div>
              <FiltersPanel />
              <Button className="mt-6 w-full" onClick={() => setMobileFiltersOpen(false)}>
                View {total} Results
              </Button>
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </div>
  );
}

export default function ShopPage() {
  return (
    <Suspense
      fallback={
        <StoryArtLoader
          fullScreen
          label="Loading Gallery Catalog..."
          sublabel="Fetching canvas artworks and printed roller blinds"
        />
      }
    >
      <ShopContent />
    </Suspense>
  );
}
