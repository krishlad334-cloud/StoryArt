'use client';

import React, { useEffect, useState } from 'react';
import { Badge } from '@/components/ui/primitives';
import { apiFetch } from '@/lib/api';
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
  const [error, setError] = useState('');

  useEffect(() => {
    apiFetch<PaymentRow[]>('/admin/payments')
      .then((res) => setPayments(res.data))
      .catch((err) =>
        setError(err instanceof Error ? err.message : 'Could not load payment records')
      );
  }, []);

  return (
    <div className="space-y-4">
      {error && (
        <div className="rounded-[4px] border border-[#C66B6B]/40 bg-[#F8E4E4] p-4 text-xs text-[#8E3535]">
          {error}
        </div>
      )}
      <div className="rounded-[4px] border border-border bg-white p-4 text-xs text-brown-muted">
        Security Policy: Online Razorpay payments are settled strictly upon server cryptographic
        signature or verified webhook confirmation. Manual confirmation of unverified online payments
        is disabled.
      </div>

      <div className="overflow-x-auto rounded-[4px] border border-border bg-white shadow-card">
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
