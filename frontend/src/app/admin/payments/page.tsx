'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { SafeImage } from '@/components/ui/SafeImage';
import { Badge } from '@/components/ui/primitives';
import { apiFetch } from '@/lib/api';
import { formatDate, formatINR, getCanvasArtworkImageUrl } from '@/lib/utils';

interface PaymentOrderItem {
  title: string;
  slug?: string;
  sku?: string;
  image?: string;
}

interface PaymentRow {
  _id: string;
  amount: number;
  gateway: string;
  paymentMethod: string;
  gatewayOrderId?: string;
  gatewayPaymentId?: string;
  status: string;
  createdAt: string;
  order?: {
    orderNumber: string;
    items?: PaymentOrderItem[];
  } | null;
  user?: { name?: string; email?: string } | null;
}

export default function AdminPaymentsPage() {
  const [payments, setPayments] = useState<PaymentRow[]>([]);
  const [error, setError] = useState('');

  useEffect(() => {
    apiFetch<PaymentRow[]>('/admin/payments')
      .then((res) => setPayments(res.data))
      .catch((err) =>
        setError(err instanceof Error ? err.message : 'Could not load payment records')
      );
  }, []);

  // Exclude any guest / unlinked customer payment entries
  const registeredCustomerPayments = useMemo(
    () =>
      payments.filter((p) => {
        const email = p.user?.email?.trim();
        const name = p.user?.name?.trim();
        return Boolean(p.user && (email || name));
      }),
    [payments]
  );

  return (
    <div className="space-y-4">
      {error && (
        <div className="rounded-[4px] border border-[#C66B6B]/40 bg-[#F8E4E4] p-4 text-xs text-[#8E3535]">
          {error}
        </div>
      )}

      {/* Mobile Payment Cards */}
      <div className="space-y-3 md:hidden">
        {registeredCustomerPayments.map((p) => {
          const items = p.order?.items || [];
          const previewItems = items.slice(0, 2);
          const extraCount = Math.max(0, items.length - previewItems.length);
          return (
            <div
              key={p._id}
              className="space-y-2 rounded-[4px] border border-border bg-white p-4 text-xs shadow-card"
            >
              <div className="flex items-start justify-between gap-2.5">
                <div className="flex min-w-0 items-center gap-2.5">
                  {previewItems.length > 0 && (
                    <div className="flex shrink-0 items-center gap-1">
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
                      {extraCount > 0 && (
                        <span className="inline-flex h-6 min-w-[22px] items-center justify-center rounded-[2px] border border-border bg-ivory px-1 text-[10px] font-semibold text-brown">
                          +{extraCount}
                        </span>
                      )}
                    </div>
                  )}
                  <div className="min-w-0">
                    <p className="font-semibold text-brown">{p.order?.orderNumber || 'Order'}</p>
                    <p className="truncate text-[11px] text-brown-muted">
                      {p.user?.email || p.user?.name}
                    </p>
                  </div>
                </div>
                <Badge
                  variant={
                    p.status === 'captured' ? 'sage' : p.status === 'failed' ? 'danger' : 'champagne'
                  }
                >
                  {p.status}
                </Badge>
              </div>
              <div className="flex items-center justify-between border-t border-border/60 pt-2">
                <span className="uppercase text-brown-muted">
                  {p.gateway} ({p.paymentMethod})
                </span>
                <span className="font-semibold tabular-nums text-brown">{formatINR(p.amount)}</span>
              </div>
              <p className="break-all font-mono text-[11px] text-brown-muted">
                TXN: {p.gatewayPaymentId || p.gatewayOrderId || '—'} · {formatDate(p.createdAt)}
              </p>
            </div>
          );
        })}
        {registeredCustomerPayments.length === 0 && (
          <div className="rounded-[4px] border border-border bg-white p-6 text-center text-xs text-brown-muted">
            No registered customer payment records yet.
          </div>
        )}
      </div>

      <div className="hidden overflow-x-auto rounded-[4px] border border-border bg-white shadow-card md:block">
        <table className="w-full text-left text-xs">
          <thead className="border-b border-border bg-ivory/70 text-brown-muted">
            <tr>
              <th className="px-4 py-3">Order</th>
              <th className="px-4 py-3">Customer</th>
              <th className="px-4 py-3">Gateway / Method</th>
              <th className="px-4 py-3">Transaction ID</th>
              <th className="px-4 py-3">Amount</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3">Date</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border/70">
            {registeredCustomerPayments.map((p) => {
              const items = p.order?.items || [];
              const previewItems = items.slice(0, 2);
              const extraCount = Math.max(0, items.length - previewItems.length);
              return (
                <tr key={p._id} className="hover:bg-ivory/40">
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-2.5">
                      {previewItems.length > 0 && (
                        <div className="flex shrink-0 items-center gap-1">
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
                          {extraCount > 0 && (
                            <span className="inline-flex h-6 min-w-[22px] items-center justify-center rounded-[2px] border border-border bg-ivory px-1 text-[10px] font-semibold text-brown">
                              +{extraCount}
                            </span>
                          )}
                        </div>
                      )}
                      <span className="whitespace-nowrap font-semibold text-brown">
                        {p.order?.orderNumber || 'Order'}
                      </span>
                    </div>
                  </td>
                  <td className="px-4 py-3 text-brown-muted">{p.user?.email || p.user?.name}</td>
                  <td className="px-4 py-3 uppercase">
                    {p.gateway} ({p.paymentMethod})
                  </td>
                  <td className="px-4 py-3 font-mono text-[11px]">
                    {p.gatewayPaymentId || p.gatewayOrderId || '—'}
                  </td>
                  <td className="px-4 py-3 font-semibold tabular-nums">{formatINR(p.amount)}</td>
                  <td className="px-4 py-3">
                    <Badge
                      variant={
                        p.status === 'captured' ? 'sage' : p.status === 'failed' ? 'danger' : 'champagne'
                      }
                    >
                      {p.status}
                    </Badge>
                  </td>
                  <td className="px-4 py-3 whitespace-nowrap">{formatDate(p.createdAt)}</td>
                </tr>
              );
            })}
            {registeredCustomerPayments.length === 0 && (
              <tr>
                <td colSpan={7} className="px-4 py-8 text-center text-brown-muted">
                  No registered customer payment records yet.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
