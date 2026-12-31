'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { RefreshCw, Search, Shield } from 'lucide-react';
import { GallerySelect } from '@/components/ui/GallerySelect';
import { Badge, Button, Input, Skeleton } from '@/components/ui/primitives';
import { apiFetch } from '@/lib/api';
import { formatDateTime, formatNumber, formatStatusLabel } from '@/lib/utils';
import { useStoryArtStore } from '@/store/useStore';

interface AuditLogEntry {
  _id: string;
  action: string;
  resourceType: string;
  resourceId?: string;
  actorRole: string;
  note?: string;
  ipAddress?: string;
  createdAt: string;
  actor?: {
    _id?: string;
    name?: string;
    email?: string;
    role?: string;
  } | null;
}

const PAGE_LIMIT = 25;

export default function AdminAuditLogsPage() {
  const user = useStoryArtStore((s) => s.user);
  const pushToast = useStoryArtStore((s) => s.pushToast);

  const [logs, setLogs] = useState<AuditLogEntry[]>([]);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalCount, setTotalCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [search, setSearch] = useState('');
  const [resourceFilter, setResourceFilter] = useState('all');

  const canReadAuditLogs =
    user?.role === 'super_admin' || Boolean(user?.permissions?.includes('audit_logs:read'));

  const loadLogs = useCallback(
    (targetPage: number, silent = false) => {
      if (!canReadAuditLogs) {
        setLoading(false);
        return;
      }
      if (silent) {
        setRefreshing(true);
      } else {
        setLoading(true);
      }
      apiFetch<AuditLogEntry[]>(`/admin/audit-logs?page=${targetPage}&limit=${PAGE_LIMIT}`)
        .then((res) => {
          setLogs(Array.isArray(res.data) ? res.data : []);
          setTotalCount(Number(res.meta?.total ?? res.data?.length ?? 0));
          setTotalPages(Math.max(1, Number(res.meta?.totalPages ?? 1)));
        })
        .catch((err) => {
          pushToast({
            title: 'Could not load audit logs',
            description: err instanceof Error ? err.message : undefined,
            variant: 'error',
          });
        })
        .finally(() => {
          setLoading(false);
          setRefreshing(false);
        });
    },
    [canReadAuditLogs, pushToast]
  );

  useEffect(() => {
    loadLogs(page);
  }, [page, loadLogs]);

  const resourceOptions = useMemo(() => {
    const unique = Array.from(new Set(logs.map((l) => l.resourceType).filter(Boolean))).sort();
    return [
      { value: 'all', label: 'All Resources' },
      ...unique.map((type) => ({ value: type, label: type })),
    ];
  }, [logs]);

  const filteredLogs = useMemo(() => {
    const q = search.trim().toLowerCase();
    return logs.filter((log) => {
      if (resourceFilter !== 'all' && log.resourceType !== resourceFilter) return false;
      if (!q) return true;
      return (
        log.action.toLowerCase().includes(q) ||
        log.resourceType.toLowerCase().includes(q) ||
        (log.resourceId || '').toLowerCase().includes(q) ||
        (log.actor?.email || '').toLowerCase().includes(q) ||
        (log.actor?.name || '').toLowerCase().includes(q) ||
        (log.actorRole || '').toLowerCase().includes(q) ||
        (log.note || '').toLowerCase().includes(q)
      );
    });
  }, [logs, search, resourceFilter]);

  if (!canReadAuditLogs) {
    return (
      <div className="rounded-[4px] border border-border bg-white p-8 text-center shadow-card">
        <Shield className="mx-auto h-7 w-7 text-terracotta" />
        <h2 className="mt-3 font-serif text-2xl font-medium text-brown">
          Audit Log Access Restricted
        </h2>
        <p className="mt-1 text-sm text-brown-muted">
          Only administrators with Audit Log permissions can review security and change history.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-[4px] border border-border bg-white p-4 shadow-card sm:p-6">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <Shield className="h-5 w-5 shrink-0 text-terracotta" />
            <h2 className="font-serif text-2xl font-medium text-brown">
              Immutable Admin Audit Logs
            </h2>
          </div>
          <p className="mt-1 text-xs text-brown-muted sm:text-sm">
            Chronological security ledger tracking admin updates across catalog, gallery, orders,
            roles, and store configuration.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <Badge variant="champagne">{formatNumber(totalCount)} Total Entries</Badge>
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={refreshing || loading}
            onClick={() => loadLogs(page, true)}
          >
            <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? 'animate-spin' : ''}`} />
            <span>{refreshing ? 'Refreshing...' : 'Refresh'}</span>
          </Button>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-col gap-3 rounded-[4px] border border-border bg-white p-4 shadow-card sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-brown-soft" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filter by action, admin email, resource, ID, or note..."
            className="pl-9"
            aria-label="Filter audit logs"
          />
        </div>
        <div className="w-full sm:w-52">
          <GallerySelect
            value={resourceFilter}
            onChange={setResourceFilter}
            ariaLabel="Filter by resource type"
            options={resourceOptions}
          />
        </div>
      </div>

      {loading ? (
        <div className="space-y-3">
          {Array.from({ length: 6 }).map((_, i) => (
            <Skeleton key={i} className="h-16 w-full" />
          ))}
        </div>
      ) : filteredLogs.length === 0 ? (
        <div className="rounded-[4px] border border-border bg-white p-8 text-center text-sm text-brown-muted shadow-card">
          No audit log entries match the selected filter.
        </div>
      ) : (
        <>
          {/* Mobile Card Layout */}
          <div className="space-y-3 md:hidden">
            {filteredLogs.map((log) => (
              <div
                key={log._id}
                className="space-y-2 rounded-[4px] border border-border bg-white p-4 text-xs shadow-card"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="inline-flex max-w-full break-all rounded-[3px] border border-border bg-ivory px-2 py-0.5 text-[11px] font-semibold tracking-wide text-brown">
                    {log.action}
                  </span>
                  <span className="text-[11px] text-brown-soft">
                    {formatDateTime(log.createdAt)}
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-1.5 text-brown">
                  <span className="font-semibold">{log.resourceType}</span>
                  {log.resourceId && (
                    <span className="break-all font-mono text-[11px] text-brown-muted">
                      #{log.resourceId}
                    </span>
                  )}
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border/60 pt-2">
                  <span className="break-all text-brown-muted">
                    {log.actor?.name ? `${log.actor.name} · ` : ''}
                    {log.actor?.email || formatStatusLabel(log.actorRole)}
                  </span>
                  <Badge variant="champagne" className="text-[10px]">
                    {formatStatusLabel(log.actorRole)}
                  </Badge>
                </div>
                {log.note && (
                  <p className="rounded-[3px] bg-ivory/70 px-2.5 py-1.5 text-[11px] text-brown-muted">
                    {log.note}
                  </p>
                )}
              </div>
            ))}
          </div>

          {/* Desktop Table Layout */}
          <div className="hidden overflow-x-auto rounded-[4px] border border-border bg-white shadow-card md:block">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-border bg-ivory/70 text-[11px] uppercase tracking-wider text-brown-muted">
                <tr>
                  <th className="whitespace-nowrap px-4 py-3">Timestamp</th>
                  <th className="whitespace-nowrap px-4 py-3">Action</th>
                  <th className="whitespace-nowrap px-4 py-3">Resource</th>
                  <th className="whitespace-nowrap px-4 py-3">Administrator</th>
                  <th className="px-4 py-3">Details</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/70">
                {filteredLogs.map((log) => (
                  <tr key={log._id} className="align-top hover:bg-ivory/40">
                    <td className="whitespace-nowrap px-4 py-3 text-brown-soft">
                      {formatDateTime(log.createdAt)}
                    </td>
                    <td className="px-4 py-3">
                      <Badge variant="outline" className="font-mono text-[10px]">
                        {log.action}
                      </Badge>
                    </td>
                    <td className="px-4 py-3">
                      <div className="font-medium text-brown">{log.resourceType}</div>
                      {log.resourceId && (
                        <div className="mt-0.5 font-mono text-[11px] text-brown-muted">
                          #{log.resourceId}
                        </div>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <div className="font-medium text-brown">
                        {log.actor?.name || log.actor?.email || formatStatusLabel(log.actorRole)}
                      </div>
                      <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[11px] text-brown-muted">
                        {log.actor?.email && <span>{log.actor.email}</span>}
                        <Badge variant="champagne" className="text-[9px]">
                          {formatStatusLabel(log.actorRole)}
                        </Badge>
                      </div>
                    </td>
                    <td className="max-w-xs px-4 py-3 text-brown-muted">
                      <div>{log.note || 'Recorded via Admin Studio'}</div>
                      {log.ipAddress && (
                        <div className="mt-0.5 font-mono text-[10px] text-brown-soft">
                          IP: {log.ipAddress}
                        </div>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-[4px] border border-border bg-white px-4 py-3 text-xs shadow-card">
          <span className="text-brown-muted">
            Page <strong>{page}</strong> of <strong>{totalPages}</strong> ·{' '}
            {formatNumber(totalCount)} total events
          </span>
          <div className="flex items-center gap-2">
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={page <= 1 || loading}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
            >
              Previous
            </Button>
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={page >= totalPages || loading}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
            >
              Next
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
