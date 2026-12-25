'use client';

import React, { useMemo, useEffect, useState } from 'react';
import { Search } from 'lucide-react';
import { SafeImage } from '@/components/ui/SafeImage';
import { Badge, Button, Input } from '@/components/ui/primitives';
import { apiFetch } from '@/lib/api';
import { resolveImageUrl } from '@/lib/utils';
import { useStoryArtStore } from '@/store/useStore';

interface ReviewRow {
  _id: string;
  rating: number;
  title: string;
  comment: string;
  images?: string[];
  isVerifiedPurchase: boolean;
  moderationStatus: 'approved' | 'hidden' | 'pending';
  reportedCount: number;
  product?: { title: string };
  user?: { name: string; email: string };
}

export default function AdminReviewsPage() {
  const [reviews, setReviews] = useState<ReviewRow[]>([]);
  const [statusFilter, setStatusFilter] = useState<'all' | 'pending' | 'approved' | 'hidden'>('all');
  const [search, setSearch] = useState('');
  const [error, setError] = useState('');
  const pushToast = useStoryArtStore((s) => s.pushToast);

  const load = () => {
    setError('');
    apiFetch<ReviewRow[]>('/admin/reviews')
      .then((res) => setReviews(res.data))
      .catch((err) => setError(err instanceof Error ? err.message : 'Could not load reviews'));
  };

  useEffect(() => {
    load();
  }, []);

  const moderate = async (id: string, moderationStatus: 'approved' | 'hidden') => {
    try {
      await apiFetch(`/admin/reviews/${id}`, {
        method: 'PATCH',
        body: JSON.stringify({ moderationStatus }),
      });
      load();
      pushToast({
        title: moderationStatus === 'approved' ? 'Review published to product page' : 'Review hidden',
        variant: 'success',
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Could not moderate review';
      setError(msg);
      pushToast({ title: 'Moderation failed', description: msg, variant: 'error' });
    }
  };

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return reviews.filter((r) => {
      if (statusFilter !== 'all' && r.moderationStatus !== statusFilter) return false;
      if (!q) return true;
      return (
        r.title.toLowerCase().includes(q) ||
        r.comment.toLowerCase().includes(q) ||
        (r.product?.title || '').toLowerCase().includes(q) ||
        (r.user?.email || '').toLowerCase().includes(q)
      );
    });
  }, [reviews, statusFilter, search]);

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 rounded-[4px] border border-border bg-white p-4 shadow-card sm:flex-row sm:items-center sm:justify-between">
        <div className="relative w-full sm:max-w-xs">
          <Search className="absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-brown-muted" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search reviews or artwork..."
            className="pl-8 text-xs"
          />
        </div>
        <div className="flex flex-wrap gap-1.5">
          {(['all', 'pending', 'approved', 'hidden'] as const).map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => setStatusFilter(tab)}
              className={`rounded-[3px] border px-3 py-1.5 text-xs font-medium capitalize transition-colors ${
                statusFilter === tab
                  ? 'border-brown bg-brown text-white'
                  : 'border-border bg-ivory text-brown-muted'
              }`}
            >
              {tab}
            </button>
          ))}
        </div>
      </div>

      {error && (
        <div className="rounded-[4px] border border-[#C66B6B]/40 bg-[#F8E4E4] p-4 text-xs text-[#8E3535]">
          {error}
        </div>
      )}
      {filtered.length === 0 && !error && (
        <div className="rounded-[4px] border border-border bg-white p-8 text-center text-xs text-brown-muted shadow-card">
          No customer reviews match the selected filter.
        </div>
      )}
      {filtered.map((r) => (
        <div
          key={r._id}
          className="flex flex-col gap-4 rounded-[4px] border border-border bg-white p-4 shadow-card sm:flex-row sm:flex-wrap sm:items-start sm:justify-between sm:p-5"
        >
          <div className="max-w-2xl space-y-1">
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="font-semibold text-brown">{r.product?.title || 'Artwork'}</span>
              <span className="text-terracotta">{'★'.repeat(r.rating)}</span>
              {r.isVerifiedPurchase && <Badge variant="sage">Verified Purchase</Badge>}
              <Badge variant={r.moderationStatus === 'approved' ? 'champagne' : 'danger'}>
                {r.moderationStatus}
              </Badge>
            </div>
            <h3 className="font-serif text-lg font-medium text-brown">{r.title}</h3>
            <p className="text-xs text-brown-muted">{r.comment}</p>
            {r.images && r.images.length > 0 && (
              <div className="flex flex-wrap gap-2 pt-1.5">
                {r.images.map((imgUrl, idx) => (
                  <a
                    key={`${r._id}-img-${idx}`}
                    href={resolveImageUrl(imgUrl)}
                    target="_blank"
                    rel="noreferrer"
                    className="block h-14 w-14 overflow-hidden rounded-[3px] border border-border bg-ivory"
                  >
                    <SafeImage
                      src={resolveImageUrl(imgUrl)}
                      alt={`Customer review photo ${idx + 1}`}
                      className="h-full w-full object-cover"
                    />
                  </a>
                ))}
              </div>
            )}
            <p className="text-[11px] text-brown-soft">
              By {r.user?.name || 'Patron'} ({r.user?.email || '—'}) · Reports: {r.reportedCount}
            </p>
          </div>
          <div className="flex w-full gap-2 sm:w-auto">
            <Button
              size="sm"
              variant="outline"
              className="flex-1 sm:flex-initial"
              onClick={() => void moderate(r._id, 'approved')}
            >
              Approve
            </Button>
            <Button
              size="sm"
              variant="danger"
              className="flex-1 sm:flex-initial"
              onClick={() => void moderate(r._id, 'hidden')}
            >
              Hide
            </Button>
          </div>
        </div>
      ))}
    </div>
  );
}
