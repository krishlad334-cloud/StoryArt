'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { Badge, Button, Input } from '@/components/ui/primitives';
import { apiFetch } from '@/lib/api';
import { useStoryArtStore } from '@/store/useStore';

interface InventoryRow {
  productId: string;
  productTitle: string;
  variantId: string;
  sku: string;
  variantLabel: string;
  totalStock: number;
  availableStock: number;
  reservedStock: number;
  soldStock: number;
  lowStockThreshold: number;
  isLowStock: boolean;
}

interface InventoryLogRow {
  _id: string;
  sku: string;
  actionType: string;
  quantityChange: number;
  previousAvailable: number;
  newAvailable: number;
  note: string;
  createdAt: string;
  product?: { title: string };
}

export default function AdminInventoryPage() {
  const [items, setItems] = useState<InventoryRow[]>([]);
  const [logs, setLogs] = useState<InventoryLogRow[]>([]);
  const [lowOnly, setLowOnly] = useState(false);
  const [adjusting, setAdjusting] = useState<InventoryRow | null>(null);
  const [delta, setDelta] = useState('');
  const [note, setNote] = useState('');
  const pushToast = useStoryArtStore((s) => s.pushToast);

  const load = useCallback(() => {
    apiFetch<{ items: InventoryRow[]; logs: InventoryLogRow[] }>(
      `/admin/inventory?lowStockOnly=${lowOnly}`
    )
      .then((res) => {
        setItems(res.data.items);
        setLogs(res.data.logs);
      })
      .catch((err) =>
        pushToast({
          title: 'Could not load inventory',
          description: err instanceof Error ? err.message : undefined,
          variant: 'error',
        })
      );
  }, [lowOnly, pushToast]);

  useEffect(() => {
    load();
  }, [load]);

  const handleAdjust = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adjusting) return;
    try {
      const q = Number(delta);
      await apiFetch('/admin/inventory/adjust', {
        method: 'POST',
        body: JSON.stringify({
          productId: adjusting.productId,
          variantId: adjusting.variantId,
          quantityDelta: q,
          actionType: q > 0 ? 'restock' : 'adjustment',
          note,
        }),
      });
      setAdjusting(null);
      setDelta('');
      setNote('');
      load();
      pushToast({ title: 'Inventory updated', variant: 'success' });
    } catch (err) {
      pushToast({
        title: 'Adjustment failed',
        description: err instanceof Error ? err.message : undefined,
        variant: 'error',
      });
    }
  };

  return (
    <div className="space-y-8">
      <div className="flex items-center justify-between">
        <label className="flex items-center gap-2 text-xs font-medium text-brown">
          <input
            type="checkbox"
            checked={lowOnly}
            onChange={(e) => setLowOnly(e.target.checked)}
            className="accent-brown"
          />
          Show Low-Stock Alerts Only
        </label>
      </div>

      {adjusting && (
        <form
          onSubmit={handleAdjust}
          className="flex flex-wrap items-end gap-3 rounded-[4px] border border-terracotta bg-white p-5 shadow-card"
        >
          <div className="min-w-[200px] flex-1">
            <p className="text-xs font-semibold text-brown">
              Adjust Stock: {adjusting.productTitle} ({adjusting.sku})
            </p>
            <Input
              className="mt-2"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Reason / note"
              required
            />
          </div>
          <div className="w-32">
            <label className="mb-1 block text-xs text-brown-muted">Delta (+/-)</label>
            <Input
              type="number"
              required
              placeholder="e.g. 5"
              value={delta}
              onChange={(e) => setDelta(e.target.value)}
            />
          </div>
          <Button type="submit" size="sm">
            Apply
          </Button>
          <Button type="button" variant="outline" size="sm" onClick={() => setAdjusting(null)}>
            Cancel
          </Button>
        </form>
      )}

      {/* Mobile Inventory Cards */}
      <div className="space-y-3 md:hidden">
        {items.map((row) => (
          <div key={row.variantId} className="rounded-[4px] border border-border bg-white p-4 shadow-card space-y-3">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="truncate text-xs font-semibold text-brown">{row.productTitle}</p>
                <p className="text-[11px] text-brown-muted">
                  {row.variantLabel} · <span className="font-mono">{row.sku}</span>
                </p>
              </div>
              {row.isLowStock ? (
                <Badge variant="danger">Low Stock</Badge>
              ) : (
                <Badge variant="sage">Healthy</Badge>
              )}
            </div>
            <div className="grid grid-cols-3 gap-2 rounded-[3px] bg-ivory/70 p-2 text-center text-[11px]">
              <div>
                <span className="text-brown-muted">Available</span>
                <p className="font-semibold text-brown">{row.availableStock}</p>
              </div>
              <div>
                <span className="text-brown-muted">Reserved</span>
                <p className="font-semibold text-brown">{row.reservedStock}</p>
              </div>
              <div>
                <span className="text-brown-muted">Sold</span>
                <p className="font-semibold text-brown">{row.soldStock}</p>
              </div>
            </div>
            <Button size="sm" variant="outline" className="w-full" onClick={() => setAdjusting(row)}>
              Adjust Stock
            </Button>
          </div>
        ))}
        {items.length === 0 && (
          <div className="rounded-[4px] border border-border bg-white p-6 text-center text-xs text-brown-muted">
            No matching inventory variants.
          </div>
        )}
      </div>

      <div className="hidden overflow-x-auto rounded-[4px] border border-border bg-white shadow-card md:block">
        <table className="w-full text-left text-xs">
          <thead className="border-b border-border bg-ivory/70 text-brown-muted">
            <tr>
              <th className="px-4 py-3">Product</th>
              <th className="px-4 py-3">SKU</th>
              <th className="px-4 py-3">Available</th>
              <th className="px-4 py-3">Reserved</th>
              <th className="px-4 py-3">Sold</th>
              <th className="px-4 py-3">Alert</th>
              <th className="px-4 py-3 text-right">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border/70">
            {items.map((row) => (
              <tr key={row.variantId}>
                <td className="px-4 py-3">
                  <div className="font-semibold text-brown">{row.productTitle}</div>
                  <div className="text-[11px] text-brown-muted">{row.variantLabel}</div>
                </td>
                <td className="px-4 py-3 font-mono">{row.sku}</td>
                <td className="px-4 py-3 font-semibold">{row.availableStock}</td>
                <td className="px-4 py-3">{row.reservedStock}</td>
                <td className="px-4 py-3">{row.soldStock}</td>
                <td className="px-4 py-3">
                  {row.isLowStock ? (
                    <Badge variant="danger">Low Stock</Badge>
                  ) : (
                    <Badge variant="sage">Healthy</Badge>
                  )}
                </td>
                <td className="px-4 py-3 text-right">
                  <Button size="sm" variant="outline" onClick={() => setAdjusting(row)}>
                    Adjust
                  </Button>
                </td>
              </tr>
            ))}
            {items.length === 0 && (
              <tr>
                <td colSpan={7} className="px-4 py-8 text-center text-sm text-brown-muted">
                  No canvas inventory available.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      <div className="rounded-[4px] border border-border bg-white p-6 shadow-card">
        <h2 className="font-serif text-2xl font-medium text-brown">Recent Stock Movements</h2>
        <div className="mt-4 space-y-2.5 text-xs">
          {logs.length > 0 ? (
            logs.map((l) => (
              <div key={l._id} className="flex flex-wrap items-center justify-between border-b border-border/60 pb-2">
                <div>
                  <span className="font-semibold text-brown">{l.product?.title}</span> ·{' '}
                  <span className="font-mono">{l.sku}</span> ·{' '}
                  <Badge variant="champagne">{l.actionType}</Badge>{' '}
                  <span className="text-brown-muted">{l.note}</span>
                </div>
                <div className="tabular-nums text-brown">
                  {l.quantityChange > 0 ? `+${l.quantityChange}` : l.quantityChange} ({l.previousAvailable} →{' '}
                  {l.newAvailable})
                </div>
              </div>
            ))
          ) : (
            <p className="text-sm text-brown-muted">No canvas stock movements yet.</p>
          )}
        </div>
      </div>
    </div>
  );
}
