'use client';

import React, { Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { Mail, MessageSquare, Phone } from 'lucide-react';
import { Badge, Button, Input } from '@/components/ui/primitives';
import { StoryArtLoader } from '@/components/ui/StoryArtLoader';
import { apiFetch } from '@/lib/api';
import { formatDateTime, formatINR, formatStatusLabel } from '@/lib/utils';
import { useStoryArtStore } from '@/store/useStore';

interface CustomerRow {
  _id: string;
  name: string;
  email: string;
  mobile: string;
  accountStatus: 'active' | 'blocked';
  createdAt: string;
}

interface InquiryRow {
  _id: string;
  name: string;
  email: string;
  phone?: string;
  subject: string;
  message: string;
  inquiryType: 'general' | 'custom_framing' | 'auction' | 'order_support' | 'wholesale';
  status: 'new' | 'in_progress' | 'resolved';
  createdAt: string;
}

function AdminCustomersContent() {
  const searchParams = useSearchParams();
  const initialTab = searchParams.get('tab') === 'inquiries' ? 'inquiries' : 'customers';

  const [tab, setTab] = useState<'customers' | 'inquiries'>(initialTab);
  const [customers, setCustomers] = useState<CustomerRow[]>([]);
  const [inquiries, setInquiries] = useState<InquiryRow[]>([]);
  const [inquiryFilter, setInquiryFilter] = useState<'all' | 'new' | 'in_progress' | 'resolved'>('all');
  const [search, setSearch] = useState('');
  const [detail, setDetail] = useState<{
    customer: CustomerRow;
    orders: Array<{
      _id: string;
      orderNumber: string;
      pricing: { grandTotal: number };
      fulfillmentStatus: string;
    }>;
    bids: Array<{ _id: string; amount: number; auction?: { title: string } }>;
  } | null>(null);
  const detailRef = useRef<HTMLDivElement>(null);
  const pushToast = useStoryArtStore((s) => s.pushToast);

  useEffect(() => {
    if (searchParams.get('tab') === 'inquiries') {
      setTab('inquiries');
    }
  }, [searchParams]);

  const loadCustomers = useCallback(() => {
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

  const loadInquiries = useCallback(() => {
    apiFetch<InquiryRow[]>('/admin/inquiries')
      .then((res) => setInquiries(res.data))
      .catch((err) =>
        pushToast({
          title: 'Could not load inquiries',
          description: err instanceof Error ? err.message : undefined,
          variant: 'error',
        })
      );
  }, [pushToast]);

  useEffect(() => {
    loadCustomers();
    loadInquiries();
  }, [loadCustomers, loadInquiries]);

  const openInquiriesCount = useMemo(
    () => inquiries.filter((inq) => inq.status !== 'resolved').length,
    [inquiries]
  );

  const filteredInquiries = useMemo(() => {
    const q = search.trim().toLowerCase();
    return inquiries.filter((inq) => {
      if (inquiryFilter !== 'all' && inq.status !== inquiryFilter) return false;
      if (!q) return true;
      return (
        inq.name.toLowerCase().includes(q) ||
        inq.email.toLowerCase().includes(q) ||
        inq.subject.toLowerCase().includes(q) ||
        inq.message.toLowerCase().includes(q)
      );
    });
  }, [inquiries, inquiryFilter, search]);

  const inspectCustomer = async (id: string) => {
    try {
      const res = await apiFetch<typeof detail>(`/admin/customers/${id}`);
      setDetail(res.data);
      if (typeof window !== 'undefined' && window.innerWidth < 1024) {
        setTimeout(() => detailRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 60);
      }
    } catch (err) {
      pushToast({
        title: 'Could not load customer profile',
        description: err instanceof Error ? err.message : undefined,
        variant: 'error',
      });
    }
  };

  const toggleStatus = async (c: CustomerRow) => {
    const next = c.accountStatus === 'active' ? 'blocked' : 'active';
    try {
      await apiFetch(`/admin/customers/${c._id}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ accountStatus: next }),
      });
      loadCustomers();
      if (detail?.customer._id === c._id) {
        await inspectCustomer(c._id);
      }
      pushToast({ title: `Account marked ${next}`, variant: 'success' });
    } catch (err) {
      pushToast({
        title: 'Status update failed',
        description: err instanceof Error ? err.message : undefined,
        variant: 'error',
      });
    }
  };

  const updateInquiryStatus = async (id: string, status: InquiryRow['status']) => {
    try {
      await apiFetch(`/admin/inquiries/${id}`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      });
      loadInquiries();
      pushToast({ title: `Inquiry marked ${formatStatusLabel(status)}`, variant: 'success' });
    } catch (err) {
      pushToast({
        title: 'Could not update inquiry',
        description: err instanceof Error ? err.message : undefined,
        variant: 'error',
      });
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 rounded-[4px] border border-border bg-white p-4 shadow-card sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setTab('customers')}
            className={`rounded-[3px] border px-3.5 py-2 text-xs font-semibold transition-colors ${
              tab === 'customers'
                ? 'border-brown bg-brown text-white'
                : 'border-border bg-ivory text-brown-muted'
            }`}
          >
            Collectors ({customers.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('inquiries')}
            className={`inline-flex items-center gap-2 rounded-[3px] border px-3.5 py-2 text-xs font-semibold transition-colors ${
              tab === 'inquiries'
                ? 'border-brown bg-brown text-white'
                : 'border-border bg-ivory text-brown-muted'
            }`}
          >
            <MessageSquare className="h-3.5 w-3.5" />
            <span>Contact Inquiries</span>
            {openInquiriesCount > 0 && (
              <span
                className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold ${
                  tab === 'inquiries'
                    ? 'bg-white/20 text-white'
                    : 'bg-terracotta text-white'
                }`}
              >
                {openInquiriesCount}
              </span>
            )}
          </button>
        </div>

        <Input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder={
            tab === 'customers'
              ? 'Search customers by name, email, or phone...'
              : 'Search inquiries by sender or subject...'
          }
          className="w-full sm:max-w-xs"
        />
      </div>

      {tab === 'customers' ? (
        <div className="grid gap-6 lg:grid-cols-12">
          {/* Mobile Customer Cards */}
          <div className="space-y-3 md:hidden">
            {customers.map((c) => (
              <div
                key={c._id}
                className="space-y-3 rounded-[4px] border border-border bg-white p-4 text-xs shadow-card"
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
                No registered customers yet.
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
                  <tr
                    key={c._id}
                    className="cursor-pointer hover:bg-ivory/70"
                    onClick={() => void inspectCustomer(c._id)}
                  >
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
                {customers.length === 0 && (
                  <tr>
                    <td colSpan={4} className="px-4 py-8 text-center text-brown-muted">
                      No registered customers yet.
                    </td>
                  </tr>
                )}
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
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h2 className="font-serif text-2xl text-brown">{detail.customer.name}</h2>
                    <p className="text-brown-muted">{detail.customer.email}</p>
                    <p className="text-brown-muted">{detail.customer.mobile}</p>
                  </div>
                  <Badge variant={detail.customer.accountStatus === 'active' ? 'sage' : 'danger'}>
                    {detail.customer.accountStatus}
                  </Badge>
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
                    {detail.orders.length === 0 && (
                      <p className="text-brown-muted">No orders placed yet.</p>
                    )}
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
                    {detail.bids.length === 0 && (
                      <p className="text-brown-muted">No bids recorded.</p>
                    )}
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="flex flex-wrap gap-1.5">
            {(['all', 'new', 'in_progress', 'resolved'] as const).map((statusKey) => (
              <button
                key={statusKey}
                type="button"
                onClick={() => setInquiryFilter(statusKey)}
                className={`rounded-[3px] border px-3 py-1.5 text-xs font-medium capitalize transition-colors ${
                  inquiryFilter === statusKey
                    ? 'border-brown bg-brown text-white'
                    : 'border-border bg-white text-brown-muted'
                }`}
              >
                {formatStatusLabel(statusKey)}
              </button>
            ))}
          </div>

          {filteredInquiries.map((inq) => (
            <div
              key={inq._id}
              className="rounded-[4px] border border-border bg-white p-4 text-xs shadow-card sm:p-5"
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-serif text-lg font-medium text-brown">{inq.subject}</span>
                    <Badge
                      variant={
                        inq.status === 'resolved'
                          ? 'sage'
                          : inq.status === 'in_progress'
                            ? 'terracotta'
                            : 'champagne'
                      }
                    >
                      {formatStatusLabel(inq.status)}
                    </Badge>
                    <Badge variant="outline">{formatStatusLabel(inq.inquiryType)}</Badge>
                  </div>
                  <div className="flex flex-wrap items-center gap-3 text-[11px] text-brown-muted">
                    <span className="font-semibold text-brown">{inq.name}</span>
                    <a href={`mailto:${inq.email}`} className="inline-flex items-center gap-1 hover:text-brown">
                      <Mail className="h-3 w-3" /> {inq.email}
                    </a>
                    {inq.phone && (
                      <span className="inline-flex items-center gap-1">
                        <Phone className="h-3 w-3" /> {inq.phone}
                      </span>
                    )}
                    <span>{formatDateTime(inq.createdAt)}</span>
                  </div>
                </div>

                <div className="flex flex-wrap gap-2">
                  {inq.status !== 'in_progress' && (
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => void updateInquiryStatus(inq._id, 'in_progress')}
                    >
                      In Progress
                    </Button>
                  )}
                  {inq.status !== 'resolved' ? (
                    <Button
                      size="sm"
                      onClick={() => void updateInquiryStatus(inq._id, 'resolved')}
                    >
                      Mark Resolved
                    </Button>
                  ) : (
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => void updateInquiryStatus(inq._id, 'new')}
                    >
                      Reopen
                    </Button>
                  )}
                </div>
              </div>

              <p className="mt-3 whitespace-pre-wrap rounded-[3px] border border-border/60 bg-ivory/60 p-3 text-xs leading-relaxed text-brown">
                {inq.message}
              </p>
            </div>
          ))}

          {filteredInquiries.length === 0 && (
            <div className="rounded-[4px] border border-border bg-white p-8 text-center text-xs text-brown-muted shadow-card">
              No contact form inquiries match this filter.
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export default function AdminCustomersPage() {
  return (
    <Suspense
      fallback={
        <StoryArtLoader
          fullScreen
          label="Loading Customers & Inquiries..."
          sublabel="Fetching patron directory"
        />
      }
    >
      <AdminCustomersContent />
    </Suspense>
  );
}
