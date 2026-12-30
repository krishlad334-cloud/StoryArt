'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { FileDown, Lock } from 'lucide-react';
import { Badge, Button, Skeleton } from '@/components/ui/primitives';
import { apiFetch } from '@/lib/api';
import { formatBytes, formatDate } from '@/lib/utils';
import { DownloadGrantRecord } from '@/types';

export default function AccountDownloadsPage() {
  const [grants, setGrants] = useState<DownloadGrantRecord[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    apiFetch<DownloadGrantRecord[]>('/downloads')
      .then((res) => setGrants(res.data))
      .catch(() => setGrants([]))
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="w-full min-w-0 space-y-6">
      <div className="border-b border-border pb-4">
        <h1 className="font-serif text-3xl font-medium text-brown">Digital Art Downloads</h1>
        <p className="mt-1 text-sm text-brown-muted">
          Authorized high-resolution print files unlocked strictly after verified payment.
        </p>
      </div>

      {loading ? (
        <Skeleton className="h-48 w-full" />
      ) : grants.length === 0 ? (
        <div className="rounded-[4px] border border-border bg-white p-10 text-center">
          <Lock className="mx-auto h-8 w-8 text-terracotta" />
          <p className="mt-3 font-serif text-2xl text-brown">No digital downloads yet</p>
          <p className="mt-1 text-sm text-brown-muted">
            When downloadable certificates or high-resolution art editions are included with an
            order, your verified files unlock automatically here.
          </p>
          <Link href="/shop" className="mt-4 inline-block">
            <Button size="sm">Shop Canvas Art</Button>
          </Link>
        </div>
      ) : (
        <div className="space-y-4">
          {grants.map((g) => (
            <div
              key={g._id}
              className="flex min-w-0 flex-col justify-between gap-4 rounded-[4px] border border-border bg-white p-4 shadow-card sm:flex-row sm:items-center sm:p-5"
            >
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="font-serif text-xl font-medium text-brown">
                    {g.digitalAsset?.title || g.product?.title}
                  </h2>
                  <Badge variant={g.isRevoked || g.isExpired ? 'danger' : 'sage'}>
                    {g.isRevoked
                      ? 'Revoked'
                      : g.isExpired
                      ? 'Expired'
                      : `${g.remainingDownloads} of ${g.maxDownloads} downloads left`}
                  </Badge>
                </div>
                <p className="mt-1 text-xs text-brown-muted">
                  Order {g.order?.orderNumber} · {g.digitalAsset?.fileFormat} ·{' '}
                  {g.digitalAsset ? formatBytes(g.digitalAsset.fileSizeBytes) : ''} · Expires{' '}
                  {formatDate(g.expiresAt)}
                </p>
                {g.digitalAsset?.licenseText && (
                  <p className="mt-2 max-w-2xl text-[11px] text-brown-muted">
                    {g.digitalAsset.licenseText}
                  </p>
                )}
              </div>

              {g.secureDownloadUrl ? (
                <a href={g.secureDownloadUrl} className="shrink-0">
                  <Button size="sm">
                    <FileDown className="h-4 w-4" /> Download Master File
                  </Button>
                </a>
              ) : (
                <Button size="sm" disabled>
                  Unavailable
                </Button>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
