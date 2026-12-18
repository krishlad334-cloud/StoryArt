'use client';

import React, { useEffect, useState } from 'react';
import { Badge, Button } from '@/components/ui/primitives';
import { apiFetch } from '@/lib/api';

interface ReviewRow {
  _id: string;
  rating: number;
  title: string;
  comment: string;
  isVerifiedPurchase: boolean;
  moderationStatus: 'approved' | 'hidden' | 'pending';
  reportedCount: number;
  product?: { title: string };
  user?: { name: string; email: string };
}

export default function AdminReviewsPage() {
  const [reviews, setReviews] = useState<ReviewRow[]>([]);
  const [error, setError] = useState('');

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
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not moderate review');
    }
  };

  return (
    <div className="space-y-4">
      {error && (
        <div className="rounded-[4px] border border-[#C66B6B]/40 bg-[#F8E4E4] p-4 text-xs text-[#8E3535]">
          {error}
        </div>
      )}
      {reviews.length === 0 && !error && (
        <div className="rounded-[4px] border border-border bg-white p-8 text-center text-xs text-brown-muted shadow-card">
          No customer reviews submitted yet.
        </div>
      )}
      {reviews.map((r) => (
        <div
          key={r._id}
          className="flex flex-wrap items-start justify-between gap-4 rounded-[4px] border border-border bg-white p-5 shadow-card"
        >
          <div className="max-w-2xl space-y-1">
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="font-semibold text-brown">{r.product?.title}</span>
              <span className="text-terracotta">{'★'.repeat(r.rating)}</span>
              {r.isVerifiedPurchase && <Badge variant="sage">Verified Purchase</Badge>}
              <Badge variant={r.moderationStatus === 'approved' ? 'champagne' : 'danger'}>
                {r.moderationStatus}
              </Badge>
            </div>
            <h3 className="font-serif text-lg font-medium text-brown">{r.title}</h3>
            <p className="text-xs text-brown-muted">{r.comment}</p>
            <p className="text-[11px] text-brown-soft">
              By {r.user?.name} ({r.user?.email}) · Reports: {r.reportedCount}
            </p>
          </div>
          <div className="flex gap-2">
            <Button size="sm" variant="outline" onClick={() => void moderate(r._id, 'approved')}>
              Approve
            </Button>
            <Button size="sm" variant="danger" onClick={() => void moderate(r._id, 'hidden')}>
              Hide
            </Button>
          </div>
        </div>
      ))}
    </div>
  );
}
