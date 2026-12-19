'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Badge, Button, Input } from '@/components/ui/primitives';
import { apiFetch } from '@/lib/api';
import { formatINR } from '@/lib/utils';
import { useStoryArtStore } from '@/store/useStore';

interface CustomerRow {
  _id: string;
  name: string;
  email: string;
  mobile: string;
  accountStatus: 'active' | 'blocked';
  createdAt: string;
}

export default function AdminCustomersPage() {
  const [customers, setCustomers] = useState<CustomerRow[]>([]);
  const [search, setSearch] = useState('');
  const [detail, setDetail] = useState<{
    customer: CustomerRow;
    orders: Array<{ _id: string; orderNumber: string; pricing: { grandTotal: number }; fulfillmentStatus: string }>;
    bids: Array<{ _id: string; amount: number; auction?: { title: string } }>;
  } | null>(null);
  const detailRef = useRef<HTMLDivElement>(null);
  const pushToast = useStoryArtStore((s) => s.pushToast);

  const load = useCallback(() => {
    const q = search ? `?search=${encodeURIComponent(search)}` : '';
    apiFetch<CustomerRow[]>(`/admin/customers${q}`)
      .then((res) => setCustomers(res.data))
      .catch((err) =>
        pushToast({
          title: 'Could not load customers',
          description: err instanceof Error ? err.message : undefined,
          variant: 'error',
        })
      );
  }, [search, pushToast]);

  useEffect(() => {
    load();
  }, [load]);

  const inspectCustomer = async (id: string) => {
    const res = await apiFetch<typeof detail>(`/admin/customers/${id}`);
    setDetail(res.data);
    if (typeof window !== 'undefined' && window.innerWidth < 1024) {
      setTimeout(() => detailRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 60);
    }
  };

  const toggleStatus = async (c: CustomerRow) => {
    const next = c.accountStatus === 'active' ? 'blocked' : 'active';
    await apiFetch(`/admin/customers/${c._id}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ accountStatus: next }),
    });
    load();
    if (detail?.customer._id === c._id) {
      await inspectCustomer(c._id);
    }
    pushToast({ title: `Account marked ${next}` });
  };

  return (
    <div className="space-y-6">
      <Input
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        placeholder="Search customers by name, email, or phone..."
        className="w-full sm:max-w-sm"
      />

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Mobile Customer Cards */}
        <div className="space-y-3 md:hidden">
          {customers.map((c) => (
            <div
              key={c._id}
              className="rounded-[4px] border border-border bg-white p-4 shadow-card space-y-3 text-xs"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="font-semibold text-brown">{c.name}</p>
                  <p className="truncate text-brown-muted">{c.email}</p>
                  <p className="mt-0.5 text-brown-muted">{c.mobile}</p>
                </div>
                <Badge variant={c.accountStatus === 'active' ? 'sage' : 'danger'}>
                  {c.accountStatus}
                </Badge>
              </div>
              <div className="flex gap-2">
                <Button
                  size="sm"
                  variant="outline"
                  className="flex-1"
                  onClick={() => void inspectCustomer(c._id)}
                >
                  Inspect History
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => void toggleStatus(c)}
                >
                  {c.accountStatus === 'active' ? 'Block' : 'Unblock'}
                </Button>
              </div>
            </div>
          ))}
          {customers.length === 0 && (
            <div className="rounded-[4px] border border-border bg-white p-6 text-center text-xs text-brown-muted">
              No matching collectors found.
            </div>
          )}
        </div>

        <div className="hidden overflow-x-auto rounded-[4px] border border-border bg-white shadow-card md:block lg:col-span-7">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-border bg-ivory/70 text-brown-muted">
              <tr>
                <th className="px-4 py-3">Collector</th>
                <th className="px-4 py-3">Mobile</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/70">
              {customers.map((c) => (
                <tr key={c._id} className="cursor-pointer hover:bg-ivory/70" onClick={() => void inspectCustomer(c._id)}>
                  <td className="px-4 py-3">
                    <div className="font-semibold text-brown">{c.name}</div>
                    <div className="text-[11px] text-brown-muted">{c.email}</div>
                  </td>
                  <td className="px-4 py-3">{c.mobile}</td>
                  <td className="px-4 py-3">
                    <Badge variant={c.accountStatus === 'active' ? 'sage' : 'danger'}>
                      {c.accountStatus}
                    </Badge>
                  </td>
                  <td className="px-4 py-3 text-right">
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={(e) => {
                        e.stopPropagation();
                        void toggleStatus(c);
                      }}
                    >
                      {c.accountStatus === 'active' ? 'Block' : 'Unblock'}
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div
          id="customer-detail-panel"
          ref={detailRef}
          className="scroll-mt-32 rounded-[4px] border border-border bg-white p-4 shadow-card sm:p-6 lg:col-span-5"
        >
          {!detail ? (
            <p className="text-sm text-brown-muted">Select a customer to inspect profile &amp; history.</p>
          ) : (
            <div className="space-y-4 text-xs">
              <div>
                <h2 className="font-serif text-2xl text-brown">{detail.customer.name}</h2>
                <p className="text-brown-muted">{detail.customer.email}</p>
              </div>
              <div className="border-t border-border pt-3">
                <h3 className="font-semibold text-brown">Orders ({detail.orders.length})</h3>
                <div className="mt-2 space-y-1.5">
                  {detail.orders.map((o) => (
                    <div key={o._id} className="flex justify-between">
                      <span>{o.orderNumber}</span>
                      <span>{formatINR(o.pricing.grandTotal)}</span>
                    </div>
                  ))}
                </div>
              </div>
              <div className="border-t border-border pt-3">
                <h3 className="font-semibold text-brown">Auction Bids ({detail.bids.length})</h3>
                <div className="mt-2 space-y-1.5">
                  {detail.bids.map((b) => (
                    <div key={b._id} className="flex justify-between">
                      <span>{b.auction?.title || 'Auction'}</span>
                      <span>{formatINR(b.amount)}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
