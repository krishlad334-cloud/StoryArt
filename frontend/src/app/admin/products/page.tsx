'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { Plus, Search, Upload, Archive, Edit2, X } from 'lucide-react';
import { Badge, Button, Input, Textarea } from '@/components/ui/primitives';
import { ApiClientError, apiFetch } from '@/lib/api';
import { formatINR, getCanvasArtworkImageUrl } from '@/lib/utils';
import { useStoryArtStore } from '@/store/useStore';
import { Category, Product } from '@/types';

const CANVAS_SIZE_OPTIONS = ['12x16 in', '18x24 in', '24x30 in', '24x36 in', '30x40 in'];

export default function AdminProductsPage() {
  const [products, setProducts] = useState<Product[]>([]);
  const [editingVariants, setEditingVariants] = useState<Product['variants']>([]);
  const [editingImages, setEditingImages] = useState<Product['images']>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [search, setSearch] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);

  const [form, setForm] = useState({
    title: '',
    shortDescription: '',
    description: '',
    productType: 'physical' as 'physical' | 'digital' | 'customizable',
    category: '',
    basePrice: 4990,
    discountPrice: '',
    sku: '',
    imageUrl: '/images/canvas-art/abstract-earth.svg',
    variantLabel: '18×24 in · Gallery Wrap',
    variantSize: '18x24 in',
    variantColor: 'Warm Ivory',
    variantMaterial: 'Gallery-wrapped canvas',
    variantStock: 15,
    isFeatured: false,
    isBestseller: false,
    isNewArrival: true,
    isLimitedEdition: false,
    status: 'published' as 'draft' | 'published' | 'archived',
  });

  const pushToast = useStoryArtStore((s) => s.pushToast);

  const loadData = useCallback(() => {
    const params = new URLSearchParams({ canvasOnly: 'true', limit: '50' });
    if (search) params.set('search', search);
    apiFetch<Product[]>(`/admin/products?${params.toString()}`).then((res) => setProducts(res.data));
  }, [search]);

  useEffect(() => {
    loadData();
    apiFetch<Category[]>('/admin/categories?canvasOnly=true').then((res) => {
      setCategories(res.data);
      if (res.data[0]) {
        setForm((f) => (f.category ? f : { ...f, category: res.data[0]._id }));
      }
    });
  }, [loadData]);

  const openCreate = () => {
    setEditingId(null);
    setEditingVariants([]);
    setEditingImages([]);
    setForm({
      title: '',
      shortDescription: '',
      description: '',
      productType: 'physical',
      category: categories[0]?._id || '',
      basePrice: 4990,
      discountPrice: '',
      sku: `SA-${Date.now().toString().slice(-5)}`,
      imageUrl: '/images/canvas-art/abstract-earth.svg',
      variantLabel: '18×24 in · Gallery Wrap',
      variantSize: '18x24 in',
      variantColor: 'Warm Ivory',
      variantMaterial: 'Gallery-wrapped canvas',
      variantStock: 15,
      isFeatured: false,
      isBestseller: false,
      isNewArrival: true,
      isLimitedEdition: false,
      status: 'published',
    });
    setModalOpen(true);
  };

  const openEdit = (p: Product) => {
    setEditingId(p._id);
    setEditingVariants(p.variants);
    setEditingImages(p.images);
    const v = p.variants[0];
    const categorySlug = typeof p.category === 'object' ? p.category.slug : '';
    const isCanvasProduct =
      p.materials.some((material) => /canvas/i.test(material)) ||
      p.tags.some((tag) => /canvas/i.test(tag)) ||
      categorySlug === 'canvas-art';
    setForm({
      title: p.title,
      shortDescription: p.shortDescription,
      description: p.description,
      productType: p.productType,
      category: typeof p.category === 'object' ? p.category._id : p.category,
      basePrice: p.basePrice,
      discountPrice: p.discountPrice ? String(p.discountPrice) : '',
      sku: p.sku,
      imageUrl:
        getCanvasArtworkImageUrl(p.slug, p.images[0]?.url) ||
        '/images/canvas-art/abstract-earth.svg',
      variantLabel:
        v?.label ||
        (isCanvasProduct && v?.size ? `${v.size.replace('x', '×')} · Gallery Wrap` : 'Standard'),
      variantSize: v?.size || '18x24 in',
      variantColor: isCanvasProduct ? 'Warm Ivory' : v?.color || 'Warm Ivory',
      variantMaterial: isCanvasProduct
        ? 'Gallery-wrapped canvas'
        : v?.material || 'Gallery-wrapped canvas',
      variantStock: v?.availableStock ?? 10,
      isFeatured: p.isFeatured,
      isBestseller: p.isBestseller,
      isNewArrival: p.isNewArrival,
      isLimitedEdition: p.isLimitedEdition,
      status: p.status,
    });
    setModalOpen(true);
  };

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const fd = new FormData();
      fd.append('image', file);
      const res = await apiFetch<{ url: string }>('/uploads/admin-media', {
        method: 'POST',
        body: fd,
      });
      setForm((f) => ({ ...f, imageUrl: res.data.url }));
      pushToast({ title: 'Artwork image uploaded', variant: 'success' });
    } catch (err) {
      pushToast({
        title: 'Image upload failed',
        description: err instanceof Error ? err.message : undefined,
        variant: 'error',
      });
    } finally {
      setUploading(false);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (
      !editingId &&
      products.some((product) => product.sku.trim().toLowerCase() === form.sku.trim().toLowerCase())
    ) {
      pushToast({
        title: 'SKU already exists',
        description: 'Edit the existing product or choose a unique SKU.',
        variant: 'error',
      });
      return;
    }

    setSaving(true);
    try {
      const variants = editingId && editingVariants.length > 0
        ? editingVariants.map((variant, index) =>
            index === 0
              ? {
                  ...variant,
                  sku: `${form.sku}-V1`,
                  label: form.variantLabel,
                  size: form.variantSize,
                  color: form.variantColor,
                  material: form.variantMaterial,
                  price: Number(form.basePrice),
                  ...(form.discountPrice
                    ? { discountPrice: Number(form.discountPrice) }
                    : variant.discountPrice != null
                      ? { discountPrice: null }
                      : {}),
                  image: form.imageUrl,
                }
              : variant
          )
        : [
            {
              sku: `${form.sku}-V1`,
              label: form.variantLabel,
              size: form.variantSize,
              color: form.variantColor,
              material: form.variantMaterial,
              price: Number(form.basePrice),
              ...(form.discountPrice ? { discountPrice: Number(form.discountPrice) } : {}),
              totalStock: Number(form.variantStock),
              availableStock: Number(form.variantStock),
            },
          ];
      const payload = {
        title: form.title,
        shortDescription: form.shortDescription,
        description: form.description,
        productType: form.productType,
        category: form.category,
        basePrice: Number(form.basePrice),
        ...(form.discountPrice
          ? { discountPrice: Number(form.discountPrice) }
          : editingId
            ? { discountPrice: null }
            : {}),
        sku: form.sku,
        images: [
          { url: form.imageUrl, alt: form.title, isPrimary: true },
          ...editingImages.slice(1),
        ],
        availableSizes: Array.from(new Set(variants.map((variant) => variant.size))),
        materials: Array.from(new Set(variants.map((variant) => variant.material))),
        colors: Array.from(new Set(variants.map((variant) => variant.color))),
        isFeatured: form.isFeatured,
        isBestseller: form.isBestseller,
        isNewArrival: form.isNewArrival,
        isLimitedEdition: form.isLimitedEdition,
        status: form.status,
        variants,
      };

      if (editingId) {
        await apiFetch(`/admin/products/${editingId}`, {
          method: 'PATCH',
          body: JSON.stringify(payload),
        });
        pushToast({ title: 'Product updated', variant: 'success' });
      } else {
        await apiFetch('/admin/products', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
        pushToast({ title: 'Product created', variant: 'success' });
      }
      setModalOpen(false);
      loadData();
    } catch (err) {
      const validationDetails =
        err instanceof ApiClientError && Array.isArray(err.details)
          ? err.details
              .map((detail) => {
                if (typeof detail !== 'object' || detail === null) return '';
                const path = 'path' in detail && typeof detail.path === 'string' ? detail.path : '';
                const message =
                  'message' in detail && typeof detail.message === 'string' ? detail.message : '';
                return message ? `${path ? `${path}: ` : ''}${message}` : '';
              })
              .filter(Boolean)
              .join('; ')
          : undefined;
      pushToast({
        title: 'Save failed',
        description:
          validationDetails || (err instanceof Error ? err.message : undefined),
        variant: 'error',
      });
    } finally {
      setSaving(false);
    }
  };

  const handleArchive = async (id: string) => {
    await apiFetch(`/admin/products/${id}`, { method: 'DELETE' });
    loadData();
    pushToast({ title: 'Product archived' });
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="relative flex-1 max-w-sm">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-brown-muted" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search products by title or SKU..."
            className="pl-9"
          />
        </div>
        <Button onClick={openCreate}>
          <Plus className="h-4 w-4" /> Add Product
        </Button>
      </div>

      <div className="rounded-[4px] border border-border bg-white shadow-card text-xs">
        <div className="hidden grid-cols-[2.2fr_1fr_0.8fr_0.8fr_0.7fr_0.9fr_84px] items-center gap-3 border-b border-border bg-ivory/70 px-4 py-3 font-semibold text-brown-muted md:grid">
          <span>Artwork</span>
          <span>SKU</span>
          <span>Format</span>
          <span>Price</span>
          <span>Stock</span>
          <span>Status</span>
          <span className="text-right">Actions</span>
        </div>

        <div className="divide-y divide-border/70">
          {products.map((p) => {
            const totalStock = p.variants.reduce((s, v) => s + v.availableStock, 0);
            return (
              <div
                key={p._id}
                className="flex flex-col gap-3 p-4 md:grid md:grid-cols-[2.2fr_1fr_0.8fr_0.8fr_0.7fr_0.9fr_84px] md:items-center md:gap-3 md:py-3"
              >
                <div className="flex items-center justify-between gap-3">
                  <div className="flex min-w-0 items-center gap-3">
                    <img
                      src={getCanvasArtworkImageUrl(p.slug, p.images[0]?.url)}
                      alt={p.title}
                      className={`h-12 w-11 shrink-0 rounded-[2px] border border-border ${
                        p.orientation === 'landscape' ? 'object-contain' : 'object-cover'
                      } md:h-11 md:w-11`}
                    />
                    <div className="min-w-0">
                      <div className="truncate font-semibold text-brown">{p.title}</div>
                      <div className="truncate text-[11px] text-brown-muted">
                        {typeof p.category === 'object' ? p.category.name : ''}
                      </div>
                    </div>
                  </div>
                  <div className="shrink-0 md:hidden">
                    <Badge variant={p.status === 'published' ? 'sage' : 'champagne'}>
                      {p.status}
                    </Badge>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1.5 text-[11px] text-brown-muted md:contents md:text-xs md:text-brown">
                  <span className="font-mono">{p.sku}</span>
                  <span>Canvas</span>
                  <span className="font-semibold tabular-nums text-brown">
                    {formatINR(p.discountPrice ?? p.basePrice)}
                  </span>
                  <span>{`${totalStock} left`}</span>
                  <span className="hidden md:inline-flex">
                    <Badge variant={p.status === 'published' ? 'sage' : 'champagne'}>
                      {p.status}
                    </Badge>
                  </span>
                  <div className="ml-auto flex gap-2 md:ml-0 md:justify-end">
                    <button
                      type="button"
                      onClick={() => openEdit(p)}
                      className="flex h-9 w-9 items-center justify-center rounded-[2px] border border-border text-brown hover:bg-champagne/40 md:h-7 md:w-7"
                      title="Edit"
                      aria-label={`Edit ${p.title}`}
                    >
                      <Edit2 className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleArchive(p._id)}
                      className="flex h-9 w-9 items-center justify-center rounded-[2px] border border-border text-[#9E4747] hover:bg-[#F8E4E4] md:h-7 md:w-7"
                      title="Archive"
                      aria-label={`Archive ${p.title}`}
                    >
                      <Archive className="h-3.5 w-3.5" />
                    </button>
                    {products.length === 0 && (
                      <p className="px-4 py-8 text-center text-sm text-brown-muted">
                        No canvas artworks match this search.
                      </p>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Add/Edit Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-brown/45 p-4">
          <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-[4px] border border-border bg-white p-6 shadow-elevated">
            <div className="flex items-center justify-between border-b border-border pb-3">
              <h2 className="font-serif text-2xl font-medium text-brown">
                {editingId ? 'Edit Product' : 'Create Product'}
              </h2>
              <button type="button" onClick={() => setModalOpen(false)}>
                <X className="h-5 w-5 text-brown" />
              </button>
            </div>

            <form onSubmit={handleSave} className="mt-5 space-y-4 text-xs">
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block font-medium text-brown">Title *</label>
                  <Input
                    required
                    value={form.title}
                    onChange={(e) => setForm({ ...form, title: e.target.value })}
                  />
                </div>
                <div>
                  <label className="mb-1 block font-medium text-brown">SKU *</label>
                  <Input
                    required
                    value={form.sku}
                    onChange={(e) => setForm({ ...form, sku: e.target.value })}
                  />
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-3">
                <div>
                  <label className="mb-1 block font-medium text-brown">Category</label>
                  <select
                    value={form.category}
                    onChange={(e) => setForm({ ...form, category: e.target.value })}
                    className="h-11 w-full rounded-[3px] border border-border bg-white px-3 text-sm"
                  >
                    {categories.map((c) => (
                      <option key={c._id} value={c._id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block font-medium text-brown">Status</label>
                  <select
                    value={form.status}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        status: e.target.value as 'draft' | 'published' | 'archived',
                      })
                    }
                    className="h-11 w-full rounded-[3px] border border-border bg-white px-3 text-sm"
                  >
                    <option value="published">Published</option>
                    <option value="draft">Draft</option>
                    <option value="archived">Archived</option>
                  </select>
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-3">
                <div>
                  <label className="mb-1 block font-medium text-brown">Canvas Size</label>
                  <select
                    value={form.variantSize}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        variantSize: e.target.value,
                        variantLabel: `${e.target.value.replace('x', '×')} · Gallery Wrap`,
                      })
                    }
                    className="h-11 w-full rounded-[3px] border border-border bg-white px-3 text-sm"
                  >
                    {!CANVAS_SIZE_OPTIONS.includes(form.variantSize) && (
                      <option value={form.variantSize}>{form.variantSize}</option>
                    )}
                    {CANVAS_SIZE_OPTIONS.map((size) => (
                      <option key={size} value={size}>
                        {size}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block font-medium text-brown">Canvas Finish</label>
                  <Input
                    value={
                      /canvas/i.test(form.variantMaterial)
                        ? 'Gallery-wrapped canvas · no outer frame'
                        : form.variantMaterial
                    }
                    readOnly
                  />
                </div>
                <div>
                  <label className="mb-1 block font-medium text-brown">Artwork Palette</label>
                  <select
                    value={form.variantColor}
                    onChange={(e) => setForm({ ...form, variantColor: e.target.value })}
                    className="h-11 w-full rounded-[3px] border border-border bg-white px-3 text-sm"
                  >
                    {['Warm Ivory', 'Terracotta', 'Sienna', 'Sage Green', 'Olive', 'Charcoal'].map((color) => (
                      <option key={color} value={color}>
                        {color}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-3">
                <div>
                  <label className="mb-1 block font-medium text-brown">Base Price (₹)</label>
                  <Input
                    type="number"
                    required
                    value={form.basePrice}
                    onChange={(e) => setForm({ ...form, basePrice: Number(e.target.value) })}
                  />
                </div>
                <div>
                  <label className="mb-1 block font-medium text-brown">Sale Price (Optional)</label>
                  <Input
                    type="number"
                    value={form.discountPrice}
                    onChange={(e) => setForm({ ...form, discountPrice: e.target.value })}
                  />
                </div>
                {!editingId && (
                  <div>
                    <label className="mb-1 block font-medium text-brown">Initial Stock</label>
                    <Input
                      type="number"
                      value={form.variantStock}
                      onChange={(e) => setForm({ ...form, variantStock: Number(e.target.value) })}
                    />
                  </div>
                )}
              </div>

              <div>
                <label className="mb-1 block font-medium text-brown">Short Description *</label>
                <Input
                  required
                  value={form.shortDescription}
                  onChange={(e) => setForm({ ...form, shortDescription: e.target.value })}
                />
              </div>

              <div>
                <label className="mb-1 block font-medium text-brown">Full Description *</label>
                <Textarea
                  required
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                />
              </div>

              <div>
                <label className="mb-1 block font-medium text-brown">Primary Artwork Image</label>
                <p className="mb-2 text-[11px] text-brown-muted">
                  Upload the artwork itself, not a framed mockup or room photograph.
                </p>
                <div className="flex flex-wrap items-center gap-3">
                  <Input
                    value={form.imageUrl}
                    onChange={(e) => setForm({ ...form, imageUrl: e.target.value })}
                    className="flex-1"
                  />
                  <label className="inline-flex h-11 cursor-pointer items-center gap-2 rounded-[3px] border border-brown px-4 font-medium text-brown hover:bg-champagne/40">
                    <Upload className="h-4 w-4" />
                    {uploading ? 'Uploading...' : 'Upload Image'}
                    <input type="file" accept="image/*" onChange={handleImageUpload} className="hidden" />
                  </label>
                </div>
              </div>

              <div className="flex flex-wrap gap-4 pt-2">
                <label className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={form.isFeatured}
                    onChange={(e) => setForm({ ...form, isFeatured: e.target.checked })}
                  />
                  Featured
                </label>
                <label className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={form.isBestseller}
                    onChange={(e) => setForm({ ...form, isBestseller: e.target.checked })}
                  />
                  Bestseller
                </label>
                <label className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={form.isNewArrival}
                    onChange={(e) => setForm({ ...form, isNewArrival: e.target.checked })}
                  />
                  New Arrival
                </label>
                <label className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={form.isLimitedEdition}
                    onChange={(e) => setForm({ ...form, isLimitedEdition: e.target.checked })}
                  />
                  Limited Edition
                </label>
              </div>

              <div className="flex justify-end gap-3 border-t border-border pt-4">
                <Button type="button" variant="outline" onClick={() => setModalOpen(false)}>
                  Cancel
                </Button>
                <Button type="submit" disabled={saving}>
                  {saving ? 'Saving...' : 'Save Product'}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
