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
          <Button type="submit" className="w-full">
            <Plus className="h-4 w-4" /> Add
          </Button>
        </div>
      </form>

      <div className="overflow-x-auto rounded-[4px] border border-border bg-white shadow-card">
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
