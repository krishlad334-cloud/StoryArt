'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { Truck, RefreshCcw } from 'lucide-react';
import { Badge, Button, Input } from '@/components/ui/primitives';
import { apiFetch } from '@/lib/api';
import { formatINR, formatStatusLabel } from '@/lib/utils';
import { useStoryArtStore } from '@/store/useStore';
import { OrderRecord } from '@/types';

const STATUS_OPTIONS = [
  'order_placed',
  'payment_confirmed',
  'processing',
  'packed',
  'shipped',
  'out_for_delivery',
  'delivered',
  'cancelled',
  'return_requested',
  'returned',
  'refund_initiated',
  'refunded',
];

export default function AdminOrdersPage() {
  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [selected, setSelected] = useState<OrderRecord | null>(null);
  const [nextStatus, setNextStatus] = useState('');
  const [statusNote, setStatusNote] = useState('');
  const pushToast = useStoryArtStore((s) => s.pushToast);

  const load = useCallback(() => {
    const params = new URLSearchParams();
    if (search) params.set('search', search);
    if (statusFilter !== 'all') params.set('fulfillmentStatus', statusFilter);
    apiFetch<OrderRecord[]>(`/admin/orders?${params.toString()}`).then((res) =>
      setOrders(res.data)
    );
  }, [search, statusFilter]);

  useEffect(() => {
    load();
  }, [load]);

  const handleUpdateStatus = async () => {
    if (!selected || !nextStatus) return;
    try {
      const res = await apiFetch<OrderRecord>(`/admin/orders/${selected._id}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status: nextStatus, note: statusNote }),
      });
      setSelected(res.data);
      setStatusNote('');
      load();
      pushToast({ title: 'Order status updated', variant: 'success' });
    } catch (err) {
      pushToast({
        title: 'Status change rejected',
        description: err instanceof Error ? err.message : undefined,
        variant: 'error',
      });
    }
  };

  const handleCreateShipment = async (orderId: string) => {
    try {
      const res = await apiFetch<{ message?: string }>(`/admin/shipments/order/${orderId}`, {
        method: 'POST',
        body: JSON.stringify({ courierName: 'BlueDart Art Safe' }),
      });
      load();
      pushToast({ title: 'Shipment prepared', description: res.data.message, variant: 'success' });
    } catch (err) {
      pushToast({
        title: 'Shipment creation failed',
        description: err instanceof Error ? err.message : undefined,
        variant: 'error',
      });
    }
  };

  const handleRefund = async (orderId: string) => {
    try {
      await apiFetch(`/admin/orders/${orderId}/refund`, {
        method: 'POST',
        body: JSON.stringify({ reason: 'Admin initiated refund' }),
      });
      load();
      setSelected(null);
      pushToast({ title: 'Refund processed', variant: 'success' });
    } catch (err) {
      pushToast({
        title: 'Refund failed',
        description: err instanceof Error ? err.message : undefined,
        variant: 'error',
      });
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap gap-3">
        <Input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search order number or customer email..."
          className="max-w-sm"
        />
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="h-11 rounded-[3px] border border-border bg-white px-3 text-xs text-brown"
        >
          <option value="all">All Statuses</option>
          {STATUS_OPTIONS.map((s) => (
            <option key={s} value={s}>
              {formatStatusLabel(s)}
            </option>
          ))}
        </select>
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        <div className="overflow-x-auto rounded-[4px] border border-border bg-white shadow-card lg:col-span-7">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-border bg-ivory/70 text-brown-muted">
              <tr>
                <th className="px-4 py-3">Order</th>
                <th className="px-4 py-3">Total</th>
                <th className="px-4 py-3">Payment</th>
                <th className="px-4 py-3">Fulfillment</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/70">
              {orders.map((o) => (
                <tr
                  key={o._id}
                  onClick={() => {
                    setSelected(o);
                    setNextStatus(o.fulfillmentStatus);
                  }}
                  className={`cursor-pointer hover:bg-ivory/70 ${
                    selected?._id === o._id ? 'bg-champagne/30' : ''
                  }`}
                >
                  <td className="px-4 py-3 font-semibold text-brown">
                    {o.orderNumber}
                    <div className="text-[11px] font-normal text-brown-muted">
                      {new Date(o.createdAt).toLocaleDateString('en-IN')}
                    </div>
                  </td>
                  <td className="px-4 py-3 tabular-nums">{formatINR(o.pricing.grandTotal)}</td>
                  <td className="px-4 py-3">
                    <Badge variant={o.paymentStatus === 'paid' ? 'sage' : 'champagne'}>
                      {o.paymentStatus}
                    </Badge>
                  </td>
                  <td className="px-4 py-3">{formatStatusLabel(o.fulfillmentStatus)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="rounded-[4px] border border-border bg-white p-6 shadow-card lg:col-span-5">
          {!selected ? (
            <p className="text-sm text-brown-muted">Select an order to manage fulfillment.</p>
          ) : (
            <div className="space-y-4 text-xs">
              <div className="border-b border-border pb-3">
                <h2 className="font-serif text-2xl text-brown">{selected.orderNumber}</h2>
                <p className="text-brown-muted">
                  Type: {selected.orderType} · Method: {selected.paymentMethod.toUpperCase()}
                </p>
              </div>

              <div className="space-y-1.5">
                {selected.items.map((item, i) => (
                  <div key={i} className="flex justify-between">
                    <span>
                      {item.title} × {item.quantity}
                    </span>
                    <span className="font-semibold">{formatINR(item.lineTotal)}</span>
                  </div>
                ))}
              </div>

              <div className="space-y-2 border-t border-border pt-4">
                <label className="block font-semibold text-brown">Update Fulfillment Status</label>
                <select
                  value={nextStatus}
                  onChange={(e) => setNextStatus(e.target.value)}
                  className="h-10 w-full rounded-[3px] border border-border bg-white px-2.5"
                >
                  {STATUS_OPTIONS.map((s) => (
                    <option key={s} value={s}>
                      {formatStatusLabel(s)}
                    </option>
                  ))}
                </select>
                <Input
                  value={statusNote}
                  onChange={(e) => setStatusNote(e.target.value)}
                  placeholder="Optional tracking note"
                />
                <Button size="sm" onClick={handleUpdateStatus} className="w-full">
                  Save Status
                </Button>
              </div>

              <div className="flex flex-wrap gap-2 border-t border-border pt-4">
                {selected.orderType !== 'digital' && (
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => void handleCreateShipment(selected._id)}
                  >
                    <Truck className="h-3.5 w-3.5" /> Generate Shipment
                  </Button>
                )}
                {selected.paymentStatus === 'paid' && (
                  <Button
                    size="sm"
                    variant="danger"
                    onClick={() => void handleRefund(selected._id)}
                  >
                    <RefreshCcw className="h-3.5 w-3.5" /> Issue Refund
                  </Button>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
