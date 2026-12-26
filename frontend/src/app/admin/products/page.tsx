'use client';

import React, { useCallback, useEffect, useState } from 'react';
import {
  Archive,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Download,
  Edit2,
  Eye,
  Plus,
  Search,
  Star,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { BulkImportModal } from '@/components/admin/BulkImportModal';
import { ExportProductsModal } from '@/components/admin/ExportProductsModal';
import { GallerySelect } from '@/components/ui/GallerySelect';
import { SafeImage } from '@/components/ui/SafeImage';
import { Badge, Button, Input, Textarea } from '@/components/ui/primitives';
import { ApiClientError, apiFetch } from '@/lib/api';
import { formatINR, getCanvasArtworkImageUrl, resolveImageUrl } from '@/lib/utils';
import { useStoryArtStore } from '@/store/useStore';
import { Category, Product } from '@/types';

const CANVAS_SIZE_OPTIONS = [
  '12x16 in',
  '18x24 in',
  '24x30 in',
  '24x36 in',
  '30x40 in',
  '36x60 in',
  '48x72 in',
  '60x84 in',
];
const CANVAS_MATERIAL_OPTIONS = [
  'Belgian Linen Canvas',
  'Cotton Canvas',
  'Gallery-wrapped canvas',
  'Blackout Coated Canvas Fabric',
  'Light-Filtering Linen Canvas',
];
const CANVAS_COLOR_OPTIONS = [
  'Warm Ivory',
  'Terracotta',
  'Sage Green',
  'Deep Forest',
  'Cerulean',
  'Ochre',
  'Travertine',
  'Sienna',
  'Espresso',
  'Charcoal',
  'Olive',
];
const CANVAS_ORIENTATION_OPTIONS: Array<'portrait' | 'landscape' | 'square' | 'panoramic'> = [
  'portrait',
  'landscape',
  'square',
  'panoramic',
];

const STUDIO_CANVAS_PRESETS = [
  { label: 'Coastal Horizon', url: '/images/canvas-art/coastal-horizon-canvas.jpg' },
  { label: 'Eucalyptus Diptych', url: '/images/canvas-art/eucalyptus-diptych-canvas.jpg' },
  { label: 'Emerald & Ochre', url: '/images/canvas-art/ochre-forest-abstract-canvas.jpg' },
  { label: 'Travertine Arches', url: '/images/canvas-art/travertine-arches-canvas.jpg' },
  { label: 'Misty Valleys', url: '/images/canvas-art/emerald-mist-valleys-canvas.jpg' },
  { label: 'Sumi Minimalist', url: '/images/canvas-art/ink-minimalist-canvas.jpg' },
  { label: 'Bauhaus Study', url: '/images/canvas-art/bauhaus-gallery-canvas.jpg' },
  { label: 'Wildflower Meadow', url: '/images/canvas-art/wildflower-meadow-canvas.jpg' },
  { label: 'Seascape Bench', url: '/images/canvas-art/seascape-bench-canvas.jpg' },
  { label: 'Tuscan Triptych', url: '/images/canvas-art/tuscan-triptych-canvas.jpg' },
  { label: 'Alpine Sunset 5-Panel', url: '/images/canvas-art/alpine-sunset-five-panel.jpeg' },
  { label: 'Golden Hour Duo', url: '/images/canvas-art/golden-hour-canvas-duo.jpeg' },
  { label: 'Emerald Leaf Blind', url: '/images/roller-blinds/emerald-leaf-trellis-blind.jpg' },
  { label: 'Kyoto Ginkgo Blind', url: '/images/roller-blinds/sage-ginkgo-fan-blind.jpg' },
  { label: 'Terracotta Arch Blind', url: '/images/roller-blinds/terracotta-arch-bauhaus-blind.jpg' },
  { label: 'Indigo Leaf Blind', url: '/images/roller-blinds/indigo-shibori-leaf-blind.jpg' },
  { label: 'Jaipur Lotus Blind', url: '/images/roller-blinds/jaipur-marigold-block-blind.jpg' },
  { label: 'Nordic Olive Blind', url: '/images/roller-blinds/nordic-olive-chevron-blind.jpg' },
  { label: 'Charcoal Deco Blind', url: '/images/roller-blinds/charcoal-art-deco-scallop-blind.jpg' },
  { label: 'Sienna Palm Blind', url: '/images/roller-blinds/botanical-palm-terracotta-blind.jpg' },
];

interface EditableVariant {
  _id?: string;
  sku: string;
  label: string;
  size: string;
  color: string;
  material: string;
  orientation: 'portrait' | 'landscape' | 'square' | 'panoramic';
  price: number;
  discountPrice: string;
  availableStock: number;
  isActive: boolean;
}

interface EditableImage {
  url: string;
  alt: string;
  isPrimary: boolean;
}

const PRODUCTS_PER_PAGE = 25;

export default function AdminProductsPage() {
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'published' | 'draft' | 'archived'>('all');
  const [page, setPage] = useState(1);
  const [totalProducts, setTotalProducts] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [modalOpen, setModalOpen] = useState(false);
  const [bulkModalOpen, setBulkModalOpen] = useState(false);
  const [exportModalOpen, setExportModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [newImageUrl, setNewImageUrl] = useState('');
  const [galleryPickerOpen, setGalleryPickerOpen] = useState(false);

  const [images, setImages] = useState<EditableImage[]>([
    { url: '/images/canvas-art/coastal-horizon-canvas.jpg', alt: '', isPrimary: true },
  ]);
  const [variants, setVariants] = useState<EditableVariant[]>([]);

  const [form, setForm] = useState({
    title: '',
    shortDescription: '',
    description: '',
    productType: 'physical' as 'physical' | 'digital' | 'customizable',
    category: '',
    orientation: 'portrait' as 'portrait' | 'landscape' | 'square' | 'panoramic',
    deliveryEstimateDays: '4-6 business days',
    basePrice: 4990,
    discountPrice: '',
    sku: '',
    tagsInput: 'canvas',
    isFeatured: false,
    isBestseller: false,
    isNewArrival: true,
    isLimitedEdition: false,
    status: 'published' as 'draft' | 'published' | 'archived',
  });

  const pushToast = useStoryArtStore((s) => s.pushToast);

  const loadData = useCallback(() => {
    const params = new URLSearchParams({
      canvasOnly: 'true',
      page: String(page),
      limit: String(PRODUCTS_PER_PAGE),
      status: statusFilter,
    });
    if (search.trim()) params.set('search', search.trim());
    apiFetch<Product[]>(`/admin/products?${params.toString()}`)
      .then((res) => {
        const nextTotal = res.meta?.total ?? res.data.length;
        const nextTotalPages = Math.max(
          1,
          res.meta?.totalPages ?? Math.ceil(nextTotal / PRODUCTS_PER_PAGE)
        );
        if (res.data.length === 0 && page > 1 && nextTotal > 0) {
          setPage(nextTotalPages);
          return;
        }
        setProducts(res.data);
        setTotalProducts(nextTotal);
        setTotalPages(nextTotalPages);
      })
      .catch((err) =>
        pushToast({
          title: 'Could not load products',
          description: err instanceof Error ? err.message : undefined,
          variant: 'error',
        })
      );
  }, [page, search, statusFilter, pushToast]);

  useEffect(() => {
    loadData();
    apiFetch<Category[]>('/admin/categories?canvasOnly=true')
      .then((res) => {
        setCategories(res.data);
        if (res.data[0]) {
          setForm((f) => (f.category ? f : { ...f, category: res.data[0]._id }));
        }
      })
      .catch(() => undefined);
  }, [loadData]);

  const buildDefaultVariant = (baseSku: string, basePrice: number, discount: string): EditableVariant => ({
    sku: `${baseSku}-V1`,
    label: '18×24 in · Gallery Wrap',
    size: '18x24 in',
    color: 'Warm Ivory',
    material: 'Belgian Linen Canvas',
    orientation: 'portrait',
    price: basePrice,
    discountPrice: discount,
    availableStock: 15,
    isActive: true,
  });

  const openCreate = () => {
    const nextSku = `SA-CAN-${Date.now().toString().slice(-4)}`;
    setEditingId(null);
    setImages([
      { url: '/images/canvas-art/coastal-horizon-canvas.jpg', alt: 'Canvas Artwork', isPrimary: true },
    ]);
    setVariants([buildDefaultVariant(nextSku, 4990, '')]);
    setNewImageUrl('');
    setGalleryPickerOpen(false);
    setForm({
      title: '',
      shortDescription: '',
      description: '',
      productType: 'physical',
      category: categories[0]?._id || '',
      orientation: 'portrait',
      deliveryEstimateDays: '4-6 business days',
      basePrice: 4990,
      discountPrice: '',
      sku: nextSku,
      tagsInput: 'canvas',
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
    const mappedImages: EditableImage[] =
      p.images && p.images.length > 0
        ? p.images.map((img, idx) => ({
            url: idx === 0 ? getCanvasArtworkImageUrl(p.slug, img.url) : resolveImageUrl(img.url),
            alt: img.alt || p.title,
            isPrimary: Boolean(img.isPrimary ?? idx === 0),
          }))
        : [{ url: '/images/canvas-art/coastal-horizon-canvas.jpg', alt: p.title, isPrimary: true }];
    if (!mappedImages.some((i) => i.isPrimary) && mappedImages[0]) {
      mappedImages[0].isPrimary = true;
    }
    setImages(mappedImages);

    const mappedVariants: EditableVariant[] =
      p.variants && p.variants.length > 0
        ? p.variants.map((v) => ({
            _id: v._id,
            sku: v.sku,
            label: v.label,
            size: v.size || '18x24 in',
            color: v.color || 'Warm Ivory',
            material: v.material || 'Belgian Linen Canvas',
            orientation: v.orientation || p.orientation || 'portrait',
            price: v.price,
            discountPrice: v.discountPrice != null ? String(v.discountPrice) : '',
            availableStock: v.availableStock ?? 10,
            isActive: v.isActive !== false,
          }))
        : [buildDefaultVariant(p.sku, p.basePrice, p.discountPrice ? String(p.discountPrice) : '')];
    setVariants(mappedVariants);
    setNewImageUrl('');
    setGalleryPickerOpen(false);

    setForm({
      title: p.title,
      shortDescription: p.shortDescription,
      description: p.description,
      productType: p.productType,
      category: typeof p.category === 'object' ? p.category._id : p.category,
      orientation: p.orientation || 'portrait',
      deliveryEstimateDays: p.deliveryEstimateDays || '5-7 business days',
      basePrice: p.basePrice,
      discountPrice: p.discountPrice ? String(p.discountPrice) : '',
      sku: p.sku,
      tagsInput: (p.tags && p.tags.length > 0 ? p.tags : ['canvas']).join(', '),
      isFeatured: p.isFeatured,
      isBestseller: p.isBestseller,
      isNewArrival: p.isNewArrival,
      isLimitedEdition: p.isLimitedEdition,
      status: p.status,
    });
    setModalOpen(true);
  };

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;
    setUploading(true);
    try {
      const uploadedUrls: EditableImage[] = [];
      for (const file of files) {
        const fd = new FormData();
        fd.append('image', file);
        const res = await apiFetch<{ url: string }>('/uploads/admin-media', {
          method: 'POST',
          body: fd,
        });
        uploadedUrls.push({
          url: res.data.url,
          alt: form.title || 'Canvas Artwork',
          isPrimary: false,
        });
      }
      setImages((prev) => {
        const combined = [...prev, ...uploadedUrls];
        if (!combined.some((i) => i.isPrimary) && combined[0]) {
          combined[0].isPrimary = true;
        }
        return combined;
      });
      pushToast({
        title: `${uploadedUrls.length} artwork image${uploadedUrls.length > 1 ? 's' : ''} uploaded`,
        variant: 'success',
      });
    } catch (err) {
      pushToast({
        title: 'Image upload failed',
        description: err instanceof Error ? err.message : undefined,
        variant: 'error',
      });
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  };

  const handleAddImageUrl = (urlToAdd?: string) => {
    const trimmed = (urlToAdd ?? newImageUrl).trim();
    if (!trimmed) return;
    setImages((prev) => {
      if (prev.some((img) => img.url === trimmed)) return prev;
      return [
        ...prev,
        { url: trimmed, alt: form.title || 'Canvas Artwork', isPrimary: prev.length === 0 },
      ];
    });
    if (!urlToAdd) setNewImageUrl('');
  };

  const setPrimaryImage = (idx: number) => {
    setImages((prev) => prev.map((img, i) => ({ ...img, isPrimary: i === idx })));
  };

  const removeImage = (idx: number) => {
    setImages((prev) => {
      if (prev.length <= 1) {
        pushToast({ title: 'At least one artwork image is required', variant: 'error' });
        return prev;
      }
      const next = prev.filter((_, i) => i !== idx);
      if (!next.some((i) => i.isPrimary) && next[0]) {
        next[0].isPrimary = true;
      }
      return next;
    });
  };

  const updateVariant = (idx: number, patch: Partial<EditableVariant>) => {
    setVariants((prev) =>
      prev.map((v, i) => {
        if (i !== idx) return v;
        const merged = { ...v, ...patch };
        if (patch.size && !patch.label) {
          merged.label = `${patch.size.replace('x', '×')} · Gallery Wrap`;
        }
        return merged;
      })
    );
  };

  const addVariantRow = () => {
    const nextIdx = variants.length + 1;
    const nextSize = CANVAS_SIZE_OPTIONS[nextIdx % CANVAS_SIZE_OPTIONS.length] || '24x36 in';
    setVariants((prev) => [
      ...prev,
      {
        sku: `${form.sku || 'SA-CAN'}-V${nextIdx}`,
        label: `${nextSize.replace('x', '×')} · Gallery Wrap`,
        size: nextSize,
        color: prev[0]?.color || 'Warm Ivory',
        material: prev[0]?.material || 'Belgian Linen Canvas',
        orientation: form.orientation,
        price: Number(form.basePrice) + nextIdx * 1200,
        discountPrice: '',
        availableStock: 10,
        isActive: true,
      },
    ]);
  };

  const removeVariantRow = (idx: number) => {
    if (variants.length <= 1) {
      pushToast({ title: 'At least one product variant is required', variant: 'error' });
      return;
    }
    setVariants((prev) => prev.filter((_, i) => i !== idx));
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

    if (images.length === 0 || variants.length === 0) {
      pushToast({
        title: 'Missing media or variants',
        description: 'Ensure at least one artwork image and one size variant are configured.',
        variant: 'error',
      });
      return;
    }

    setSaving(true);
    try {
      const primaryUrl = images.find((i) => i.isPrimary)?.url || images[0]?.url;
      const orderedImages = [
        ...images.filter((i) => i.url === primaryUrl).map((i) => ({ ...i, alt: i.alt || form.title, isPrimary: true })),
        ...images.filter((i) => i.url !== primaryUrl).map((i) => ({ ...i, alt: i.alt || form.title, isPrimary: false })),
      ];

      const serializedVariants = variants.map((v, idx) => ({
        ...(v._id ? { _id: v._id } : {}),
        sku: (v.sku || `${form.sku}-V${idx + 1}`).trim(),
        label: (v.label || `${v.size.replace('x', '×')} · Gallery Wrap`).trim(),
        size: v.size,
        color: v.color,
        material: v.material,
        orientation: v.orientation || form.orientation,
        price: Number(v.price),
        ...(v.discountPrice ? { discountPrice: Number(v.discountPrice) } : v._id ? { discountPrice: null } : {}),
        availableStock: Math.max(0, Number(v.availableStock)),
        totalStock: Math.max(0, Number(v.availableStock)),
        isActive: v.isActive,
        image: primaryUrl,
      }));

      const parsedTags = Array.from(
        new Set([
          ...form.tagsInput
            .split(',')
            .map((t) => t.trim().toLowerCase())
            .filter(Boolean),
          'canvas',
        ])
      );

      const payload = {
        title: form.title,
        shortDescription: form.shortDescription,
        description: form.description,
        productType: form.productType,
        category: form.category,
        orientation: form.orientation,
        deliveryEstimateDays: form.deliveryEstimateDays,
        tags: parsedTags,
        basePrice: Number(form.basePrice),
        ...(form.discountPrice
          ? { discountPrice: Number(form.discountPrice) }
          : editingId
            ? { discountPrice: null }
            : {}),
        sku: form.sku.trim(),
        images: orderedImages,
        availableSizes: Array.from(new Set(serializedVariants.map((variant) => variant.size))),
        materials: Array.from(new Set(serializedVariants.map((variant) => variant.material))),
        colors: Array.from(new Set(serializedVariants.map((variant) => variant.color))),
        isFeatured: form.isFeatured,
        isBestseller: form.isBestseller,
        isNewArrival: form.isNewArrival,
        isLimitedEdition: form.isLimitedEdition,
        status: form.status,
        variants: serializedVariants,
      };

      if (editingId) {
        await apiFetch(`/admin/products/${editingId}`, {
          method: 'PATCH',
          body: JSON.stringify(payload),
        });
        pushToast({ title: 'Product updated & synced with storefront', variant: 'success' });
      } else {
        await apiFetch('/admin/products', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
        pushToast({ title: 'Canvas product created & synced with storefront', variant: 'success' });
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
              .join(' | ')
          : '';
      pushToast({
        title: 'Save failed',
        description: validationDetails || (err instanceof Error ? err.message : undefined),
        variant: 'error',
      });
    } finally {
      setSaving(false);
    }
  };

  const handleToggleStatus = async (p: Product) => {
    const nextStatus = p.status === 'published' ? 'draft' : 'published';
    try {
      await apiFetch(`/admin/products/${p._id}`, {
        method: 'PATCH',
        body: JSON.stringify({ status: nextStatus }),
      });
      loadData();
      pushToast({
        title: nextStatus === 'published' ? 'Product published to storefront' : 'Product moved to draft',
        variant: 'success',
      });
    } catch (err) {
      pushToast({
        title: 'Status update failed',
        description: err instanceof Error ? err.message : undefined,
        variant: 'error',
      });
    }
  };

  const handleArchive = async (id: string) => {
    try {
      await apiFetch(`/admin/products/${id}`, { method: 'DELETE' });
      loadData();
      pushToast({ title: 'Product archived' });
    } catch (err) {
      pushToast({
        title: 'Archive failed',
        description: err instanceof Error ? err.message : undefined,
        variant: 'error',
      });
    }
  };

  const handlePermanentDelete = async (p: Product) => {
    if (!window.confirm(`Permanently delete "${p.title}"? This cannot be undone.`)) return;
    try {
      await apiFetch(`/admin/products/${p._id}?permanent=true`, { method: 'DELETE' });
      loadData();
      pushToast({ title: 'Product permanently deleted', variant: 'success' });
    } catch (err) {
      pushToast({
        title: 'Permanent delete unavailable',
        description: err instanceof Error ? err.message : undefined,
        variant: 'error',
      });
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between sm:gap-4">
        <div className="flex w-full flex-col gap-2.5 sm:flex-1 sm:flex-row sm:flex-wrap sm:items-center sm:gap-3">
          <div className="relative w-full sm:min-w-[220px] sm:max-w-sm sm:flex-1">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-brown-muted" />
            <Input
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Search products by title or SKU..."
              className="pl-9"
            />
          </div>
          <div className="flex flex-wrap gap-1.5">
            {(['all', 'published', 'draft', 'archived'] as const).map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => {
                  setStatusFilter(st);
                  setPage(1);
                }}
                className={`rounded-[3px] border px-3 py-1.5 text-xs font-medium capitalize transition-colors ${
                  statusFilter === st
                    ? 'border-brown bg-brown text-white'
                    : 'border-border bg-white text-brown-muted hover:bg-ivory'
                }`}
              >
                {st}
              </button>
            ))}
          </div>
        </div>
        <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row">
          <Button
            variant="outline"
            onClick={() => setExportModalOpen(true)}
            title="Export product catalog as 4-per-page PDF or Word"
            className="w-full sm:w-auto"
          >
            <Download className="h-4 w-4" /> Export
          </Button>
          <Button
            variant="outline"
            onClick={() => setBulkModalOpen(true)}
            title="Bulk import images or multi-photo PDF catalogs"
            className="w-full sm:w-auto"
          >
            <Upload className="h-4 w-4" /> Bulk Import
          </Button>
          <Button onClick={openCreate} className="w-full sm:w-auto">
            <Plus className="h-4 w-4" /> Add Product
          </Button>
        </div>
      </div>

      <div className="rounded-[4px] border border-border bg-white shadow-card text-xs">
        <div className="hidden grid-cols-[2.2fr_0.9fr_0.7fr_0.8fr_0.7fr_0.9fr_132px] items-center gap-3 border-b border-border bg-ivory/70 px-4 py-3 font-semibold text-brown-muted md:grid">
          <span>Artwork</span>
          <span>SKU</span>
          <span>Sizes</span>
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
                className="flex flex-col gap-3 p-4 md:grid md:grid-cols-[2.2fr_0.9fr_0.7fr_0.8fr_0.7fr_0.9fr_132px] md:items-center md:gap-3 md:py-3"
              >
                <div className="flex items-center justify-between gap-3">
                  <div className="flex min-w-0 items-center gap-3">
                    <SafeImage
                      src={getCanvasArtworkImageUrl(p.slug, p.images[0]?.url)}
                      fallbackSeed={p.slug || p.title}
                      alt={p.title}
                      className={`h-12 w-12 shrink-0 rounded-[3px] border border-[#E3D9C7] bg-[#FBF9F4] p-0.5 ${
                        p.orientation === 'landscape' ? 'object-contain' : 'object-cover'
                      } md:h-11 md:w-11`}
                    />
                    <div className="min-w-0">
                      <div className="truncate font-semibold text-brown">{p.title}</div>
                      <div className="truncate text-[11px] text-brown-muted">
                        {typeof p.category === 'object' ? p.category.name : ''} ·{' '}
                        {p.images?.length || 1} image{(p.images?.length || 1) > 1 ? 's' : ''}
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
                  <span>{p.variants.length || 1} var</span>
                  <span className="font-semibold tabular-nums text-brown">
                    {formatINR(p.discountPrice ?? p.basePrice)}
                  </span>
                  <span>{`${totalStock} left`}</span>
                  <span className="hidden md:inline-flex">
                    <Badge variant={p.status === 'published' ? 'sage' : 'champagne'}>
                      {p.status}
                    </Badge>
                  </span>
                  <div className="ml-auto flex gap-1.5 md:ml-0 md:justify-end">
                    <button
                      type="button"
                      onClick={() => void handleToggleStatus(p)}
                      className="flex h-9 w-9 items-center justify-center rounded-[2px] border border-border text-brown-muted hover:bg-ivory hover:text-brown md:h-7 md:w-7"
                      title={p.status === 'published' ? 'Set Draft' : 'Publish'}
                      aria-label={`Toggle publish for ${p.title}`}
                    >
                      {p.status === 'published' ? (
                        <CheckCircle2 className="h-3.5 w-3.5 text-[#5C7A52]" />
                      ) : (
                        <Eye className="h-3.5 w-3.5" />
                      )}
                    </button>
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
                      className="flex h-9 w-9 items-center justify-center rounded-[2px] border border-border text-brown-muted hover:bg-champagne/40 hover:text-brown md:h-7 md:w-7"
                      title="Archive"
                      aria-label={`Archive ${p.title}`}
                    >
                      <Archive className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => void handlePermanentDelete(p)}
                      className="flex h-9 w-9 items-center justify-center rounded-[2px] border border-border text-[#9E4747] hover:bg-[#F8E4E4] md:h-7 md:w-7"
                      title="Permanent Delete"
                      aria-label={`Delete ${p.title}`}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
          {products.length === 0 && (
            <p className="px-4 py-10 text-center text-sm text-brown-muted">
              No canvas artworks match this filter or search query.
            </p>
          )}
        </div>

        {/* Pagination Bar (25 products per page) */}
        <div className="flex flex-col gap-3 border-t border-border bg-ivory/40 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-xs text-brown-muted">
            {totalProducts > 0
              ? `Showing ${(page - 1) * PRODUCTS_PER_PAGE + 1}–${Math.min(
                  (page - 1) * PRODUCTS_PER_PAGE + products.length,
                  totalProducts
                )} of ${totalProducts} product${totalProducts === 1 ? '' : 's'}`
              : 'Showing 0 products'}
          </p>

          {totalPages > 1 && (
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => {
                  setPage((p) => Math.max(1, p - 1));
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
                className="inline-flex h-8 items-center gap-1 rounded-[3px] border border-border bg-white px-2.5 text-xs font-medium text-brown transition-colors hover:bg-champagne/40 disabled:cursor-not-allowed disabled:opacity-45"
              >
                <ChevronLeft className="h-3.5 w-3.5" />
                <span>Prev</span>
              </button>

              {Array.from({ length: totalPages }, (_, i) => i + 1)
                .filter(
                  (pNum) =>
                    pNum === 1 ||
                    pNum === totalPages ||
                    Math.abs(pNum - page) <= 1
                )
                .map((pNum, idx, arr) => {
                  const prevNum = arr[idx - 1];
                  const showGap = prevNum !== undefined && pNum - prevNum > 1;
                  return (
                    <React.Fragment key={pNum}>
                      {showGap && (
                        <span className="px-1 text-xs text-brown-muted">…</span>
                      )}
                      <button
                        type="button"
                        onClick={() => {
                          setPage(pNum);
                          window.scrollTo({ top: 0, behavior: 'smooth' });
                        }}
                        aria-current={page === pNum ? 'page' : undefined}
                        className={`flex h-8 min-w-[32px] items-center justify-center rounded-[3px] border px-2 text-xs font-medium transition-colors ${
                          page === pNum
                            ? 'border-brown bg-brown text-white shadow-xs'
                            : 'border-border bg-white text-brown hover:bg-champagne/40'
                        }`}
                      >
                        {pNum}
                      </button>
                    </React.Fragment>
                  );
                })}

              <button
                type="button"
                disabled={page >= totalPages}
                onClick={() => {
                  setPage((p) => Math.min(totalPages, p + 1));
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
                className="inline-flex h-8 items-center gap-1 rounded-[3px] border border-border bg-white px-2.5 text-xs font-medium text-brown transition-colors hover:bg-champagne/40 disabled:cursor-not-allowed disabled:opacity-45"
              >
                <span>Next</span>
                <ChevronRight className="h-3.5 w-3.5" />
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Bulk Import Modal (Canvas Art & Roller Blinds from Images / PDF) */}
      <BulkImportModal
        open={bulkModalOpen}
        categories={categories}
        existingProducts={products}
        onClose={() => setBulkModalOpen(false)}
        onImported={loadData}
      />

      {/* Export Catalog Modal (4-per-page PDF & Word lookbook) */}
      <ExportProductsModal
        open={exportModalOpen}
        categories={categories}
        activeStatus={statusFilter}
        activeSearch={search}
        onClose={() => setExportModalOpen(false)}
      />

      {/* Add/Edit Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-brown/45 p-0 backdrop-blur-xs sm:p-4">
          <div className="h-full w-full max-w-3xl overflow-y-auto rounded-none bg-white p-4 shadow-elevated sm:h-auto sm:max-h-[92vh] sm:rounded-[4px] sm:p-6">
            <div className="sticky -top-4 z-10 -mx-4 flex items-center justify-between border-b border-border bg-white px-4 py-3 sm:static sm:mx-0 sm:px-0 sm:pb-3 sm:pt-0">
              <h2 className="font-serif text-xl font-medium text-brown sm:text-2xl">
                {editingId ? 'Edit Canvas Artwork' : 'Add Canvas Artwork'}
              </h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                aria-label="Close modal"
                className="flex h-9 w-9 items-center justify-center rounded-[3px] text-brown-muted hover:bg-champagne/40 hover:text-brown"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSave} className="mt-5 space-y-5 text-xs">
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

              <div className="grid gap-4 sm:grid-cols-4">
                <div className="sm:col-span-2">
                  <label className="mb-1 block font-medium text-brown">Category</label>
                  <GallerySelect
                    value={form.category}
                    onChange={(val) => setForm({ ...form, category: val })}
                    ariaLabel="Category"
                    options={categories.map((c) => ({ value: c._id, label: c.name }))}
                  />
                </div>
                <div>
                  <label className="mb-1 block font-medium text-brown">Orientation</label>
                  <GallerySelect
                    value={form.orientation}
                    onChange={(val) =>
                      setForm({
                        ...form,
                        orientation: val as 'portrait' | 'landscape' | 'square' | 'panoramic',
                      })
                    }
                    ariaLabel="Orientation"
                    triggerClassName="capitalize"
                    options={CANVAS_ORIENTATION_OPTIONS.map((o) => ({
                      value: o,
                      label: o.charAt(0).toUpperCase() + o.slice(1),
                    }))}
                  />
                </div>
                <div>
                  <label className="mb-1 block font-medium text-brown">Status</label>
                  <GallerySelect
                    value={form.status}
                    onChange={(val) =>
                      setForm({
                        ...form,
                        status: val as 'draft' | 'published' | 'archived',
                      })
                    }
                    ariaLabel="Product Status"
                    options={[
                      { value: 'published', label: 'Published' },
                      { value: 'draft', label: 'Draft' },
                      { value: 'archived', label: 'Archived' },
                    ]}
                  />
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-3">
                <div>
                  <label className="mb-1 block font-medium text-brown">Base Price (₹)</label>
                  <Input
                    type="number"
                    required
                    min={0}
                    value={form.basePrice}
                    onChange={(e) => setForm({ ...form, basePrice: Number(e.target.value) })}
                  />
                </div>
                <div>
                  <label className="mb-1 block font-medium text-brown">Sale Price (Optional)</label>
                  <Input
                    type="number"
                    min={0}
                    value={form.discountPrice}
                    onChange={(e) => setForm({ ...form, discountPrice: e.target.value })}
                  />
                </div>
                <div>
                  <label className="mb-1 block font-medium text-brown">Delivery Estimate</label>
                  <Input
                    value={form.deliveryEstimateDays}
                    onChange={(e) => setForm({ ...form, deliveryEstimateDays: e.target.value })}
                  />
                </div>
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

              {/* Multi-Image Canvas Gallery Section */}
              <div className="space-y-3 rounded-[4px] border border-border bg-ivory/40 p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="font-semibold text-brown">
                      Canvas Artwork Images ({images.length})
                    </h3>
                    <p className="text-[11px] text-brown-muted">
                      Add primary &amp; angle gallery photos, upload files (compressed WebP/JPG up
                      to 5 MB), or select from the Studio Canvas Library.
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => setGalleryPickerOpen((v) => !v)}
                    >
                      {galleryPickerOpen ? 'Hide Studio Library' : 'Studio Canvas Library'}
                    </Button>
                    <label className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-[3px] border border-brown bg-white px-3 text-[11px] font-medium text-brown hover:bg-champagne/40">
                      <Upload className="h-3.5 w-3.5" />
                      {uploading ? 'Uploading...' : 'Upload Image(s)'}
                      <input
                        type="file"
                        multiple
                        accept="image/*"
                        onChange={handleImageUpload}
                        className="hidden"
                      />
                    </label>
                  </div>
                </div>

                {galleryPickerOpen && (
                  <div className="grid grid-cols-3 gap-2 rounded-[3px] border border-border bg-white p-3 sm:grid-cols-6">
                    {STUDIO_CANVAS_PRESETS.map((preset) => (
                      <button
                        key={preset.url}
                        type="button"
                        onClick={() => handleAddImageUrl(preset.url)}
                        className="group overflow-hidden rounded-[2px] border border-border text-left hover:border-brown"
                      >
                        <SafeImage
                          src={preset.url}
                          fallbackSrc={preset.url}
                          alt={preset.label}
                          className="h-16 w-full object-cover transition-transform group-hover:scale-105"
                        />
                        <span className="block truncate px-1.5 py-1 text-[10px] font-medium text-brown">
                          + {preset.label}
                        </span>
                      </button>
                    ))}
                  </div>
                )}

                <div className="flex flex-col gap-2 sm:flex-row">
                  <Input
                    value={newImageUrl}
                    onChange={(e) => setNewImageUrl(e.target.value)}
                    placeholder="Paste image URL (e.g., /images/canvas-art/coastal-horizon-canvas.jpg)"
                    className="flex-1 bg-white"
                  />
                  <Button
                    type="button"
                    size="sm"
                    variant="secondary"
                    className="w-full sm:w-auto"
                    onClick={() => handleAddImageUrl()}
                  >
                    Add URL
                  </Button>
                </div>

                <div className="grid gap-2 sm:grid-cols-2">
                  {images.map((img, idx) => (
                    <div
                      key={`${img.url}-${idx}`}
                      className="flex items-center gap-2.5 rounded-[3px] border border-border bg-white p-2"
                    >
                      <SafeImage
                        src={resolveImageUrl(img.url, form.title)}
                        fallbackSeed={form.title}
                        alt={img.alt || form.title}
                        className="h-14 w-12 shrink-0 rounded-[2px] bg-[#FBF9F4] object-cover"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="truncate font-mono text-[10px] text-brown-muted">
                          {img.url}
                        </div>
                        <div className="mt-1 flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => setPrimaryImage(idx)}
                            className={`inline-flex items-center gap-1 rounded-[2px] px-2 py-0.5 text-[10px] font-semibold ${
                              img.isPrimary
                                ? 'bg-sage/30 text-brown'
                                : 'bg-ivory text-brown-muted hover:text-brown'
                            }`}
                          >
                            <Star className="h-3 w-3" />
                            {img.isPrimary ? 'Primary' : 'Make Primary'}
                          </button>
                          <button
                            type="button"
                            onClick={() => removeImage(idx)}
                            className="text-[10px] font-medium text-[#9E4747] hover:underline"
                          >
                            Remove
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Dynamic Size & Price Variants */}
              <div className="space-y-3 rounded-[4px] border border-border bg-ivory/40 p-4">
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="font-semibold text-brown">
                      Sizes, Finishes &amp; Stock ({variants.length})
                    </h3>
                    <p className="text-[11px] text-brown-muted">
                      Each size variant syncs directly to product filters, checkout pricing, and inventory.
                    </p>
                  </div>
                  <Button type="button" size="sm" variant="outline" onClick={addVariantRow}>
                    <Plus className="h-3.5 w-3.5" /> Add Variant
                  </Button>
                </div>

                <div className="space-y-3">
                  {variants.map((v, idx) => (
                    <div
                      key={`${v._id || idx}`}
                      className="rounded-[3px] border border-border bg-white p-3 space-y-2.5"
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-semibold text-brown">Variant #{idx + 1}</span>
                        {variants.length > 1 && (
                          <button
                            type="button"
                            onClick={() => removeVariantRow(idx)}
                            className="text-[11px] font-medium text-[#9E4747] hover:underline"
                          >
                            Remove Variant
                          </button>
                        )}
                      </div>
                      <div className="grid gap-2.5 sm:grid-cols-3">
                        <div>
                          <label className="mb-1 block text-[11px] text-brown-muted">Variant SKU</label>
                          <Input
                            required
                            value={v.sku}
                            onChange={(e) => updateVariant(idx, { sku: e.target.value })}
                          />
                        </div>
                        <div>
                          <label className="mb-1 block text-[11px] text-brown-muted">Canvas Size</label>
                          <GallerySelect
                            size="md"
                            value={v.size}
                            onChange={(val) => updateVariant(idx, { size: val })}
                            ariaLabel="Canvas Size"
                            options={[
                              ...(!CANVAS_SIZE_OPTIONS.includes(v.size)
                                ? [{ value: v.size, label: v.size }]
                                : []),
                              ...CANVAS_SIZE_OPTIONS.map((size) => ({ value: size, label: size })),
                            ]}
                          />
                        </div>
                        <div>
                          <label className="mb-1 block text-[11px] text-brown-muted">Display Label</label>
                          <Input
                            required
                            value={v.label}
                            onChange={(e) => updateVariant(idx, { label: e.target.value })}
                          />
                        </div>
                      </div>
                      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-5">
                        <div className="col-span-2 sm:col-span-1">
                          <label className="mb-1 block text-[11px] text-brown-muted">Material</label>
                          <GallerySelect
                            size="md"
                            value={v.material}
                            onChange={(val) => updateVariant(idx, { material: val })}
                            ariaLabel="Material"
                            options={[
                              ...(!CANVAS_MATERIAL_OPTIONS.includes(v.material)
                                ? [{ value: v.material, label: v.material }]
                                : []),
                              ...CANVAS_MATERIAL_OPTIONS.map((m) => ({ value: m, label: m })),
                            ]}
                          />
                        </div>
                        <div>
                          <label className="mb-1 block text-[11px] text-brown-muted">Color Palette</label>
                          <GallerySelect
                            size="md"
                            value={v.color}
                            onChange={(val) => updateVariant(idx, { color: val })}
                            ariaLabel="Color Palette"
                            options={[
                              ...(!CANVAS_COLOR_OPTIONS.includes(v.color)
                                ? [{ value: v.color, label: v.color }]
                                : []),
                              ...CANVAS_COLOR_OPTIONS.map((c) => ({ value: c, label: c })),
                            ]}
                          />
                        </div>
                        <div>
                          <label className="mb-1 block text-[11px] text-brown-muted">Price (₹)</label>
                          <Input
                            type="number"
                            required
                            min={0}
                            value={v.price}
                            onChange={(e) => updateVariant(idx, { price: Number(e.target.value) })}
                          />
                        </div>
                        <div>
                          <label className="mb-1 block text-[11px] text-brown-muted">Sale ₹</label>
                          <Input
                            type="number"
                            min={0}
                            value={v.discountPrice}
                            onChange={(e) => updateVariant(idx, { discountPrice: e.target.value })}
                          />
                        </div>
                        <div>
                          <label className="mb-1 block text-[11px] text-brown-muted">Stock</label>
                          <Input
                            type="number"
                            required
                            min={0}
                            value={v.availableStock}
                            onChange={(e) =>
                              updateVariant(idx, { availableStock: Number(e.target.value) })
                            }
                          />
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div>
                <label className="mb-1 block font-medium text-brown">
                  Search Tags (comma-separated, includes canvas)
                </label>
                <Input
                  value={form.tagsInput}
                  onChange={(e) => setForm({ ...form, tagsInput: e.target.value })}
                />
              </div>

              <div className="flex flex-wrap gap-4 pt-1">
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

              <div className="flex flex-col-reverse gap-2 border-t border-border pt-4 sm:flex-row sm:justify-end sm:gap-3">
                <Button
                  type="button"
                  variant="outline"
                  className="w-full sm:w-auto"
                  onClick={() => setModalOpen(false)}
                >
                  Cancel
                </Button>
                <Button type="submit" disabled={saving} className="w-full sm:w-auto">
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
