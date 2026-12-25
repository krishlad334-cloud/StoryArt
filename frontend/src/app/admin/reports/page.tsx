'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Box,
  CreditCard,
  Download,
  FileSpreadsheet,
  Gavel,
  IndianRupee,
  Mail,
  Package,
  RotateCcw,
  Search,
  ShoppingBag,
  TrendingUp,
  Users,
} from 'lucide-react';
import { GalleryDatePicker } from '@/components/ui/GalleryDatePicker';
import { Badge, Button, Input } from '@/components/ui/primitives';
import { apiFetch, getApiBaseUrl, getStoredAccessToken } from '@/lib/api';
import { formatINR, formatNumber } from '@/lib/utils';
import { useStoryArtStore } from '@/store/useStore';

const REPORT_TYPES = [
  { key: 'sales', label: 'Sales', icon: TrendingUp },
  { key: 'orders', label: 'Orders', icon: Package },
  { key: 'revenue', label: 'Revenue', icon: IndianRupee },
  { key: 'products', label: 'Products', icon: ShoppingBag },
  { key: 'inventory', label: 'Inventory', icon: Box },
  { key: 'customers', label: 'Customers', icon: Users },
  { key: 'payments', label: 'Payments', icon: CreditCard },
  { key: 'refunds', label: 'Refunds', icon: RotateCcw },
  { key: 'auctions', label: 'Auctions', icon: Gavel },
];

export default function AdminReportsPage() {
  const user = useStoryArtStore((s) => s.user);
  const pushToast = useStoryArtStore((s) => s.pushToast);

  const [type, setType] = useState('sales');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [rowSearch, setRowSearch] = useState('');
  const [recipientEmail, setRecipientEmail] = useState(
    user?.email || 'storyart777@gmail.com'
  );
  const [downloading, setDownloading] = useState<'csv' | 'xlsx' | 'email' | null>(null);
  const [loading, setLoading] = useState(false);
  const [dataset, setDataset] = useState<{
    columns: string[];
    rows: Array<Record<string, unknown>>;
  }>({ columns: [], rows: [] });

  useEffect(() => {
    if (user?.email) {
      setRecipientEmail((prev) => prev || user.email);
    }
  }, [user?.email]);

  const queryParams = useMemo(() => {
    const params = new URLSearchParams({ type });
    if (startDate) params.set('startDate', startDate);
    if (endDate) params.set('endDate', endDate);
    return params.toString();
  }, [type, startDate, endDate]);

  const loadReport = useCallback(() => {
    setLoading(true);
    apiFetch<{ type: string; columns: string[]; rows: Array<Record<string, unknown>> }>(
      `/admin/reports?${queryParams}`
    )
      .then((res) => setDataset({ columns: res.data.columns, rows: res.data.rows }))
      .catch((err) =>
        pushToast({
          title: 'Could not load report',
          description: err instanceof Error ? err.message : undefined,
          variant: 'error',
        })
      )
      .finally(() => setLoading(false));
  }, [queryParams, pushToast]);

  useEffect(() => {
    loadReport();
  }, [loadReport]);

  const filteredRows = useMemo(() => {
    const needle = rowSearch.trim().toLowerCase();
    if (!needle) return dataset.rows;
    return dataset.rows.filter((row) =>
      dataset.columns.some((col) =>
        String(row[col] ?? '')
          .toLowerCase()
          .includes(needle)
      )
    );
  }, [dataset, rowSearch]);

  const summaryStats = useMemo(() => {
    const rows = filteredRows;
    const sumField = (field: string) =>
      rows.reduce((sum, row) => sum + (Number(row[field]) || 0), 0);

    if (type === 'sales' || type === 'orders' || type === 'revenue') {
      return [
        { label: 'Orders', value: formatNumber(rows.length) },
        { label: 'Gross Value', value: formatINR(sumField('GrandTotal')) },
        { label: 'Taxes', value: formatINR(sumField('Tax')) },
        { label: 'Discounts', value: formatINR(sumField('Discount')) },
      ];
    }
    if (type === 'payments') {
      return [
        { label: 'Transactions', value: formatNumber(rows.length) },
        { label: 'Total Volume', value: formatINR(sumField('Amount')) },
      ];
    }
    if (type === 'refunds') {
      return [
        { label: 'Refunded Records', value: formatNumber(rows.length) },
        { label: 'Refund Total', value: formatINR(sumField('RefundAmount')) },
      ];
    }
    if (type === 'products' || type === 'inventory') {
      return [
        { label: 'SKU Variants', value: formatNumber(rows.length) },
        { label: 'Available Units', value: formatNumber(sumField('AvailableStock')) },
        { label: 'Reserved Units', value: formatNumber(sumField('ReservedStock')) },
        { label: 'Units Sold', value: formatNumber(sumField('SoldStock')) },
      ];
    }
    return [{ label: 'Records', value: formatNumber(rows.length) }];
  }, [filteredRows, type]);

  const applyQuickRange = (days: number | null) => {
    if (days === null) {
      setStartDate('');
      setEndDate('');
      return;
    }
    const end = new Date();
    const start = new Date(Date.now() - days * 86_400_000);
    setStartDate(start.toISOString().slice(0, 10));
    setEndDate(end.toISOString().slice(0, 10));
  };

  const handleExport = async (format: 'csv' | 'xlsx') => {
    setDownloading(format);
    try {
      const token = getStoredAccessToken();
      const res = await fetch(
        `${getApiBaseUrl()}/admin/reports/export?${queryParams}&format=${format}`,
        {
          credentials: 'include',
          headers: token ? { Authorization: `Bearer ${token}` } : {},
        }
      );
      if (!res.ok) {
        throw new Error('Failed to export report');
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `story-art-${type}-report.${format}`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      pushToast({ title: `Exported ${format.toUpperCase()} report`, variant: 'success' });
    } catch (err) {
      pushToast({
        title: 'Export failed',
        description: err instanceof Error ? err.message : undefined,
        variant: 'error',
      });
    } finally {
      setDownloading(null);
    }
  };

  const handleEmailReport = async () => {
    setDownloading('email');
    try {
      const trimmedEmail = recipientEmail.trim();
      const res = await apiFetch<{ recipient: string }>(
        `/admin/reports/email?${queryParams}&format=xlsx`,
        {
          method: 'POST',
          body: JSON.stringify(trimmedEmail ? { recipientEmail: trimmedEmail } : {}),
        }
      );
      pushToast({
        title: 'Report emailed',
        description: `The Excel report was sent to ${res.data.recipient}.`,
        variant: 'success',
      });
    } catch (err) {
      pushToast({
        title: 'Could not email report',
        description: err instanceof Error ? err.message : undefined,
        variant: 'error',
      });
    } finally {
      setDownloading(null);
    }
  };

  return (
    <div className="space-y-5">
      {/* Report Type Selector + Exports */}
      <div className="space-y-4 rounded-[4px] border border-border bg-white p-3.5 shadow-card sm:p-5">
        <div
          role="group"
          aria-label="Report categories"
          className="grid grid-cols-3 gap-2 sm:flex sm:flex-wrap sm:gap-2"
        >
          {REPORT_TYPES.map((r) => {
            const Icon = r.icon;
            const active = type === r.key;
            return (
              <button
                key={r.key}
                type="button"
                aria-pressed={active}
                onClick={() => setType(r.key)}
                className={`flex min-h-[54px] flex-col items-center justify-center gap-1 rounded-lg border px-1.5 py-2 text-[11px] font-semibold transition-all active:scale-[0.98] sm:min-h-0 sm:flex-row sm:gap-1.5 sm:rounded-[3px] sm:px-3 sm:py-1.5 sm:text-xs sm:font-medium ${
                  active
                    ? 'border-brown bg-brown text-white shadow-sm'
                    : 'border-border bg-ivory/80 text-brown hover:border-brown/35 hover:bg-champagne/40 sm:text-brown-muted sm:hover:text-brown'
                }`}
              >
                <Icon
                  aria-hidden="true"
                  className={`h-3.5 w-3.5 shrink-0 ${active ? 'text-champagne' : 'text-terracotta sm:text-current'}`}
                />
                <span className="truncate">{r.label}</span>
              </button>
            );
          })}
        </div>

        <div className="grid gap-3 border-t border-border/70 pt-4 text-xs sm:grid-cols-2 lg:grid-cols-12">
          <div className="relative lg:col-span-3">
            <Search className="absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-brown-muted" />
            <Input
              value={rowSearch}
              onChange={(e) => setRowSearch(e.target.value)}
              placeholder="Search report rows..."
              className="pl-8"
            />
          </div>

          <div className="grid grid-cols-2 gap-2 lg:col-span-4">
            <GalleryDatePicker
              size="lg"
              value={startDate}
              onChange={(val) => setStartDate(val)}
              placeholder="From date"
              ariaLabel="Report start date"
              highlightRangeStart={startDate}
              highlightRangeEnd={endDate}
            />
            <GalleryDatePicker
              size="lg"
              value={endDate}
              onChange={(val) => setEndDate(val)}
              placeholder="To date"
              ariaLabel="Report end date"
              highlightRangeStart={startDate}
              highlightRangeEnd={endDate}
            />
          </div>

          <div className="flex flex-wrap items-center gap-1.5 lg:col-span-5 lg:justify-end">
            <button
              type="button"
              onClick={() => applyQuickRange(7)}
              className="rounded-[3px] border border-border bg-ivory px-2.5 py-2 text-[11px] font-medium text-brown hover:bg-champagne/50"
            >
              Last 7D
            </button>
            <button
              type="button"
              onClick={() => applyQuickRange(30)}
              className="rounded-[3px] border border-border bg-ivory px-2.5 py-2 text-[11px] font-medium text-brown hover:bg-champagne/50"
            >
              Last 30D
            </button>
            {(startDate || endDate) && (
              <button
                type="button"
                onClick={() => applyQuickRange(null)}
                className="rounded-[3px] border border-border px-2.5 py-2 text-[11px] font-medium text-brown-muted hover:text-brown"
              >
                All Time
              </button>
            )}
          </div>
        </div>

        <div className="flex flex-col gap-3 border-t border-border/70 pt-4 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
            <Input
              type="email"
              value={recipientEmail}
              onChange={(e) => setRecipientEmail(e.target.value)}
              placeholder="Recipient email"
              aria-label="Report email recipient"
              className="w-full sm:w-60"
            />
            <Button
              size="sm"
              variant="secondary"
              className="w-full sm:w-auto"
              disabled={downloading !== null}
              onClick={() => void handleEmailReport()}
            >
              <Mail className="h-3.5 w-3.5" />
              {downloading === 'email' ? 'Sending...' : 'Email Report'}
            </Button>
          </div>

          <div className="flex w-full gap-2 sm:w-auto">
            <Button
              size="sm"
              variant="outline"
              className="flex-1 whitespace-nowrap sm:flex-initial"
              disabled={downloading !== null}
              onClick={() => void handleExport('csv')}
            >
              <Download className="h-3.5 w-3.5 shrink-0" />
              {downloading === 'csv' ? 'Exporting...' : 'Export CSV'}
            </Button>
            <Button
              size="sm"
              className="flex-1 whitespace-nowrap sm:flex-initial"
              disabled={downloading !== null}
              onClick={() => void handleExport('xlsx')}
            >
              <FileSpreadsheet className="h-3.5 w-3.5 shrink-0" />
              {downloading === 'xlsx' ? 'Exporting...' : 'Export Excel'}
            </Button>
          </div>
        </div>
      </div>

      {/* Summary Strip */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {summaryStats.map((stat) => (
          <div key={stat.label} className="rounded-[4px] border border-border bg-white p-3.5 shadow-card">
            <span className="block text-[10px] uppercase tracking-wider text-brown-muted">
              {stat.label}
            </span>
            <span className="mt-1 block font-sans text-lg font-bold tabular-nums text-brown">
              {stat.value}
            </span>
          </div>
        ))}
      </div>

      {/* Mobile Report Cards */}
      <div className="space-y-3 md:hidden">
        {filteredRows.map((row, idx) => (
          <div key={idx} className="space-y-1.5 rounded-[4px] border border-border bg-white p-4 text-xs shadow-card">
            {dataset.columns.map((col) => (
              <div
                key={col}
                className="flex items-start justify-between gap-3 border-b border-border/40 pb-1 last:border-0 last:pb-0"
              >
                <span className="text-brown-muted">{col}</span>
                <span className="break-all text-right font-medium text-brown">
                  {String(row[col] ?? '')}
                </span>
              </div>
            ))}
          </div>
        ))}
        {filteredRows.length === 0 && !loading && (
          <div className="rounded-[4px] border border-border bg-white p-6 text-center text-xs text-brown-muted">
            No records match this report filter.
          </div>
        )}
      </div>

      {/* Desktop Report Table */}
      <div className="hidden overflow-x-auto rounded-[4px] border border-border bg-white shadow-card md:block">
        <table className="w-full text-left text-xs">
          <thead className="border-b border-border bg-ivory/70 text-brown-muted">
            <tr>
              {dataset.columns.map((col) => (
                <th key={col} className="whitespace-nowrap px-4 py-3">
                  {col}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-border/70">
            {filteredRows.map((row, idx) => (
              <tr key={idx} className="hover:bg-ivory/40">
                {dataset.columns.map((col) => {
                  const val = String(row[col] ?? '');
                  if (col === 'StockStatus') {
                    return (
                      <td key={col} className="whitespace-nowrap px-4 py-2.5">
                        <Badge variant={val === 'Low Stock' ? 'danger' : 'sage'}>{val}</Badge>
                      </td>
                    );
                  }
                  return (
                    <td key={col} className="whitespace-nowrap px-4 py-2.5">
                      {val}
                    </td>
                  );
                })}
              </tr>
            ))}
            {filteredRows.length === 0 && !loading && (
              <tr>
                <td
                  colSpan={Math.max(1, dataset.columns.length)}
                  className="px-4 py-8 text-center text-sm text-brown-muted"
                >
                  No records match this report filter.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
