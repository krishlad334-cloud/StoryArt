'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { GallerySelect } from '@/components/ui/GallerySelect';
import { Badge, Button, Input } from '@/components/ui/primitives';
import { apiFetch } from '@/lib/api';
import { useStoryArtStore } from '@/store/useStore';

interface ShipmentRow {
  _id: string;
  courierName: string;
  awbNumber?: string;
  currentStatus: string;
  order?: { _id: string; orderNumber: string; fulfillmentStatus: string };
}

export default function AdminShippingPage() {
  const [shipments, setShipments] = useState<ShipmentRow[]>([]);
  const [editing, setEditing] = useState<ShipmentRow | null>(null);
  const [awb, setAwb] = useState('');
  const [courier, setCourier] = useState('');
  const [status, setStatus] = useState('in_transit');
  const [orderStatus, setOrderStatus] = useState('shipped');
  const [location, setLocation] = useState('');
  const pushToast = useStoryArtStore((s) => s.pushToast);

  const load = useCallback(() => {
    apiFetch<ShipmentRow[]>('/admin/shipments')
      .then((res) => setShipments(res.data))
      .catch((err) =>
        pushToast({
          title: 'Could not load shipments',
          description: err instanceof Error ? err.message : undefined,
          variant: 'error',
        })
      );
  }, [pushToast]);

  useEffect(() => {
    load();
  }, [load]);

  const handleUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    try {
      await apiFetch(`/admin/shipments/${editing._id}`, {
        method: 'PATCH',
        body: JSON.stringify({
          courierName: courier,
          awbNumber: awb,
          currentStatus: status,
          orderFulfillmentStatus: orderStatus,
          location: location.trim(),
          description: `Courier ${courier} · AWB ${awb} · ${status}`,
        }),
      });
      setEditing(null);
      load();
      pushToast({ title: 'Shipment tracking updated', variant: 'success' });
    } catch (err) {
      pushToast({
        title: 'Update failed',
        description: err instanceof Error ? err.message : undefined,
        variant: 'error',
      });
    }
  };

  return (
    <div className="space-y-6">
      {editing && (
        <form
          onSubmit={handleUpdate}
          className="grid gap-3 rounded-[4px] border border-terracotta bg-white p-5 shadow-card sm:grid-cols-6"
        >
          <Input
            placeholder="Courier Name"
            value={courier}
            onChange={(e) => setCourier(e.target.value)}
          />
          <Input placeholder="AWB Number" value={awb} onChange={(e) => setAwb(e.target.value)} />
          <Input
            placeholder="Shipment Status"
            value={status}
            onChange={(e) => setStatus(e.target.value)}
          />
          <Input
            required
            placeholder="Transit Hub / City"
            value={location}
            onChange={(e) => setLocation(e.target.value)}
          />
          <GallerySelect
            value={orderStatus}
            onChange={(val) => setOrderStatus(val)}
            ariaLabel="Order fulfillment status"
            options={[
              { value: 'packed', label: 'Packed' },
              { value: 'shipped', label: 'Shipped' },
              { value: 'out_for_delivery', label: 'Out for Delivery' },
              { value: 'delivered', label: 'Delivered' },
            ]}
          />
          <div className="flex gap-2 sm:justify-end">
            <Button type="submit" size="sm" className="flex-1 sm:flex-initial">
              Update
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="flex-1 sm:flex-initial"
              onClick={() => setEditing(null)}
            >
              Cancel
            </Button>
          </div>
        </form>
      )}

      {/* Mobile Shipment Cards */}
      <div className="space-y-3 md:hidden">
        {shipments.map((s) => (
          <div key={s._id} className="rounded-[4px] border border-border bg-white p-4 shadow-card space-y-2.5 text-xs">
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="font-semibold text-brown">{s.order?.orderNumber || 'Order'}</p>
                <p className="text-[11px] text-brown-muted">{s.courierName}</p>
              </div>
              <Badge variant="champagne">{s.currentStatus}</Badge>
            </div>
            <p className="font-mono text-[11px] text-brown">
              AWB: {s.awbNumber || 'Pending AWB'}
            </p>
            <Button
              size="sm"
              variant="outline"
              className="w-full"
              onClick={() => {
                setEditing(s);
                setCourier(s.courierName);
                setAwb(s.awbNumber || '');
                setStatus(s.currentStatus);
              }}
            >
              Update AWB / Tracking
            </Button>
          </div>
        ))}
        {shipments.length === 0 && (
          <div className="rounded-[4px] border border-border bg-white p-6 text-center text-xs text-brown-muted">
            No active shipments yet. Generate a shipment from Orders.
          </div>
        )}
      </div>

      <div className="hidden overflow-x-auto rounded-[4px] border border-border bg-white shadow-card md:block">
        <table className="w-full text-left text-xs">
          <thead className="border-b border-border bg-ivory/70 text-brown-muted">
            <tr>
              <th className="px-4 py-3">Order</th>
              <th className="px-4 py-3">Courier</th>
              <th className="px-4 py-3">AWB Number</th>
              <th className="px-4 py-3">Shipment Status</th>
              <th className="px-4 py-3 text-right">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border/70">
            {shipments.map((s) => (
              <tr key={s._id}>
                <td className="px-4 py-3 font-semibold text-brown">
                  {s.order?.orderNumber || 'Order'}
                </td>
                <td className="px-4 py-3">{s.courierName}</td>
                <td className="px-4 py-3 font-mono">{s.awbNumber || 'Pending AWB'}</td>
                <td className="px-4 py-3">
                  <Badge variant="champagne">{s.currentStatus}</Badge>
                </td>
                <td className="px-4 py-3 text-right">
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      setEditing(s);
                      setCourier(s.courierName);
                      setAwb(s.awbNumber || '');
                      setStatus(s.currentStatus);
                    }}
                  >
                    Update AWB / Tracking
                  </Button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
