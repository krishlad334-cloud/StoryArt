'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  CheckSquare,
  FileText,
  FolderPlus,
  ImagePlus,
  Layers,
  Loader2,
  Sparkles,
  Square,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { GallerySelect } from '@/components/ui/GallerySelect';
import { SafeImage } from '@/components/ui/SafeImage';
import { Badge, Button, Input } from '@/components/ui/primitives';
import { apiFetch } from '@/lib/api';
import { cn, formatINR } from '@/lib/utils';
import { useStoryArtStore } from '@/store/useStore';
import { Category, Product } from '@/types';

export type BulkProductLine = 'canvas' | 'roller_blind';
export type BulkImportMode = 'individual_products' | 'single_product_gallery';
export type PdfExtractMode = 'auto' | 'embedded' | 'pages';
export type ProductOrientation = 'portrait' | 'landscape' | 'square' | 'panoramic';

interface StagedImportItem {
  localId: string;
  selected: boolean;
  sourceLabel: string;
  title: string;
  sku: string;
  imageUrl: string;
  publicId?: string;
  width?: number;
  height?: number;
  orientation: ProductOrientation;
  productLine: BulkProductLine;
  categoryId: string;
  basePrice: number;
  stock: number;
}

interface BulkImportModalProps {
  open: boolean;
  categories: Category[];
  existingProducts: Product[];
  onClose: () => void;
  onImported: () => void;
}

function inferOrientation(width?: number, height?: number): ProductOrientation {
  if (!width || !height) return 'portrait';
  const ratio = width / height;
  if (ratio >= 1.75) return 'panoramic';
  if (ratio >= 1.12) return 'landscape';
  if (ratio <= 0.89) return 'portrait';
  return 'square';
}

function humanizeFilename(name: string): string {
  const stem = name
    .replace(/\.[^.]+$/, '')
    .replace(/[_-]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (!stem) return 'Studio Artwork';
  return stem
    .split(' ')
    .filter(Boolean)
    .slice(0, 7)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ');
}

function measureImageFile(file: File): Promise<{ width: number; height: number }> {
  return new Promise((resolve) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new window.Image();
    img.onload = () => {
      const dims = { width: img.naturalWidth || 0, height: img.naturalHeight || 0 };
      URL.revokeObjectURL(objectUrl);
      resolve(dims);
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      resolve({ width: 0, height: 0 });
    };
    img.src = objectUrl;
  });
}

async function renderPdfPagesAsImages(
  pdfFile: File,
  folder: string,
  maxPages: number,
  onProgress: (msg: string) => void
): Promise<
  Array<{
    url: string;
    publicId: string;
    width: number;
    height: number;
    orientation: ProductOrientation;
    suggestedTitle: string;
  }>
> {
  const pdfjs = await import('pdfjs-dist/legacy/build/pdf.mjs');
  pdfjs.GlobalWorkerOptions.workerSrc = '/workers/pdf.worker.min.mjs';

  const arrayBuffer = await pdfFile.arrayBuffer();
  const loadingTask = pdfjs.getDocument({ data: arrayBuffer });
  const pdf = await loadingTask.promise;

  const pageCount = Math.min(pdf.numPages, maxPages);
  const baseTitle = humanizeFilename(pdfFile.name);
  const results: Array<{
    url: string;
    publicId: string;
    width: number;
    height: number;
    orientation: ProductOrientation;
    suggestedTitle: string;
  }> = [];

  for (let pageNo = 1; pageNo <= pageCount; pageNo += 1) {
    onProgress(`Rendering PDF page ${pageNo} of ${pageCount}...`);
    const page = await pdf.getPage(pageNo);
    const baseViewport = page.getViewport({ scale: 1 });
    const targetScale = Math.min(2.2, Math.max(1.2, 1400 / Math.max(1, baseViewport.width)));
    const viewport = page.getViewport({ scale: targetScale });

    const canvas = document.createElement('canvas');
    canvas.width = Math.round(viewport.width);
    canvas.height = Math.round(viewport.height);
    const ctx = canvas.getContext('2d');
    if (!ctx) continue;

    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    await page.render({ canvasContext: ctx, viewport, canvas }).promise;

    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob((b) => resolve(b), 'image/jpeg', 0.9)
    );
    if (!blob) continue;

    const fd = new FormData();
    fd.append('folder', folder);
    fd.append(
      'image',
      new File([blob], `${baseTitle.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-p${pageNo}.jpg`, {
        type: 'image/jpeg',
      })
    );

    const uploaded = await apiFetch<{ url: string; publicId: string }>('/uploads/admin-media', {
      method: 'POST',
      body: fd,
    });

    results.push({
      url: uploaded.data.url,
      publicId: uploaded.data.publicId,
      width: canvas.width,
      height: canvas.height,
      orientation: inferOrientation(canvas.width, canvas.height),
      suggestedTitle: `${baseTitle} — Page ${String(pageNo).padStart(2, '0')}`,
    });
  }

  return results;
}

export function BulkImportModal({
  open,
  categories,
  existingProducts,
  onClose,
  onImported,
}: BulkImportModalProps) {
  const pushToast = useStoryArtStore((s) => s.pushToast);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const rollerBlindCategory = useMemo(
    () => categories.find((c) => c.slug === 'roller-blinds'),
    [categories]
  );
  const defaultCanvasCategory = useMemo(
    () =>
      categories.find((c) => c.slug === 'canvas-art') ||
      categories.find((c) => c.slug !== 'roller-blinds') ||
      categories[0],
    [categories]
  );

  const [productLine, setProductLine] = useState<BulkProductLine>('canvas');
  const [importMode, setImportMode] = useState<BulkImportMode>('individual_products');
  const [pdfMode, setPdfMode] = useState<PdfExtractMode>('auto');
  const [defaultCategoryId, setDefaultCategoryId] = useState('');
  const [defaultStatus, setDefaultStatus] = useState<'published' | 'draft'>('published');
  const [defaultPrice, setDefaultPrice] = useState<number>(4990);
  const [defaultStock, setDefaultStock] = useState<number>(15);

  const [singleTargetProductId, setSingleTargetProductId] = useState('');
  const [singleProductTitle, setSingleProductTitle] = useState('');

  const [mounted, setMounted] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [stagedItems, setStagedItems] = useState<StagedImportItem[]>([]);
  const [extracting, setExtracting] = useState(false);
  const [progressText, setProgressText] = useState('');
  const [statusNotice, setStatusNotice] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!open) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const preferredCat =
      productLine === 'roller_blind'
        ? rollerBlindCategory?._id || defaultCanvasCategory?._id || ''
        : defaultCanvasCategory?._id || '';
    if (!defaultCategoryId && preferredCat) {
      setDefaultCategoryId(preferredCat);
    }
  }, [open, productLine, rollerBlindCategory, defaultCanvasCategory, defaultCategoryId]);

  if (!open || !mounted) return null;

  const handleProductLineSwitch = (nextLine: BulkProductLine) => {
    setProductLine(nextLine);
    const nextCat =
      nextLine === 'roller_blind'
        ? rollerBlindCategory?._id || defaultCategoryId
        : defaultCanvasCategory?._id || defaultCategoryId;
    if (nextCat) setDefaultCategoryId(nextCat);
    setDefaultPrice(nextLine === 'roller_blind' ? 3490 : 4990);
  };

  const handleCancelModal = async () => {
    const unsavedPublicIds = stagedItems
      .map((i) => i.publicId)
      .filter((id): id is string => Boolean(id));
    if (unsavedPublicIds.length > 0) {
      void apiFetch('/admin/products/bulk-discard', {
        method: 'POST',
        body: JSON.stringify({ publicIds: unsavedPublicIds }),
      }).catch(() => undefined);
    }
    setStagedItems([]);
    setProgressText('');
    setStatusNotice('');
    onClose();
  };

  const processSelectedFiles = async (files: File[]) => {
    if (files.length === 0) return;
    const remainingSlots = Math.max(0, 30 - stagedItems.length);
    if (remainingSlots <= 0) {
      pushToast({
        title: 'Batch limit reached (30 items max)',
        description: 'Import the current batch first before adding more photos.',
        variant: 'error',
      });
      return;
    }

    setExtracting(true);
    const activeCategoryId =
      defaultCategoryId ||
      (productLine === 'roller_blind'
        ? rollerBlindCategory?._id || categories[0]?._id || ''
        : defaultCanvasCategory?._id || categories[0]?._id || '');
    const uploadFolder = productLine === 'roller_blind' ? 'story-art/products' : 'story-art/gallery';
    const skuPrefix = productLine === 'roller_blind' ? 'SA-RBL' : 'SA-CAN';
    const baseSeq = stagedItems.length;

    const added: StagedImportItem[] = [];

    try {
      const pdfFiles = files.filter(
        (f) => f.type === 'application/pdf' || /\.pdf$/i.test(f.name)
      );
      const imageFiles = files
        .filter((f) => ['image/jpeg', 'image/jpg', 'image/png', 'image/webp'].includes(f.type))
        .slice(0, remainingSlots);

      if (imageFiles.length > 0) {
        for (let idx = 0; idx < imageFiles.length; idx += 1) {
          const file = imageFiles[idx];
          setProgressText(`Uploading image ${idx + 1} of ${imageFiles.length}...`);
          const dims = await measureImageFile(file);
          const fd = new FormData();
          fd.append('folder', uploadFolder);
          fd.append('image', file);
          const res = await apiFetch<{ url: string; publicId: string }>('/uploads/admin-media', {
            method: 'POST',
            body: fd,
          });
          const seqNum = baseSeq + added.length + 1;
          added.push({
            localId: `${Date.now()}-${seqNum}-${Math.random().toString(36).slice(2, 6)}`,
            selected: true,
            sourceLabel: file.name,
            title: humanizeFilename(file.name),
            sku: `${skuPrefix}-${Date.now().toString().slice(-3)}${String(seqNum).padStart(2, '0')}`,
            imageUrl: res.data.url,
            publicId: res.data.publicId,
            width: dims.width || undefined,
            height: dims.height || undefined,
            orientation: inferOrientation(dims.width, dims.height),
            productLine,
            categoryId: activeCategoryId,
            basePrice: defaultPrice,
            stock: defaultStock,
          });
        }
      }

      for (const pdfFile of pdfFiles) {
        const availableForPdf = Math.max(0, 30 - stagedItems.length - added.length);
        if (availableForPdf <= 0) break;

        let pdfExtracted: Array<{
          url: string;
          publicId: string;
          width: number;
          height: number;
          orientation: ProductOrientation;
          suggestedTitle: string;
        }> = [];

        if (pdfMode === 'auto' || pdfMode === 'embedded') {
          setProgressText(`Extracting embedded photos from ${pdfFile.name}...`);
          const fd = new FormData();
          fd.append('productLine', productLine);
          fd.append('file', pdfFile);

          const res = await apiFetch<{
            totalExtracted: number;
            fallbackRecommended: boolean;
            extracted: Array<{
              index: number;
              url: string;
              publicId: string;
              width: number;
              height: number;
              orientation: ProductOrientation;
              suggestedTitle: string;
            }>;
          }>('/admin/products/bulk-extract-pdf', {
            method: 'POST',
            body: fd,
          });

          pdfExtracted = res.data.extracted.slice(0, availableForPdf);
        }

        if (pdfMode === 'pages' || (pdfMode === 'auto' && pdfExtracted.length === 0)) {
          const renderedPages = await renderPdfPagesAsImages(
            pdfFile,
            uploadFolder,
            availableForPdf,
            setProgressText
          );
          pdfExtracted = renderedPages;
        }

        if (pdfExtracted.length === 0) {
          pushToast({
            title: `No photos extracted from ${pdfFile.name}`,
            description: 'Try switching PDF Mode to "Render PDF Pages" or upload JPG/PNG images.',
            variant: 'error',
          });
          continue;
        }

        for (const img of pdfExtracted) {
          const seqNum = baseSeq + added.length + 1;
          added.push({
            localId: `${Date.now()}-${seqNum}-${Math.random().toString(36).slice(2, 6)}`,
            selected: true,
            sourceLabel: pdfFile.name,
            title: img.suggestedTitle,
            sku: `${skuPrefix}-${Date.now().toString().slice(-3)}${String(seqNum).padStart(2, '0')}`,
            imageUrl: img.url,
            publicId: img.publicId,
            width: img.width,
            height: img.height,
            orientation: img.orientation,
            productLine,
            categoryId: activeCategoryId,
            basePrice: defaultPrice,
            stock: defaultStock,
          });
        }
      }

      if (added.length > 0) {
        setStagedItems((prev) => [...prev, ...added]);
        setStatusNotice(
          `Ready to review ${added.length} extracted photo${added.length === 1 ? '' : 's'} below`
        );
      }
    } catch (err) {
      pushToast({
        title: 'Extraction failed',
        description: err instanceof Error ? err.message : undefined,
        variant: 'error',
      });
    } finally {
      setExtracting(false);
      setProgressText('');
    }
  };

  const applyDefaultsToSelected = () => {
    setStagedItems((prev) =>
      prev.map((item) => {
        if (!item.selected) return item;
        return {
          ...item,
          productLine,
          categoryId: defaultCategoryId || item.categoryId,
          basePrice: defaultPrice,
          stock: defaultStock,
        };
      })
    );
    setStatusNotice(
      `Applied ${productLine === 'roller_blind' ? 'Roller Blinds' : 'Canvas'} defaults to checked items`
    );
  };

  const removeStagedItem = (localId: string) => {
    const target = stagedItems.find((i) => i.localId === localId);
    if (target?.publicId) {
      void apiFetch('/admin/products/bulk-discard', {
        method: 'POST',
        body: JSON.stringify({ publicIds: [target.publicId] }),
      }).catch(() => undefined);
    }
    setStagedItems((prev) => prev.filter((i) => i.localId !== localId));
  };

  const selectedItems = stagedItems.filter((i) => i.selected);

  const handleBulkSave = async () => {
    if (selectedItems.length === 0) {
      pushToast({ title: 'Select at least one extracted photo to import', variant: 'error' });
      return;
    }

    if (
      importMode === 'single_product_gallery' &&
      !singleTargetProductId &&
      !singleProductTitle.trim() &&
      !selectedItems[0]?.title.trim()
    ) {
      pushToast({ title: 'Enter a product title or choose an existing product', variant: 'error' });
      return;
    }

    setSaving(true);
    try {
      const unusedPublicIds = stagedItems
        .filter((i) => !i.selected && i.publicId)
        .map((i) => i.publicId as string);

      const res = await apiFetch<{
        createdCount: number;
        updatedCount: number;
      }>('/admin/products/bulk-import', {
        method: 'POST',
        body: JSON.stringify({
          mode: importMode,
          productLine,
          defaultCategoryId: defaultCategoryId || undefined,
          defaultStatus,
          defaultBasePrice: defaultPrice,
          defaultStock,
          targetProductId:
            importMode === 'single_product_gallery' && singleTargetProductId
              ? singleTargetProductId
              : undefined,
          singleProductTitle:
            importMode === 'single_product_gallery' && !singleTargetProductId
              ? singleProductTitle.trim() || selectedItems[0].title
              : undefined,
          unusedPublicIds,
          items: selectedItems.map((item) => ({
            title: item.title.trim() || 'Untitled Artwork',
            sku: item.sku.trim() || undefined,
            imageUrl: item.imageUrl,
            publicId: item.publicId,
            productLine: item.productLine,
            categoryId: item.categoryId || undefined,
            basePrice: Number(item.basePrice) || defaultPrice,
            stock: Math.max(0, Number(item.stock)),
            orientation: item.orientation,
            status: defaultStatus,
          })),
        }),
      });

      pushToast({
        title:
          res.data.updatedCount > 0
            ? 'Gallery images added to existing product'
            : `Imported ${res.data.createdCount} ${productLine === 'roller_blind' ? 'Roller Blind' : 'Canvas'} product${res.data.createdCount === 1 ? '' : 's'}!`,
        variant: 'success',
      });
      setStagedItems([]);
      setStatusNotice('');
      onImported();
      onClose();
    } catch (err) {
      pushToast({
        title: 'Bulk import failed',
        description: err instanceof Error ? err.message : undefined,
        variant: 'error',
      });
    } finally {
      setSaving(false);
    }
  };

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="bulk-import-modal-title"
      className="fixed inset-0 z-[90] flex items-stretch justify-center bg-brown/55 p-0 backdrop-blur-sm sm:items-center sm:p-4"
    >
      <div className="flex h-full w-full max-w-5xl flex-col overflow-hidden rounded-none bg-white shadow-elevated sm:h-auto sm:max-h-[92vh] sm:rounded-[4px]">
        {/* Header */}
        <div className="flex shrink-0 items-center justify-between gap-3 border-b border-border bg-white px-4 py-3 sm:px-6 sm:py-3.5">
          <div className="min-w-0">
            <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-terracotta">
              Catalog Automation
            </p>
            <h2
              id="bulk-import-modal-title"
              className="truncate font-serif text-lg font-medium text-brown sm:text-2xl"
            >
              Bulk Import Canvas &amp; Roller Blinds
            </h2>
          </div>
          <button
            type="button"
            onClick={() => void handleCancelModal()}
            aria-label="Close bulk import modal"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[3px] border border-border/70 bg-ivory/60 text-brown-muted hover:bg-champagne/50 hover:text-brown"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 space-y-4 overflow-y-auto p-3.5 text-xs sm:space-y-5 sm:p-6">
          {/* 1. Target Line & Import Mode Controls */}
          <div className="grid gap-3 rounded-[4px] border border-border bg-[#FBF9F4] p-3 sm:gap-4 sm:p-4 sm:grid-cols-2">
            <div>
              <span className="mb-1.5 block text-[10px] font-semibold uppercase tracking-wider text-brown sm:mb-2 sm:text-[11px]">
                1. Product Line Preset
              </span>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => handleProductLineSwitch('canvas')}
                  className={cn(
                    'flex items-center justify-center gap-1.5 rounded-[3px] border px-2.5 py-2 text-xs font-semibold transition-colors sm:px-3 sm:py-2.5',
                    productLine === 'canvas'
                      ? 'border-brown bg-brown text-white shadow-xs'
                      : 'border-border bg-white text-brown hover:bg-ivory'
                  )}
                >
                  <Sparkles className="h-3.5 w-3.5 shrink-0" />
                  <span>Canvas Artworks</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleProductLineSwitch('roller_blind')}
                  className={cn(
                    'flex items-center justify-center gap-1.5 rounded-[3px] border px-2.5 py-2 text-xs font-semibold transition-colors sm:px-3 sm:py-2.5',
                    productLine === 'roller_blind'
                      ? 'border-brown bg-brown text-white shadow-xs'
                      : 'border-border bg-white text-brown hover:bg-ivory'
                  )}
                >
                  <Layers className="h-3.5 w-3.5 shrink-0" />
                  <span>Roller Blinds</span>
                </button>
              </div>
            </div>

            <div>
              <span className="mb-1.5 block text-[10px] font-semibold uppercase tracking-wider text-brown sm:mb-2 sm:text-[11px]">
                2. Import Layout Mode
              </span>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setImportMode('individual_products')}
                  className={cn(
                    'flex items-center justify-center gap-1.5 rounded-[3px] border px-2 py-2 text-[11px] font-semibold transition-colors sm:px-2.5 sm:py-2.5 sm:text-xs',
                    importMode === 'individual_products'
                      ? 'border-terracotta bg-terracotta text-white shadow-xs'
                      : 'border-border bg-white text-brown hover:bg-ivory'
                  )}
                >
                  <FolderPlus className="h-3.5 w-3.5 shrink-0" />
                  <span>1 Product / Photo</span>
                </button>
                <button
                  type="button"
                  onClick={() => setImportMode('single_product_gallery')}
                  className={cn(
                    'flex items-center justify-center gap-1.5 rounded-[3px] border px-2 py-2 text-[11px] font-semibold transition-colors sm:px-2.5 sm:py-2.5 sm:text-xs',
                    importMode === 'single_product_gallery'
                      ? 'border-terracotta bg-terracotta text-white shadow-xs'
                      : 'border-border bg-white text-brown hover:bg-ivory'
                  )}
                >
                  <ImagePlus className="h-3.5 w-3.5 shrink-0" />
                  <span>Gallery Into 1</span>
                </button>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5 sm:col-span-2 sm:grid-cols-4 sm:gap-3">
              <div>
                <label className="mb-1 block text-[11px] font-medium text-brown">
                  Default Category
                </label>
                <GallerySelect
                  value={defaultCategoryId}
                  onChange={setDefaultCategoryId}
                  ariaLabel="Bulk default category"
                  options={categories.map((c) => ({ value: c._id, label: c.name }))}
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-medium text-brown">
                  Default Price (₹)
                </label>
                <Input
                  type="number"
                  min={100}
                  value={defaultPrice}
                  onChange={(e) => setDefaultPrice(Math.max(0, Number(e.target.value)))}
                  className="h-10 bg-white sm:h-11"
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-medium text-brown">
                  Default Stock
                </label>
                <Input
                  type="number"
                  min={0}
                  value={defaultStock}
                  onChange={(e) => setDefaultStock(Math.max(0, Number(e.target.value)))}
                  className="h-10 bg-white sm:h-11"
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-medium text-brown">
                  Initial Status
                </label>
                <GallerySelect
                  value={defaultStatus}
                  onChange={(val) => setDefaultStatus(val as 'published' | 'draft')}
                  ariaLabel="Bulk default status"
                  options={[
                    { value: 'published', label: 'Published (Live)' },
                    { value: 'draft', label: 'Draft (Review First)' },
                  ]}
                />
              </div>
            </div>

            {importMode === 'single_product_gallery' && (
              <div className="grid gap-3 border-t border-border/70 pt-3 sm:col-span-2 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block font-medium text-brown">
                    Append to Existing Product (Optional)
                  </label>
                  <GallerySelect
                    value={singleTargetProductId}
                    onChange={setSingleTargetProductId}
                    ariaLabel="Existing product for gallery"
                    options={[
                      { value: '', label: 'Create a New Multi-Image Product' },
                      ...existingProducts.map((p) => ({
                        value: p._id,
                        label: `${p.title} (${p.sku})`,
                      })),
                    ]}
                  />
                </div>
                {!singleTargetProductId && (
                  <div>
                    <label className="mb-1 block font-medium text-brown">
                      New Product Title
                    </label>
                    <Input
                      value={singleProductTitle}
                      onChange={(e) => setSingleProductTitle(e.target.value)}
                      placeholder="e.g. Emerald Botanical Trellis Roller Blind"
                      className="bg-white"
                    />
                  </div>
                )}
              </div>
            )}
          </div>

          {/* 2. Upload Dropzone for Bulk Images & PDF Catalogs */}
          <div
            onDragOver={(e) => {
              e.preventDefault();
              if (!extracting) setIsDragging(true);
            }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={(e) => {
              e.preventDefault();
              setIsDragging(false);
              if (extracting) return;
              const dropped = Array.from(e.dataTransfer.files || []);
              void processSelectedFiles(dropped);
            }}
            className={cn(
              'rounded-[4px] border border-dashed p-4 text-center transition-colors sm:p-5',
              isDragging
                ? 'border-terracotta bg-champagne/35'
                : 'border-brown/45 bg-ivory/45'
            )}
          >
            <div className="mx-auto flex max-w-xl flex-col items-center">
              <div className="flex h-10 w-10 items-center justify-center rounded-full bg-champagne text-brown sm:h-11 sm:w-11">
                {extracting ? (
                  <Loader2 className="h-5 w-5 animate-spin text-terracotta" />
                ) : (
                  <Upload className="h-5 w-5" />
                )}
              </div>
              <p className="mt-2 text-sm font-semibold text-brown">
                Upload Single/Multiple Images or a Multi-Photo PDF Catalog
              </p>
              <p className="mt-1 text-[11px] text-brown-muted sm:text-xs">
                Drag &amp; drop or browse JPG, PNG, WEBP images (1 or many) and PDF catalogs containing multiple photos. Up to 30 items per batch.
              </p>

              <div className="mt-3 flex flex-wrap items-center justify-center gap-2">
                <span className="text-[11px] font-medium text-brown-muted">PDF Extraction:</span>
                {([
                  { id: 'auto', label: 'Auto (Photos First)' },
                  { id: 'embedded', label: 'Embedded Photos' },
                  { id: 'pages', label: 'Render PDF Pages' },
                ] as const).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setPdfMode(opt.id)}
                    className={cn(
                      'rounded-[2px] border px-2.5 py-1 text-[11px] font-medium transition-colors',
                      pdfMode === opt.id
                        ? 'border-brown bg-brown text-white'
                        : 'border-border bg-white text-brown-muted hover:text-brown'
                    )}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>

              <div className="mt-4 flex flex-wrap items-center justify-center gap-2.5">
                <input
                  ref={fileInputRef}
                  type="file"
                  multiple
                  accept="image/jpeg,image/png,image/webp,application/pdf,.pdf"
                  disabled={extracting}
                  className="sr-only"
                  aria-label="Choose bulk images or PDF catalog"
                  onChange={(e) => {
                    const chosen = Array.from(e.target.files || []);
                    e.target.value = '';
                    void processSelectedFiles(chosen);
                  }}
                />
                <Button
                  type="button"
                  disabled={extracting}
                  onClick={() => fileInputRef.current?.click()}
                >
                  {extracting ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <FileText className="h-4 w-4" />
                  )}
                  {extracting
                    ? progressText || 'Extracting Media...'
                    : 'Choose Images or PDF Catalog'}
                </Button>
                {stagedItems.length > 0 && (
                  <Button
                    type="button"
                    variant="outline"
                    disabled={extracting}
                    onClick={applyDefaultsToSelected}
                  >
                    Apply Defaults to Checked
                  </Button>
                )}
              </div>
            </div>
          </div>

          {/* 3. Extracted Staging Queue */}
          {stagedItems.length > 0 && (
            <div className="space-y-3">
              {statusNotice && (
                <div className="flex items-center justify-between gap-2 rounded-[3px] border border-[#BFD3C8] bg-[#EEF5F0] px-3 py-2 text-[11px] font-medium text-[#1D5B3E]">
                  <span>{statusNotice}</span>
                  <button
                    type="button"
                    onClick={() => setStatusNotice('')}
                    aria-label="Dismiss status notice"
                    className="text-[#1D5B3E]/70 hover:text-[#1D5B3E]"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              )}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="font-semibold text-brown">
                    Staged Items ({selectedItems.length} of {stagedItems.length} selected)
                  </span>
                  <Badge variant="champagne">
                    Default: {formatINR(defaultPrice)}
                  </Badge>
                </div>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      setStagedItems((prev) => prev.map((i) => ({ ...i, selected: true })))
                    }
                    className="text-xs font-medium text-brown underline hover:text-terracotta"
                  >
                    Select All
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setStagedItems((prev) => prev.map((i) => ({ ...i, selected: false })))
                    }
                    className="text-xs font-medium text-brown-muted underline hover:text-brown"
                  >
                    Deselect All
                  </button>
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                {stagedItems.map((item) => (
                  <div
                    key={item.localId}
                    className={cn(
                      'flex flex-col gap-3 rounded-[4px] border p-3 transition-colors',
                      item.selected
                        ? 'border-border bg-white shadow-card'
                        : 'border-border/50 bg-ivory/40 opacity-65'
                    )}
                  >
                    <div className="flex items-start gap-3">
                      <button
                        type="button"
                        onClick={() =>
                          setStagedItems((prev) =>
                            prev.map((x) =>
                              x.localId === item.localId ? { ...x, selected: !x.selected } : x
                            )
                          )
                        }
                        aria-label={`Toggle selection for ${item.title}`}
                        className="mt-1 shrink-0 text-brown hover:text-terracotta"
                      >
                        {item.selected ? (
                          <CheckSquare className="h-4 w-4 text-terracotta" />
                        ) : (
                          <Square className="h-4 w-4" />
                        )}
                      </button>

                      <SafeImage
                        src={item.imageUrl}
                        fallbackSeed={item.title}
                        alt={item.title}
                        className="h-20 w-16 shrink-0 rounded-[3px] border border-border bg-[#FBF9F4] object-cover"
                      />

                      <div className="min-w-0 flex-1 space-y-2">
                        <div className="flex items-start justify-between gap-2">
                          <Input
                            value={item.title}
                            onChange={(e) =>
                              setStagedItems((prev) =>
                                prev.map((x) =>
                                  x.localId === item.localId ? { ...x, title: e.target.value } : x
                                )
                              )
                            }
                            aria-label="Staged product title"
                            className="h-8 text-xs font-semibold"
                          />
                          <button
                            type="button"
                            onClick={() => removeStagedItem(item.localId)}
                            aria-label={`Remove ${item.title}`}
                            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[3px] border border-border text-[#9E4747] hover:bg-[#F8E4E4]"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>

                        <div className="flex flex-wrap items-center gap-1.5 text-[10px] text-brown-muted">
                          <span className="max-w-[160px] truncate">{item.sourceLabel}</span>
                          {item.width && item.height && (
                            <span>
                              · {item.width}×{item.height}px
                            </span>
                          )}
                          <Badge variant="champagne" className="capitalize">
                            {item.orientation}
                          </Badge>
                        </div>
                      </div>
                    </div>

                    {importMode === 'individual_products' && (
                      <div className="grid grid-cols-2 gap-2 border-t border-border/60 pt-2.5 sm:grid-cols-4">
                        <div>
                          <label className="mb-0.5 block text-[10px] text-brown-muted">Line</label>
                          <select
                            value={item.productLine}
                            onChange={(e) => {
                              const nextLine = e.target.value as BulkProductLine;
                              const nextCat =
                                nextLine === 'roller_blind'
                                  ? rollerBlindCategory?._id || item.categoryId
                                  : defaultCanvasCategory?._id || item.categoryId;
                              setStagedItems((prev) =>
                                prev.map((x) =>
                                  x.localId === item.localId
                                    ? { ...x, productLine: nextLine, categoryId: nextCat }
                                    : x
                                )
                              );
                            }}
                            aria-label="Staged product line"
                            className="h-8 w-full rounded-[3px] border border-border bg-white px-2 text-[11px] text-brown"
                          >
                            <option value="canvas">Canvas</option>
                            <option value="roller_blind">Roller Blind</option>
                          </select>
                        </div>
                        <div>
                          <label className="mb-0.5 block text-[10px] text-brown-muted">
                            Category
                          </label>
                          <select
                            value={item.categoryId}
                            onChange={(e) =>
                              setStagedItems((prev) =>
                                prev.map((x) =>
                                  x.localId === item.localId
                                    ? { ...x, categoryId: e.target.value }
                                    : x
                                )
                              )
                            }
                            aria-label="Staged category"
                            className="h-8 w-full rounded-[3px] border border-border bg-white px-2 text-[11px] text-brown"
                          >
                            {categories.map((cat) => (
                              <option key={cat._id} value={cat._id}>
                                {cat.name}
                              </option>
                            ))}
                          </select>
                        </div>
                        <div>
                          <label className="mb-0.5 block text-[10px] text-brown-muted">
                            Price (₹)
                          </label>
                          <Input
                            type="number"
                            min={100}
                            value={item.basePrice}
                            onChange={(e) =>
                              setStagedItems((prev) =>
                                prev.map((x) =>
                                  x.localId === item.localId
                                    ? { ...x, basePrice: Number(e.target.value) }
                                    : x
                                )
                              )
                            }
                            className="h-8 text-[11px]"
                          />
                        </div>
                        <div>
                          <label className="mb-0.5 block text-[10px] text-brown-muted">Stock</label>
                          <Input
                            type="number"
                            min={0}
                            value={item.stock}
                            onChange={(e) =>
                              setStagedItems((prev) =>
                                prev.map((x) =>
                                  x.localId === item.localId
                                    ? { ...x, stock: Math.max(0, Number(e.target.value)) }
                                    : x
                                )
                              )
                            }
                            className="h-8 text-[11px]"
                          />
                        </div>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Sticky Footer */}
        <div className="safe-pb flex shrink-0 flex-wrap items-center justify-between gap-2.5 border-t border-border bg-[#FBF9F4] px-4 py-3 sm:gap-3 sm:px-6 sm:py-3.5">
          <span className="text-[11px] text-brown-muted sm:text-xs">
            {selectedItems.length > 0
              ? importMode === 'single_product_gallery'
                ? `${selectedItems.length} photo(s) ready to combine into 1 product`
                : `${selectedItems.length} product(s) configured with variants & stock`
              : 'Upload images or a PDF catalog above to begin'}
          </span>
          <div className="flex w-full gap-2.5 sm:w-auto">
            <Button
              type="button"
              variant="outline"
              onClick={() => void handleCancelModal()}
              className="flex-1 sm:flex-none"
            >
              Cancel
            </Button>
            <Button
              type="button"
              disabled={saving || extracting || selectedItems.length === 0}
              onClick={() => void handleBulkSave()}
              className="flex-1 sm:flex-none"
            >
              {saving && <Loader2 className="h-4 w-4 animate-spin" />}
              {saving
                ? 'Importing Catalog...'
                : importMode === 'single_product_gallery'
                  ? `Save ${selectedItems.length} Photo Gallery`
                  : `Import ${selectedItems.length} Product${selectedItems.length === 1 ? '' : 's'}`}
            </Button>
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
}
