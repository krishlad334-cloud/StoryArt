'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import {
  AlertTriangle,
  Gavel,
  IndianRupee,
  Package,
  RefreshCw,
  ShoppingBag,
  Users,
} from 'lucide-react';
import { GalleryDatePicker } from '@/components/ui/GalleryDatePicker';
import { Badge, Button, Skeleton } from '@/components/ui/primitives';
import { ApiClientError, apiFetch, hasUsableSession } from '@/lib/api';
import { useStoryArtStore } from '@/store/useStore';
import {
  formatINR,
  formatNumber,
  formatStatusLabel,
  getFulfillmentStatusTextClass,
  getPaymentStatusBadgeVariant,
} from '@/lib/utils';

interface DashboardData {
  metrics: {
    totalRevenue: number;
    auctionRevenue: number;
    totalOrders: number;
    pendingOrders: number;
    completedOrders: number;
    totalCustomers: number;
    totalProducts: number;
    activeProducts: number;
    lowStockProducts: number;
    activeAuctions: number;
    completedAuctions: number;
    pendingInquiries?: number;
    mediaAssetsCount?: number;
    mediaStorageUsedBytes?: number;
  };
  recentOrders: Array<{
    _id: string;
    orderNumber: string;
    paymentStatus: string;
    fulfillmentStatus: string;
    pricing: { grandTotal: number };
    createdAt: string;
    user?: { name: string; email: string } | null;
    guestEmail?: string;
  }>;
  recentCustomers: Array<{
    _id: string;
    name: string;
    email: string;
    createdAt: string;
  }>;
  bestsellers: Array<{
    _id: string;
    title: string;
    soldCount: number;
    basePrice: number;
    discountPrice?: number;
  }>;
  salesChart: Array<{ date: string; orders: number; revenue: number }>;
  categoryPerformance: Array<{ categoryName: string; units: number; revenue: number }>;
  integrations: Record<string, boolean | string>;
}

export default function AdminDashboardPage() {
  const [range, setRange] = useState<'daily' | 'weekly' | 'monthly' | 'custom'>('monthly');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');

  const loadDashboard = useCallback(
    (silent = false) => {
      if (!useStoryArtStore.getState().user || !hasUsableSession()) {
        return;
      }
      if (silent) {
        setRefreshing(true);
      } else {
        setLoading(true);
      }
      setError('');
      const params = new URLSearchParams({ range });
      if (range === 'custom' && startDate) params.set('startDate', startDate);
      if (range === 'custom' && endDate) params.set('endDate', endDate);

      apiFetch<DashboardData>(`/admin/dashboard?${params.toString()}`)
        .then((res) => setData(res.data))
        .catch((err) => {
          if (err instanceof ApiClientError && err.status === 401) {
            return;
          }
          setError(err instanceof Error ? err.message : 'Unable to load dashboard analytics');
        })
        .finally(() => {
          setLoading(false);
          setRefreshing(false);
        });
    },
    [range, startDate, endDate]
  );

  useEffect(() => {
    loadDashboard(Boolean(data));
    // Intentionally omit `data` so range/date filters trigger clean live fetch
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [range, startDate, endDate]);

  useEffect(() => {
    const refreshIfVisible = () => {
      if (document.visibilityState === 'visible') {
        loadDashboard(true);
      }
    };
    window.addEventListener('focus', refreshIfVisible);
    document.addEventListener('visibilitychange', refreshIfVisible);
    const timer = window.setInterval(refreshIfVisible, 30_000);
    return () => {
      window.removeEventListener('focus', refreshIfVisible);
      document.removeEventListener('visibilitychange', refreshIfVisible);
      window.clearInterval(timer);
    };
  }, [loadDashboard]);

  if (loading && !data) {
    return (
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {Array.from({ length: 8 }).map((_, i) => (
          <Skeleton key={i} className="h-28" />
        ))}
      </div>
    );
  }

  if (error && !data) {
    return (
      <div className="rounded-[4px] border border-border bg-white p-6 text-sm text-[#8E3535] shadow-card">
        <p className="font-semibold">Dashboard Data Unavailable</p>
        <p className="mt-1 text-xs">{error}</p>
      </div>
    );
  }

  if (!data) return null;

  const cards = [
    { label: 'Total Revenue', val: formatINR(data.metrics.totalRevenue), icon: IndianRupee, sub: `Auctions: ${formatINR(data.metrics.auctionRevenue)}` },
    { label: 'Total Orders', val: formatNumber(data.metrics.totalOrders), icon: Package, sub: `${formatNumber(data.metrics.pendingOrders)} pending · ${formatNumber(data.metrics.completedOrders)} delivered` },
    { label: 'Collectors', val: formatNumber(data.metrics.totalCustomers), icon: Users, sub: 'Registered patrons' },
    { label: 'Active Products', val: `${formatNumber(data.metrics.activeProducts)} / ${formatNumber(data.metrics.totalProducts)}`, icon: ShoppingBag, sub: `${formatNumber(data.metrics.lowStockProducts)} low-stock alerts` },
    { label: 'Live Auctions', val: formatNumber(data.metrics.activeAuctions), icon: Gavel, sub: `${formatNumber(data.metrics.completedAuctions)} completed` },
  ];

  const maxRev = Math.max(1, ...data.salesChart.map((d) => d.revenue));
  const maxCatRev = Math.max(1, ...data.categoryPerformance.map((c) => c.revenue));

  return (
    <div className="space-y-6 sm:space-y-8">
      {/* Date Filter Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-[4px] border border-border bg-white p-3.5 shadow-card sm:p-4">
        <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto">
          {(['daily', 'weekly', 'monthly', 'custom'] as const).map((r) => (
            <button
              key={r}
              type="button"
              onClick={() => setRange(r)}
              className={`rounded-[3px] border px-3 py-1.5 text-[11px] font-semibold uppercase tracking-wider sm:px-3.5 sm:text-xs ${
                range === r
                  ? 'border-brown bg-brown text-white'
                  : 'border-border bg-ivory text-brown-muted'
              }`}
            >
              {r}
            </button>
          ))}
          {range === 'custom' && (
            <div className="grid w-full grid-cols-2 gap-2 sm:flex sm:w-auto sm:items-center">
              <GalleryDatePicker
                size="sm"
                value={startDate}
                onChange={(val) => setStartDate(val)}
                placeholder="Start date"
                ariaLabel="Filter start date"
                highlightRangeStart={startDate}
                highlightRangeEnd={endDate}
                className="sm:w-40"
              />
              <GalleryDatePicker
                size="sm"
                value={endDate}
                onChange={(val) => setEndDate(val)}
                placeholder="End date"
                ariaLabel="Filter end date"
                highlightRangeStart={startDate}
                highlightRangeEnd={endDate}
                className="sm:w-40"
              />
            </div>
          )}
        </div>
        <Button
          type="button"
          size="sm"
          variant="outline"
          disabled={refreshing}
          onClick={() => loadDashboard(true)}
        >
          <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? 'animate-spin' : ''}`} />
          <span>{refreshing ? 'Syncing...' : 'Refresh'}</span>
        </Button>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3 xl:grid-cols-5">
        {cards.map((c) => {
          const Icon = c.icon;
          return (
            <div
              key={c.label}
              className="rounded-[4px] border border-border bg-white p-3.5 shadow-card last:col-span-2 sm:p-5 md:last:col-span-1"
            >
              <div className="flex items-center justify-between gap-1 text-[10px] uppercase tracking-wider text-brown-muted sm:text-xs">
                <span className="truncate">{c.label}</span>
                <Icon className="h-3.5 w-3.5 shrink-0 text-terracotta sm:h-4 sm:w-4" />
              </div>
              <div className="mt-1.5 font-sans text-xl font-bold tracking-tight tabular-nums text-brown sm:mt-2 sm:text-2xl">
                {c.val}
              </div>
              <div className="mt-1 text-[11px] leading-snug text-brown-muted sm:text-xs">{c.sub}</div>
            </div>
          );
        })}
      </div>

      {/* Low Stock & Pending Inquiries Callouts */}
      {data.metrics.lowStockProducts > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-[4px] border border-terracotta/70 bg-champagne/40 p-4 text-sm">
          <div className="flex items-center gap-2.5 text-brown">
            <AlertTriangle className="h-5 w-5 text-terracotta" />
            <span>
              <strong>{data.metrics.lowStockProducts}</strong> product(s) have variants at or below
              their low-stock threshold.
            </span>
          </div>
          <Link href="/admin/inventory">
            <Button size="sm" variant="outline">
              Review Inventory
            </Button>
          </Link>
        </div>
      )}

      {(data.metrics.pendingInquiries ?? 0) > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-[4px] border border-sage bg-ivory p-4 text-sm">
          <div className="flex items-center gap-2.5 text-brown">
            <Users className="h-5 w-5 text-sage" />
            <span>
              <strong>{data.metrics.pendingInquiries}</strong> open customer contact inquiry
              {data.metrics.pendingInquiries === 1 ? '' : 's'} waiting for review.
            </span>
          </div>
          <Link href="/admin/customers?tab=inquiries">
            <Button size="sm" variant="outline">
              Open Customer Inquiries
            </Button>
          </Link>
        </div>
      )}

      {/* Charts Row */}
      <div className="grid gap-5 lg:grid-cols-12 lg:gap-6">
        <div className="rounded-[4px] border border-border bg-white p-4 shadow-card sm:p-6 lg:col-span-7">
          <h2 className="font-serif text-xl font-medium text-brown sm:text-2xl">Sales Trend</h2>
          <p className="mt-1 text-[10px] font-medium uppercase tracking-wider text-brown-muted sm:hidden">
            Swipe chart horizontally →
          </p>
          {data.salesChart.length === 0 ? (
            <p className="mt-6 text-sm text-brown-muted">No orders recorded in this period.</p>
          ) : (
            <div className="mt-6 flex h-56 items-end gap-2 overflow-x-auto border-b border-border pb-2">
              {data.salesChart.map((pt) => {
                const barHeight = pt.revenue > 0 ? Math.max(6, Math.round((pt.revenue / maxRev) * 144)) : 2;
                return (
                  <div
                    key={pt.date}
                    className="flex h-full min-w-[44px] flex-1 flex-col items-center justify-end"
                    title={`${pt.date}: ${formatINR(pt.revenue)} (${pt.orders} orders)`}
                  >
                    <span className="mb-1 text-[10px] font-medium text-brown-muted">
                      {formatINR(pt.revenue)}
                    </span>
                    <div className="flex h-36 w-full items-end justify-center">
                      <div
                        style={{ height: `${barHeight}px` }}
                        className={`w-full max-w-[34px] rounded-t-[2px] transition-all ${
                          pt.revenue > 0
                            ? 'bg-terracotta/85 hover:bg-brown'
                            : 'bg-champagne'
                        }`}
                      />
                    </div>
                    <span className="mt-1 text-[10px] text-brown-soft">{pt.date.slice(5)}</span>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div className="rounded-[4px] border border-border bg-white p-4 shadow-card sm:p-6 lg:col-span-5">
          <h2 className="font-serif text-xl font-medium text-brown sm:text-2xl">Category Performance</h2>
          <div className="mt-5 space-y-4">
            {data.categoryPerformance.length === 0 ? (
              <p className="text-sm text-brown-muted">No category sales yet.</p>
            ) : (
              data.categoryPerformance.map((cat) => (
                <div key={cat.categoryName}>
                  <div className="flex justify-between text-xs font-medium text-brown">
                    <span>{cat.categoryName}</span>
                    <span>
                      {formatINR(cat.revenue)} ({cat.units} units)
                    </span>
                  </div>
                  <div className="mt-1.5 h-2.5 w-full overflow-hidden rounded-full bg-ivory">
                    <div
                      style={{
                        width: `${Math.max(8, Math.round((cat.revenue / maxCatRev) * 100))}%`,
                      }}
                      className="h-full bg-sage"
                    />
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {/* Recent Orders & Bestsellers */}
      <div className="grid gap-5 lg:grid-cols-12 lg:gap-6">
        <div className="rounded-[4px] border border-border bg-white p-4 shadow-card sm:p-6 lg:col-span-8">
          <div className="flex items-center justify-between">
            <h2 className="font-serif text-xl font-medium text-brown sm:text-2xl">Recent Orders</h2>
            <Link href="/admin/orders" className="text-xs font-semibold text-terracotta underline">
              View All
            </Link>
          </div>
          <div className="mt-4 text-xs">
            <div className="hidden grid-cols-[1.3fr_1.4fr_0.9fr_0.8fr_1fr] gap-2 border-b border-border pb-2.5 font-semibold text-brown-muted sm:grid">
              <span>Order</span>
              <span>Customer</span>
              <span>Total</span>
              <span>Payment</span>
              <span>Status</span>
            </div>
            <div className="divide-y divide-border/70">
              {data.recentOrders.length === 0 ? (
                <p className="py-6 text-sm text-brown-muted">No orders recorded yet.</p>
              ) : (
                data.recentOrders.map((o) => (
                  <div
                    key={o._id}
                    className="flex flex-col gap-1.5 py-3 sm:grid sm:grid-cols-[1.3fr_1.4fr_0.9fr_0.8fr_1fr] sm:items-center sm:gap-2"
                  >
                    <div className="flex items-center justify-between sm:block">
                      <span className="font-semibold text-brown">{o.orderNumber}</span>
                      <span className="font-medium tabular-nums sm:hidden">
                        {formatINR(o.pricing.grandTotal)}
                      </span>
                    </div>
                    <div className="grid grid-cols-[minmax(0,1fr)_82px_88px] items-center gap-2 text-brown-muted sm:contents">
                      <span className="truncate">{o.user?.name || o.guestEmail || 'Guest'}</span>
                      <span className="hidden font-medium tabular-nums text-brown sm:inline">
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
                  </div>
                ))
              )}
            </div>
          </div>
        </div>

        <div className="rounded-[4px] border border-border bg-white p-4 shadow-card sm:p-6 lg:col-span-4">
          <h2 className="font-serif text-xl font-medium text-brown sm:text-2xl">Best-Selling Works</h2>
          <div className="mt-4 space-y-3">
            {data.bestsellers.length === 0 ? (
              <p className="py-4 text-xs text-brown-muted">No product sales recorded in this period.</p>
            ) : (
              data.bestsellers.map((p) => (
                <div key={p._id} className="flex items-center justify-between border-b border-border/60 pb-2.5 text-xs">
                  <div className="min-w-0 pr-2">
                    <div className="truncate font-medium text-brown">{p.title}</div>
                    <div className="text-brown-muted">{p.soldCount} sold</div>
                  </div>
                  <span className="font-semibold tabular-nums">
                    {formatINR(p.discountPrice ?? p.basePrice)}
                  </span>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
