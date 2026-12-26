'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { ExternalLink, ImagePlus, Pencil, Plus, Save, Trash2, X } from 'lucide-react';
import { Badge, Button, Input } from '@/components/ui/primitives';
import { apiFetch } from '@/lib/api';
import { resolveImageUrl } from '@/lib/utils';
import { useStoryArtStore } from '@/store/useStore';
import { Category } from '@/types';

const CATEGORY_PRESET_IMAGES = [
  { label: 'Earth Horizon Canvas', url: '/images/canvas-earth-horizon.jpg' },
  { label: 'Living Room Canvas', url: '/images/canvas-art/wall-art-living-room.jpg' },
  { label: 'Terracotta Impasto', url: '/images/impasto-terracotta-oak.jpg' },
  { label: 'Eucalyptus Diptych', url: '/images/canvas-art/eucalyptus-diptych-canvas.jpg' },
  { label: 'Emerald Roller Blind', url: '/images/roller-blinds/emerald-leaf-trellis-blind.jpg' },
];

export default function AdminCategoriesPage() {
  const [categories, setCategories] = useState<Category[]>([]);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [displayOrder, setDisplayOrder] = useState(0);
  const [image, setImage] = useState('/images/canvas-earth-horizon.jpg');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const pushToast = useStoryArtStore((s) => s.pushToast);

  const load = useCallback(() => {
    apiFetch<Category[]>('/admin/categories?canvasOnly=true')
      .then((res) => setCategories(res.data))
      .catch((err) =>
        pushToast({
          title: 'Could not load categories',
          description: err instanceof Error ? err.message : undefined,
          variant: 'error',
        })
      );
  }, [pushToast]);

  useEffect(() => {
    load();
  }, [load]);

  const resetForm = () => {
    setEditingId(null);
    setName('');
    setDescription('');
    setDisplayOrder(0);
    setImage('/images/canvas-earth-horizon.jpg');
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
      setImage(res.data.url);
      pushToast({ title: 'Category thumbnail uploaded', variant: 'success' });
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

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const payload = {
        name: name.trim(),
        description: description.trim(),
        displayOrder: Number(displayOrder),
        image: image.trim() || '/images/canvas-earth-horizon.jpg',
      };
      if (editingId) {
        await apiFetch(`/admin/categories/${editingId}`, {
          method: 'PATCH',
          body: JSON.stringify(payload),
        });
        pushToast({ title: 'Category updated on storefront', variant: 'success' });
      } else {
        await apiFetch('/admin/categories', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
        pushToast({ title: 'Category created', variant: 'success' });
      }
      resetForm();
      load();
    } catch (err) {
      pushToast({
        title: editingId ? 'Update failed' : 'Creation failed',
        description: err instanceof Error ? err.message : undefined,
        variant: 'error',
      });
    }
  };

  const startEdit = (cat: Category) => {
    setEditingId(cat._id);
    setName(cat.name);
    setDescription(cat.description || '');
    setDisplayOrder(cat.displayOrder || 0);
    setImage(cat.image || '/images/canvas-earth-horizon.jpg');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const toggleActive = async (cat: Category) => {
    try {
      await apiFetch(`/admin/categories/${cat._id}`, {
        method: 'PATCH',
        body: JSON.stringify({ isActive: !cat.isActive }),
      });
      load();
      pushToast({
        title: `${cat.name} ${!cat.isActive ? 'activated' : 'hidden'}`,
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

  const handleDelete = async (cat: Category) => {
    if (!window.confirm(`Delete category "${cat.name}"?`)) return;
    try {
      await apiFetch(`/admin/categories/${cat._id}`, { method: 'DELETE' });
      if (editingId === cat._id) resetForm();
      load();
      pushToast({ title: `Deleted "${cat.name}"`, variant: 'success' });
    } catch (err) {
      pushToast({
        title: 'Could not delete category',
        description: err instanceof Error ? err.message : undefined,
        variant: 'error',
      });
    }
  };

  return (
    <div className="space-y-6">
      <form
        onSubmit={handleSubmit}
        className="space-y-3 rounded-[4px] border border-border bg-white p-4 text-xs shadow-card sm:p-5"
      >
        <div className="flex items-center justify-between">
          <h2 className="font-serif text-lg font-medium text-brown">
            {editingId ? 'Edit Category' : 'Add Canvas / Blind Category'}
          </h2>
          {editingId && (
            <button
              type="button"
              onClick={resetForm}
              className="inline-flex items-center gap-1 text-xs font-medium text-brown-muted hover:text-brown"
            >
              <X className="h-3.5 w-3.5" /> Cancel Edit
            </button>
          )}
        </div>

        <div className="grid gap-3 sm:grid-cols-12">
          <div className="sm:col-span-4">
            <Input
              required
              placeholder="Category Name"
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          </div>
          <div className="sm:col-span-5">
            <Input
              placeholder="Description"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
          </div>
          <div className="sm:col-span-1">
            <Input
              type="number"
              placeholder="Order"
              value={displayOrder}
              onChange={(e) => setDisplayOrder(Number(e.target.value))}
            />
          </div>
          <div className="sm:col-span-2">
            <Button type="submit" className="w-full whitespace-nowrap px-4">
              {editingId ? (
                <>
                  <Save className="h-3.5 w-3.5 shrink-0" /> Save
                </>
              ) : (
                <>
                  <Plus className="h-4 w-4 shrink-0" strokeWidth={2.25} /> Add
                </>
              )}
            </Button>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 border-t border-border/60 pt-3">
          <div className="h-10 w-10 shrink-0 overflow-hidden rounded-[3px] border border-border bg-ivory">
            <Image
              src={resolveImageUrl(image)}
              alt="Category preview"
              width={40}
              height={40}
              unoptimized
              className="h-full w-full object-cover"
            />
          </div>
          <Input
            value={image}
            onChange={(e) => setImage(e.target.value)}
            placeholder="Category image URL"
            className="min-w-[200px] flex-1"
          />
          <label className="inline-flex h-10 cursor-pointer items-center gap-1.5 rounded-[3px] border border-border bg-ivory px-3 font-medium text-brown hover:bg-champagne/40">
            <ImagePlus className="h-3.5 w-3.5" />
            <span>{uploading ? 'Uploading...' : 'Upload'}</span>
            <input type="file" accept="image/*" className="hidden" onChange={handleImageUpload} />
          </label>
          <div className="flex w-full flex-wrap gap-1.5 pt-1">
            {CATEGORY_PRESET_IMAGES.map((preset) => (
              <button
                key={preset.url}
                type="button"
                onClick={() => setImage(preset.url)}
                className="rounded-[3px] border border-border bg-ivory px-2 py-1 text-[11px] text-brown hover:bg-champagne/50"
              >
                {preset.label}
              </button>
            ))}
          </div>
        </div>
      </form>

      {/* Mobile Category Cards */}
      <div className="space-y-3 md:hidden">
        {categories.map((cat) => (
          <div key={cat._id} className="rounded-[4px] border border-border bg-white p-4 shadow-card">
            <div className="flex items-start justify-between gap-3">
              <div className="flex min-w-0 items-center gap-3">
                <Image
                  src={resolveImageUrl(cat.image)}
                  alt={cat.name}
                  width={48}
                  height={48}
                  unoptimized
                  className="h-12 w-12 shrink-0 rounded-[3px] border border-border object-cover"
                />
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-brown">{cat.name}</p>
                  <p className="mt-0.5 truncate font-mono text-[11px] text-brown-muted">
                    Order #{cat.displayOrder} · {cat.slug}
                  </p>
                </div>
              </div>
              <button type="button" onClick={() => void toggleActive(cat)}>
                <Badge variant={cat.isActive ? 'sage' : 'champagne'}>
                  {cat.isActive ? 'Active' : 'Disabled'}
                </Badge>
              </button>
            </div>
            <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-border/60 pt-2.5 text-xs">
              <Link
                href={`/shop?category=${cat.slug}`}
                target="_blank"
                className="inline-flex items-center gap-1 font-medium text-brown-muted hover:text-brown"
              >
                <ExternalLink className="h-3.5 w-3.5" /> View in Shop
              </Link>
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => startEdit(cat)}
                  className="inline-flex items-center gap-1 font-medium text-brown hover:underline"
                >
                  <Pencil className="h-3.5 w-3.5" /> Edit
                </button>
                <button
                  type="button"
                  onClick={() => void handleDelete(cat)}
                  className="inline-flex items-center gap-1 font-medium text-[#9E4747]"
                >
                  <Trash2 className="h-3.5 w-3.5" /> Delete
                </button>
              </div>
            </div>
          </div>
        ))}
        {categories.length === 0 && (
          <div className="rounded-[4px] border border-border bg-white p-6 text-center text-xs text-brown-muted">
            No canvas categories yet.
          </div>
        )}
      </div>

      {/* Desktop Category Table */}
      <div className="hidden overflow-x-auto rounded-[4px] border border-border bg-white shadow-card md:block">
        <table className="w-full text-left text-xs">
          <thead className="border-b border-border bg-ivory/70 text-brown-muted">
            <tr>
              <th className="px-4 py-3">Order</th>
              <th className="px-4 py-3">Category</th>
              <th className="px-4 py-3">Slug</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border/70">
            {categories.map((cat) => (
              <tr key={cat._id}>
                <td className="px-4 py-3">{cat.displayOrder}</td>
                <td className="px-4 py-3">
                  <div className="flex items-center gap-3">
                    <Image
                      src={resolveImageUrl(cat.image)}
                      alt={cat.name}
                      width={36}
                      height={36}
                      unoptimized
                      className="h-9 w-9 shrink-0 rounded-[3px] border border-border object-cover"
                    />
                    <div>
                      <div className="font-semibold text-brown">{cat.name}</div>
                      {cat.description && (
                        <div className="max-w-xs truncate text-[11px] text-brown-muted">
                          {cat.description}
                        </div>
                      )}
                    </div>
                  </div>
                </td>
                <td className="px-4 py-3 font-mono text-brown-muted">{cat.slug}</td>
                <td className="px-4 py-3">
                  <button type="button" onClick={() => void toggleActive(cat)}>
                    <Badge variant={cat.isActive ? 'sage' : 'champagne'}>
                      {cat.isActive ? 'Active' : 'Disabled'}
                    </Badge>
                  </button>
                </td>
                <td className="px-4 py-3 text-right">
                  <div className="inline-flex items-center gap-3">
                    <Link
                      href={`/shop?category=${cat.slug}`}
                      target="_blank"
                      className="text-brown-muted hover:text-brown"
                      title="Open in Storefront"
                    >
                      <ExternalLink className="h-4 w-4" />
                    </Link>
                    <button
                      type="button"
                      onClick={() => startEdit(cat)}
                      className="text-brown hover:text-terracotta"
                      aria-label={`Edit ${cat.name}`}
                    >
                      <Pencil className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleDelete(cat)}
                      className="text-[#9E4747] hover:underline"
                      aria-label={`Delete ${cat.name}`}
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </td>
              </tr>
            ))}
            {categories.length === 0 && (
              <tr>
                <td colSpan={5} className="px-4 py-8 text-center text-sm text-brown-muted">
                  No canvas categories yet.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
