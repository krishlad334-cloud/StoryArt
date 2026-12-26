'use client';

import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { Download, FilePenLine, FileText, Loader2, X } from 'lucide-react';
import { GallerySelect } from '@/components/ui/GallerySelect';
import { Button } from '@/components/ui/primitives';
import { getApiBaseUrl, getStoredAccessToken } from '@/lib/api';
import { cn } from '@/lib/utils';
import { useStoryArtStore } from '@/store/useStore';
import { Category } from '@/types';

type ExportFormat = 'pdf' | 'docx';
type ExportScope = 'all' | 'current' | 'canvas' | 'roller_blind';

interface ExportProductsModalProps {
  open: boolean;
  categories: Category[];
  activeStatus: 'all' | 'published' | 'draft' | 'archived';
  activeSearch: string;
  onClose: () => void;
}

export function ExportProductsModal({
  open,
  categories,
  activeStatus,
  activeSearch,
  onClose,
}: ExportProductsModalProps) {
  const pushToast = useStoryArtStore((s) => s.pushToast);

  const [mounted, setMounted] = useState(false);
  const [format, setFormat] = useState<ExportFormat>('pdf');
  const [scope, setScope] = useState<ExportScope>('all');
  const [categoryId, setCategoryId] = useState('');
  const [downloading, setDownloading] = useState(false);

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

  if (!open || !mounted) return null;

  const handleDownload = async () => {
    setDownloading(true);
    try {
      const params = new URLSearchParams({
        format,
        canvasOnly: 'true',
      });

      if (scope === 'current') {
        params.set('status', activeStatus);
        if (activeSearch.trim()) params.set('search', activeSearch.trim());
      } else {
        params.set('status', 'all');
        if (scope === 'canvas' || scope === 'roller_blind') {
          params.set('productLine', scope);
        }
      }

      if (categoryId) {
        params.set('category', categoryId);
      }

      const token = getStoredAccessToken();
      const res = await fetch(`${getApiBaseUrl()}/admin/products/export?${params.toString()}`, {
        credentials: 'include',
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      });

      if (!res.ok) {
        let message = `Could not export ${format.toUpperCase()} catalog`;
        try {
          const body = (await res.json()) as { message?: string };
          if (body?.message) message = body.message;
        } catch {
          // ignore JSON parse failure
        }
        throw new Error(message);
      }

      const blob = await res.blob();
      const disposition = res.headers.get('content-disposition') || '';
      const filenameMatch = disposition.match(/filename="?([^"]+)"?/i);
      const fallbackName = `storyart-products-catalog.${format}`;
      const filename = filenameMatch?.[1] || fallbackName;

      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = filename;
      document.body.appendChild(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1500);

      pushToast({
        title: `${format === 'pdf' ? 'PDF' : 'Word (.docx)'} catalog downloaded`,
        description: 'Formatted 4 products per page with image aspect-ratio sizing.',
        variant: 'success',
      });
      onClose();
    } catch (err) {
      pushToast({
        title: 'Export failed',
        description: err instanceof Error ? err.message : undefined,
        variant: 'error',
      });
    } finally {
      setDownloading(false);
    }
  };

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="export-products-modal-title"
      className="fixed inset-0 z-[90] flex items-end justify-center bg-brown/55 p-0 backdrop-blur-sm sm:items-center sm:p-4"
    >
      <div className="flex w-full max-w-lg flex-col overflow-hidden rounded-t-xl bg-white shadow-elevated sm:rounded-[4px]">
        {/* Header */}
        <div className="flex items-center justify-between gap-3 border-b border-border bg-white px-4 py-3.5 sm:px-6">
          <div className="min-w-0">
            <h2
              id="export-products-modal-title"
              className="truncate font-serif text-lg font-medium text-brown sm:text-xl"
            >
              Export Products
            </h2>
            <p className="mt-0.5 text-[11px] text-brown-muted sm:text-xs">
              4 photos per page · Automatically fitted by image size
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close export modal"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[3px] border border-border/70 bg-ivory/60 text-brown-muted hover:bg-champagne/50 hover:text-brown"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Body */}
        <div className="space-y-4 p-4 text-xs sm:p-6">
          {/* Format */}
          <div>
            <span className="mb-2 block text-[11px] font-semibold text-brown">
              1. File Format
            </span>
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => setFormat('pdf')}
                className={cn(
                  'flex flex-col items-start gap-1 rounded-[4px] border p-3 text-left transition-colors',
                  format === 'pdf'
                    ? 'border-brown bg-brown text-white shadow-xs'
                    : 'border-border bg-white text-brown hover:bg-ivory'
                )}
              >
                <div className="flex items-center gap-1.5 text-xs font-semibold">
                  <FileText className="h-4 w-4 shrink-0" />
                  <span>PDF (.pdf)</span>
                </div>
                <span
                  className={cn(
                    'text-[11px]',
                    format === 'pdf' ? 'text-ivory/80' : 'text-brown-muted'
                  )}
                >
                  Ready to print &amp; share
                </span>
              </button>

              <button
                type="button"
                onClick={() => setFormat('docx')}
                className={cn(
                  'flex flex-col items-start gap-1 rounded-[4px] border p-3 text-left transition-colors',
                  format === 'docx'
                    ? 'border-brown bg-brown text-white shadow-xs'
                    : 'border-border bg-white text-brown hover:bg-ivory'
                )}
              >
                <div className="flex items-center gap-1.5 text-xs font-semibold">
                  <FilePenLine className="h-4 w-4 shrink-0" />
                  <span>Word (.docx)</span>
                </div>
                <span
                  className={cn(
                    'text-[11px]',
                    format === 'docx' ? 'text-ivory/80' : 'text-brown-muted'
                  )}
                >
                  Edit in MS Word
                </span>
              </button>
            </div>
          </div>

          {/* Which Products */}
          <div className="space-y-3 rounded-[4px] border border-border bg-[#FBF9F4] p-3.5">
            <div>
              <span className="mb-2 block text-[11px] font-semibold text-brown">
                2. Which Products?
              </span>
              <div className="flex flex-wrap gap-2">
                {([
                  { id: 'all' as const, label: 'All Products' },
                  { id: 'canvas' as const, label: 'Canvas Art' },
                  { id: 'roller_blind' as const, label: 'Roller Blinds' },
                  ...(activeStatus !== 'all' || activeSearch.trim()
                    ? [{ id: 'current' as const, label: 'Current Filter' }]
                    : []),
                ]).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setScope(opt.id)}
                    className={cn(
                      'rounded-[3px] border px-3 py-1.5 text-xs font-medium transition-colors',
                      scope === opt.id
                        ? 'border-brown bg-brown text-white'
                        : 'border-border bg-white text-brown hover:bg-ivory'
                    )}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="mb-1 block text-[11px] font-medium text-brown-muted">
                Category (optional)
              </label>
              <GallerySelect
                value={categoryId}
                onChange={setCategoryId}
                ariaLabel="Export category filter"
                options={[
                  { value: '', label: 'All Categories' },
                  ...categories.map((cat) => ({ value: cat._id, label: cat.name })),
                ]}
              />
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="safe-pb flex items-center justify-end gap-2.5 border-t border-border bg-[#FBF9F4] px-4 py-3.5 sm:px-6">
          <Button type="button" variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button
            type="button"
            disabled={downloading}
            onClick={() => void handleDownload()}
          >
            {downloading ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Download className="h-4 w-4" />
            )}
            {downloading
              ? `Preparing ${format.toUpperCase()}...`
              : format === 'pdf'
                ? 'Download PDF'
                : 'Download Word'}
          </Button>
        </div>
      </div>
    </div>,
    document.body
  );
}
