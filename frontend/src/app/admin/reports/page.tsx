'use client';

import React, { useEffect, useState } from 'react';
import { Download, FileSpreadsheet } from 'lucide-react';
import { Button } from '@/components/ui/primitives';
import { apiFetch, getApiBaseUrl, getStoredAccessToken } from '@/lib/api';
import { useStoryArtStore } from '@/store/useStore';

const REPORT_TYPES = [
  { key: 'sales', label: 'Sales & Revenue Report' },
  { key: 'orders', label: 'Orders Report' },
  { key: 'products', label: 'Products & Inventory Report' },
  { key: 'customers', label: 'Customers Report' },
  { key: 'payments', label: 'Payments Report' },
  { key: 'refunds', label: 'Refunds Report' },
  { key: 'auctions', label: 'Auctions Report' },
];

export default function AdminReportsPage() {
  const [type, setType] = useState('sales');
  const [downloading, setDownloading] = useState<'csv' | 'xlsx' | 'email' | null>(null);
  const [dataset, setDataset] = useState<{
    columns: string[];
    rows: Array<Record<string, unknown>>;
  }>({ columns: [], rows: [] });
  const pushToast = useStoryArtStore((s) => s.pushToast);

  useEffect(() => {
    apiFetch<typeof dataset & { type: string }>(`/admin/reports?type=${type}`)
      .then((res) => setDataset({ columns: res.data.columns, rows: res.data.rows }))
      .catch((err) =>
        pushToast({
          title: 'Could not load report',
          description: err instanceof Error ? err.message : undefined,
          variant: 'error',
        })
      );
  }, [type, pushToast]);

  const handleExport = async (format: 'csv' | 'xlsx') => {
    setDownloading(format);
    try {
      const token = getStoredAccessToken();
      const res = await fetch(
        `${getApiBaseUrl()}/admin/reports/export?type=${type}&format=${format}`,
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
      await apiFetch(`/admin/reports/email?type=${type}&format=xlsx`, { method: 'POST' });
      pushToast({
        title: 'Report emailed',
        description: 'The Excel report was sent to storyart777@gmail.com.',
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
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-[4px] border border-border bg-white p-4 shadow-card sm:p-5">
        <div className="flex flex-wrap gap-2">
          {REPORT_TYPES.map((r) => (
            <button
              key={r.key}
              type="button"
              onClick={() => setType(r.key)}
              className={`rounded-[3px] border px-3 py-1.5 text-xs font-medium ${
                type === r.key
                  ? 'border-brown bg-brown text-white'
                  : 'border-border bg-ivory text-brown-muted'
              }`}
            >
              {r.label}
            </button>
          ))}
        </div>

        <div className="flex w-full flex-wrap gap-2 sm:w-auto">
          <Button
            size="sm"
            variant="secondary"
            className="flex-1 sm:flex-initial"
            disabled={downloading !== null}
            onClick={() => void handleEmailReport()}
          >
            {downloading === 'email' ? 'Sending...' : 'Email Report'}
          </Button>
          <Button
            size="sm"
            variant="outline"
            className="flex-1 sm:flex-initial"
            disabled={downloading !== null}
            onClick={() => void handleExport('csv')}
          >
            <Download className="h-3.5 w-3.5" />
            {downloading === 'csv' ? 'Exporting...' : 'Export CSV'}
          </Button>
          <Button
            size="sm"
            className="flex-1 sm:flex-initial"
            disabled={downloading !== null}
            onClick={() => void handleExport('xlsx')}
          >
            <FileSpreadsheet className="h-3.5 w-3.5" />
            {downloading === 'xlsx' ? 'Exporting...' : 'Export Excel (.xlsx)'}
          </Button>
        </div>
      </div>

      {/* Mobile Report Cards */}
      <div className="space-y-3 md:hidden">
        {dataset.rows.map((row, idx) => (
          <div key={idx} className="rounded-[4px] border border-border bg-white p-4 shadow-card space-y-1.5 text-xs">
            {dataset.columns.map((col) => (
              <div key={col} className="flex items-start justify-between gap-3 border-b border-border/40 pb-1 last:border-0 last:pb-0">
                <span className="text-brown-muted">{col}</span>
                <span className="text-right font-medium text-brown break-all">{String(row[col] ?? '')}</span>
              </div>
            ))}
          </div>
        ))}
        {dataset.rows.length === 0 && (
          <div className="rounded-[4px] border border-border bg-white p-6 text-center text-xs text-brown-muted">
            No records match this report filter.
          </div>
        )}
      </div>

      <div className="hidden overflow-x-auto rounded-[4px] border border-border bg-white shadow-card md:block">
        <table className="w-full text-left text-xs">
          <thead className="border-b border-border bg-ivory/70 text-brown-muted">
            <tr>
              {dataset.columns.map((col) => (
                <th key={col} className="px-4 py-3 whitespace-nowrap">
                  {col}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-border/70">
            {dataset.rows.map((row, idx) => (
              <tr key={idx}>
                {dataset.columns.map((col) => (
                  <td key={col} className="px-4 py-2.5 whitespace-nowrap">
                    {String(row[col] ?? '')}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
