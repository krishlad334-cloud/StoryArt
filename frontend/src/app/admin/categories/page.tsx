'use client';

import React, { useEffect, useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { Badge, Button, Input } from '@/components/ui/primitives';
import { apiFetch } from '@/lib/api';
import { useStoryArtStore } from '@/store/useStore';
import { Category } from '@/types';

export default function AdminCategoriesPage() {
  const [categories, setCategories] = useState<Category[]>([]);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [displayOrder, setDisplayOrder] = useState(0);
  const pushToast = useStoryArtStore((s) => s.pushToast);

  const load = () => {
    apiFetch<Category[]>('/admin/categories?canvasOnly=true')
      .then((res) => setCategories(res.data))
      .catch((err) =>
        pushToast({
          title: 'Could not load categories',
          description: err instanceof Error ? err.message : undefined,
          variant: 'error',
        })
      );
  };

  useEffect(() => {
    load();
  }, []);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch('/admin/categories', {
        method: 'POST',
        body: JSON.stringify({
          name,
          description,
          displayOrder: Number(displayOrder),
          image: '/images/canvas-art/abstract-earth.svg',
        }),
      });
      setName('');
      setDescription('');
      load();
      pushToast({ title: 'Category created', variant: 'success' });
    } catch (err) {
      pushToast({
        title: 'Creation failed',
        description: err instanceof Error ? err.message : undefined,
        variant: 'error',
      });
    }
  };

  const toggleActive = async (cat: Category) => {
    await apiFetch(`/admin/categories/${cat._id}`, {
      method: 'PATCH',
      body: JSON.stringify({ isActive: !cat.isActive }),
    });
    load();
  };

  const handleDelete = async (id: string) => {
    await apiFetch(`/admin/categories/${id}`, { method: 'DELETE' });
    load();
  };

  return (
    <div className="space-y-6">
      <form
        onSubmit={handleCreate}
        className="grid gap-3 rounded-[4px] border border-border bg-white p-5 shadow-card sm:grid-cols-12"
      >
        <div className="sm:col-span-4">
          <Input required placeholder="Category Name" value={name} onChange={(e) => setName(e.target.value)} />
        </div>
        <div className="sm:col-span-5">
          <Input placeholder="Description" value={description} onChange={(e) => setDescription(e.target.value)} />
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
            <Plus className="h-4 w-4 shrink-0" strokeWidth={2.25} /> Add
          </Button>
        </div>
      </form>

      {/* Mobile Category Cards */}
      <div className="space-y-3 md:hidden">
        {categories.map((cat) => (
          <div key={cat._id} className="rounded-[4px] border border-border bg-white p-4 shadow-card">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="text-sm font-semibold text-brown">{cat.name}</p>
                <p className="mt-0.5 truncate font-mono text-[11px] text-brown-muted">
                  Order #{cat.displayOrder} · {cat.slug}
                </p>
              </div>
              <button type="button" onClick={() => void toggleActive(cat)}>
                <Badge variant={cat.isActive ? 'sage' : 'champagne'}>
                  {cat.isActive ? 'Active' : 'Disabled'}
                </Badge>
              </button>
            </div>
            <div className="mt-3 flex justify-end border-t border-border/60 pt-2.5">
              <button
                type="button"
                onClick={() => void handleDelete(cat._id)}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-[#9E4747]"
              >
                <Trash2 className="h-3.5 w-3.5" /> Delete Category
              </button>
            </div>
          </div>
        ))}
        {categories.length === 0 && (
          <div className="rounded-[4px] border border-border bg-white p-6 text-center text-xs text-brown-muted">
            No canvas categories yet.
          </div>
        )}
      </div>

      <div className="hidden overflow-x-auto rounded-[4px] border border-border bg-white shadow-card md:block">
        <table className="w-full text-left text-xs">
          <thead className="border-b border-border bg-ivory/70 text-brown-muted">
            <tr>
              <th className="px-4 py-3">Order</th>
              <th className="px-4 py-3">Name</th>
              <th className="px-4 py-3">Slug</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border/70">
            {categories.map((cat) => (
              <tr key={cat._id}>
                <td className="px-4 py-3">{cat.displayOrder}</td>
                <td className="px-4 py-3 font-semibold text-brown">{cat.name}</td>
                <td className="px-4 py-3 font-mono text-brown-muted">{cat.slug}</td>
                <td className="px-4 py-3">
                  <button type="button" onClick={() => void toggleActive(cat)}>
                    <Badge variant={cat.isActive ? 'sage' : 'champagne'}>
                      {cat.isActive ? 'Active' : 'Disabled'}
                    </Badge>
                  </button>
                </td>
                <td className="px-4 py-3 text-right">
                  <button
                    type="button"
                    onClick={() => void handleDelete(cat._id)}
                    className="text-[#9E4747] hover:underline"
                  >
                    <Trash2 className="inline h-4 w-4" />
                  </button>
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
