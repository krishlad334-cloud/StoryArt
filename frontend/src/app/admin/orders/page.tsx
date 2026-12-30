'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { FileDown, Printer, Truck, RefreshCcw, Tag } from 'lucide-react';
import { OrderShippingLabel } from '@/components/orders/OrderShippingLabel';
import { OrderTaxInvoice } from '@/components/orders/OrderTaxInvoice';
import { GallerySelect } from '@/components/ui/GallerySelect';
import { SafeImage } from '@/components/ui/SafeImage';
import { Badge, Button, Input } from '@/components/ui/primitives';
import { apiFetch } from '@/lib/api';
import { downloadOrderInvoicePdf } from '@/lib/invoice';
import {
  formatDate,
  formatINR,
  formatStatusLabel,
  getCanvasArtworkImageUrl,
  getFulfillmentStatusTextClass,
  getPaymentStatusBadgeVariant,
} from '@/lib/utils';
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
  const [printMode, setPrintMode] = useState<'invoice' | 'label'>('invoice');
  const detailRef = useRef<HTMLDivElement>(null);
  const pushToast = useStoryArtStore((s) => s.pushToast);

  const triggerPrint = (mode: 'invoice' | 'label') => {
    setPrintMode(mode);
    window.setTimeout(() => {
      window.print();
    }, 60);
  };

  const load = useCallback(() => {
    const params = new URLSearchParams();
    if (search) params.set('search', search);
    if (statusFilter !== 'all') params.set('fulfillmentStatus', statusFilter);
    apiFetch<OrderRecord[]>(`/admin/orders?${params.toString()}`)
      .then((res) => {
        setOrders(res.data);
        setSelected((prev) => {
          if (prev) {
            return res.data.find((o) => o._id === prev._id) || res.data[0] || null;
          }
          return res.data[0] || null;
        });
      })
      .catch((err) =>
        pushToast({
          title: 'Could not load orders',
          description: err instanceof Error ? err.message : undefined,
          variant: 'error',
        })
      );
  }, [search, statusFilter, pushToast]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    if (selected) {
      setNextStatus(selected.fulfillmentStatus);
    }
  }, [selected]);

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
    <>
      <div className="space-y-5 sm:space-y-6 print:hidden">
        <div className="grid grid-cols-1 gap-2.5 sm:flex sm:flex-wrap sm:gap-3">
        <Input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search order number or customer email..."
          className="w-full sm:max-w-sm"
        />
        <GallerySelect
          value={statusFilter}
          onChange={(val) => setStatusFilter(val)}
          ariaLabel="Filter orders by status"
          className="w-full sm:w-56"
          options={[
            { value: 'all', label: 'All Statuses' },
            ...STATUS_OPTIONS.map((s) => ({
              value: s,
              label: formatStatusLabel(s),
            })),
          ]}
        />
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        <div className="rounded-[4px] border border-border bg-white shadow-card lg:col-span-7 text-xs">
          <div className="hidden grid-cols-[1.35fr_0.95fr_0.75fr_0.75fr_1fr] items-center gap-3 border-b border-border bg-ivory/70 px-4 py-3 font-semibold text-brown-muted sm:grid">
            <span>Order</span>
            <span>Image</span>
            <span>Total</span>
            <span>Payment</span>
            <span>Fulfillment</span>
          </div>
          <div className="divide-y divide-border/70">
            {orders.length === 0 && (
              <div className="p-6 text-center text-xs text-brown-muted">
                No orders recorded yet.
              </div>
            )}
            {orders.map((o) => {
              const previewItems = o.items.slice(0, 2);
              const extraItemsCount = Math.max(0, o.items.length - previewItems.length);
              return (
                <button
                  key={o._id}
                  type="button"
                  onClick={() => {
                    setSelected(o);
                    setNextStatus(o.fulfillmentStatus);
                    if (typeof window !== 'undefined' && window.innerWidth < 1024) {
                      setTimeout(
                        () => detailRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }),
                        60
                      );
                    }
                  }}
                  className={`flex w-full flex-col gap-2.5 p-4 text-left transition-colors sm:grid sm:grid-cols-[1.35fr_0.95fr_0.75fr_0.75fr_1fr] sm:items-center sm:gap-3 sm:py-3 ${
                    selected?._id === o._id
                      ? 'border-l-4 border-l-brown bg-champagne/35 sm:border-l-0'
                      : 'hover:bg-ivory/70'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 sm:block">
                    <div className="min-w-0">
                      <div className="font-semibold text-brown">{o.orderNumber}</div>
                      <div className="text-[11px] font-normal text-brown-muted">
                        {formatDate(o.createdAt)}
                      </div>
                    </div>
                    <div className="flex shrink-0 items-center gap-1.5 sm:hidden">
                      {previewItems.map((item, idx) => (
                        <SafeImage
                          key={`${item.sku || idx}-${idx}`}
                          src={getCanvasArtworkImageUrl(item.slug || '', item.image)}
                          fallbackSeed={item.slug || item.title}
                          alt={item.title}
                          title={item.title}
                          className="h-10 w-10 rounded-[3px] border border-[#E3D9C7] bg-[#FBF9F4] p-0.5 object-cover"
                        />
                      ))}
                      {extraItemsCount > 0 && (
                        <span className="inline-flex h-7 min-w-[24px] items-center justify-center rounded-[2px] border border-border bg-ivory px-1 text-[10px] font-semibold text-brown">
                          +{extraItemsCount}
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="hidden items-center gap-1.5 sm:flex">
                    {previewItems.map((item, idx) => (
                      <SafeImage
                        key={`${item.sku || idx}-${idx}`}
                        src={getCanvasArtworkImageUrl(item.slug || '', item.image)}
                        fallbackSeed={item.slug || item.title}
                        alt={item.title}
                        title={item.title}
                        className="h-11 w-11 shrink-0 rounded-[3px] border border-[#E3D9C7] bg-[#FBF9F4] p-0.5 object-cover"
                      />
                    ))}
                    {extraItemsCount > 0 && (
                      <span className="inline-flex h-7 min-w-[24px] items-center justify-center rounded-[2px] border border-border bg-ivory px-1 text-[10px] font-semibold text-brown">
                        +{extraItemsCount}
                      </span>
                    )}
                  </div>

                  <div className="grid grid-cols-[minmax(0,1fr)_82px_92px] items-center gap-2 sm:contents">
                    <span className="font-semibold tabular-nums text-brown">
                      {formatINR(o.pricing.grandTotal)}
                    </span>
                    <span className="flex justify-center sm:justify-start">
                      <Badge
                        variant={getPaymentStatusBadgeVariant(o.paymentStatus)}
                        className="w-[78px] justify-center text-[10px]"
                      >
                        {o.paymentStatus}
                      </Badge>
                    </span>
                    <span
                      className={`truncate text-right text-[11px] sm:text-left sm:text-xs ${getFulfillmentStatusTextClass(
                        o.fulfillmentStatus
                      )}`}
                    >
                      {formatStatusLabel(o.fulfillmentStatus)}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        <div
          id="order-detail-panel"
          ref={detailRef}
          className="scroll-mt-32 rounded-[4px] border border-border bg-white p-4 shadow-card sm:p-6 lg:col-span-5"
        >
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

              <div className="space-y-2">
                {selected.items.map((item, i) => (
                  <div key={i} className="flex items-center justify-between gap-2.5">
                    <div className="flex min-w-0 items-center gap-2.5">
                      <SafeImage
                        src={getCanvasArtworkImageUrl(item.slug || '', item.image)}
                        fallbackSeed={item.slug || item.title}
                        alt={item.title}
                        className="h-11 w-11 shrink-0 rounded-[3px] border border-[#E3D9C7] bg-[#FBF9F4] p-0.5 object-cover"
                      />
                      <span className="truncate text-brown">
                        {item.title} × {item.quantity}
                      </span>
                    </div>
                    <span className="shrink-0 font-semibold tabular-nums">{formatINR(item.lineTotal)}</span>
                  </div>
                ))}
              </div>

              <div className="space-y-2 border-t border-border pt-4">
                <label className="block font-semibold text-brown">Update Fulfillment Status</label>
                <GallerySelect
                  size="md"
                  value={nextStatus}
                  onChange={(val) => setNextStatus(val)}
                  ariaLabel="Update fulfillment status"
                  options={STATUS_OPTIONS.map((s) => ({
                    value: s,
                    label: formatStatusLabel(s),
                  }))}
                />
                <Input
                  value={statusNote}
                  onChange={(e) => setStatusNote(e.target.value)}
                  placeholder="Optional tracking note"
                />
                <Button size="sm" onClick={handleUpdateStatus} className="w-full">
                  Save Status
                </Button>
              </div>

              <div className="flex flex-col gap-2 border-t border-border pt-4 sm:flex-row sm:flex-wrap">
                <Button
                  size="sm"
                  variant="secondary"
                  className="w-full sm:w-auto"
                  onClick={() => triggerPrint('invoice')}
                >
                  <Printer className="h-3.5 w-3.5" /> Print Bill / Invoice
                </Button>
                {selected.orderType !== 'digital' && (
                  <Button
                    size="sm"
                    variant="outline"
                    className="w-full sm:w-auto"
                    onClick={() => triggerPrint('label')}
                  >
                    <Tag className="h-3.5 w-3.5" /> Print 4×6 Label
                  </Button>
                )}
                <Button
                  size="sm"
                  variant="outline"
                  className="w-full sm:w-auto"
                  onClick={() => {
                    downloadOrderInvoicePdf(selected._id, selected.orderNumber, true).catch(
                      (err) =>
                        pushToast({
                          title: 'Could not download PDF bill',
                          description: err instanceof Error ? err.message : undefined,
                          variant: 'error',
                        })
                    );
                  }}
                >
                  <FileDown className="h-3.5 w-3.5" /> Download PDF
                </Button>
                {selected.orderType !== 'digital' && (
                  <Button
                    size="sm"
                    variant="outline"
                    className="w-full sm:w-auto"
                    onClick={() => void handleCreateShipment(selected._id)}
                  >
                    <Truck className="h-3.5 w-3.5" /> Generate Shipment
                  </Button>
                )}
                {selected.paymentStatus === 'paid' && (
                  <Button
                    size="sm"
                    variant="danger"
                    className="w-full sm:w-auto"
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

      {selected && (
        <div className="hidden print:block">
          {printMode === 'label' ? (
            <OrderShippingLabel order={selected} />
          ) : (
            <OrderTaxInvoice order={selected} />
          )}
        </div>
      )}
    </>
  );
}
