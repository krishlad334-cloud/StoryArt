'use client';

import React, { useEffect, useState } from 'react';
import { Badge } from '@/components/ui/primitives';
import { apiFetch, getApiBaseUrl } from '@/lib/api';
import { formatDate, formatINR } from '@/lib/utils';

interface PaymentRow {
  _id: string;
  amount: number;
  gateway: string;
  paymentMethod: string;
  gatewayOrderId?: string;
  gatewayPaymentId?: string;
  status: string;
  createdAt: string;
  order?: { orderNumber: string };
  user?: { name: string; email: string } | null;
}

export default function AdminPaymentsPage() {
  const [payments, setPayments] = useState<PaymentRow[]>([]);
  const [gatewayInfo, setGatewayInfo] = useState<{
    razorpayConfigured?: boolean;
    razorpayMode?: string;
    razorpayWebhookConfigured?: boolean;
  }>({});
  const [error, setError] = useState('');

  useEffect(() => {
    apiFetch<PaymentRow[]>('/admin/payments')
      .then((res) => setPayments(res.data))
      .catch((err) =>
        setError(err instanceof Error ? err.message : 'Could not load payment records')
      );
    apiFetch<{
      integrations?: {
        razorpayConfigured?: boolean;
        razorpayMode?: string;
        razorpayWebhookConfigured?: boolean;
      };
    }>('/settings', { cache: 'no-store' })
      .then((res) => {
        if (res.data?.integrations) {
          setGatewayInfo(res.data.integrations);
        }
      })
      .catch(() => undefined);
  }, []);

  const webhookUrl = `${getApiBaseUrl()}/payments/webhook`;

  return (
    <div className="space-y-4">
      {error && (
        <div className="rounded-[4px] border border-[#C66B6B]/40 bg-[#F8E4E4] p-4 text-xs text-[#8E3535]">
          {error}
        </div>
      )}
      <div className="space-y-2 rounded-[4px] border border-border bg-white p-4 text-xs text-brown-muted shadow-card">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="font-semibold text-brown">
            Razorpay Gateway Status:{' '}
            {gatewayInfo.razorpayConfigured
              ? gatewayInfo.razorpayMode === 'live'
                ? 'Live Payments Active'
                : 'Free Test Mode Active (rzp_test_)'
              : 'Pending Keys in backend/.env & Render'}
          </span>
          <Badge variant={gatewayInfo.razorpayConfigured ? 'sage' : 'champagne'}>
            {gatewayInfo.razorpayConfigured
              ? gatewayInfo.razorpayMode === 'live'
                ? 'Live Mode'
                : 'Test Mode'
              : 'Setup Needed'}
          </Badge>
        </div>
        <p>
          Security Policy: Online Razorpay payments are settled strictly upon server cryptographic
          signature or verified webhook confirmation. Manual confirmation of unverified online
          payments is disabled.
        </p>
        <p className="break-all font-mono text-[11px] text-brown">
          Webhook Endpoint: {webhookUrl} · Events: payment.captured, order.paid, payment.failed
        </p>
      </div>

      {/* Mobile Payment Cards */}
      <div className="space-y-3 md:hidden">
        {payments.map((p) => (
          <div key={p._id} className="rounded-[4px] border border-border bg-white p-4 shadow-card space-y-2 text-xs">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="font-semibold text-brown">{p.order?.orderNumber || 'Order'}</p>
                <p className="truncate text-[11px] text-brown-muted">{p.user?.email || 'Guest'}</p>
              </div>
              <Badge variant={p.status === 'captured' ? 'sage' : p.status === 'failed' ? 'danger' : 'champagne'}>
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
        ))}
        {payments.length === 0 && (
          <div className="rounded-[4px] border border-border bg-white p-6 text-center text-xs text-brown-muted">
            No payment records recorded yet.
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
            {payments.map((p) => (
              <tr key={p._id}>
                <td className="px-4 py-3 font-semibold text-brown">
                  {p.order?.orderNumber || 'Order'}
                </td>
                <td className="px-4 py-3 text-brown-muted">
                  {p.user?.email || 'Guest'}
                </td>
                <td className="px-4 py-3 uppercase">
                  {p.gateway} ({p.paymentMethod})
                </td>
                <td className="px-4 py-3 font-mono text-[11px]">
                  {p.gatewayPaymentId || p.gatewayOrderId || '—'}
                </td>
                <td className="px-4 py-3 font-semibold tabular-nums">{formatINR(p.amount)}</td>
                <td className="px-4 py-3">
                  <Badge variant={p.status === 'captured' ? 'sage' : p.status === 'failed' ? 'danger' : 'champagne'}>
                    {p.status}
                  </Badge>
                </td>
                <td className="px-4 py-3">{formatDate(p.createdAt)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
