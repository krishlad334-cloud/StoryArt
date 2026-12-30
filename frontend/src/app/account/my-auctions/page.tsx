'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { Award, Gavel } from 'lucide-react';
import { SafeImage } from '@/components/ui/SafeImage';
import { Badge, Button, Skeleton } from '@/components/ui/primitives';
import { apiFetch } from '@/lib/api';
import { formatDateTime, formatINR, formatStatusLabel, resolveImageUrl } from '@/lib/utils';
import { Auction } from '@/types';

export default function AccountMyAuctionsPage() {
  const [bids, setBids] = useState<
    Array<{
      _id: string;
      amount: number;
      status: string;
      serverTimestamp: string;
      auction?: Auction;
    }>
  >([]);
  const [won, setWon] = useState<Auction[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      apiFetch<typeof bids>('/auctions/my-bids'),
      apiFetch<Auction[]>('/auctions/won'),
    ])
      .then(([b, w]) => {
        setBids(b.data);
        setWon(w.data);
      })
      .catch(() => undefined)
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <Skeleton className="h-64 w-full" />;

  return (
    <div className="w-full min-w-0 space-y-8">
      <div className="border-b border-border pb-4">
        <h1 className="font-serif text-3xl font-medium text-brown">My Auctions &amp; Bids</h1>
        <p className="mt-1 text-sm text-brown-muted">
          Track live bidding activity and complete payment for won auction works.
        </p>
      </div>

      {won.length > 0 && (
        <div className="space-y-4">
          <h2 className="flex items-center gap-2 font-serif text-2xl font-medium text-brown">
            <Award className="h-5 w-5 text-terracotta" /> Won Auctions ({won.length})
          </h2>
          {won.map((a) => (
            <div
              key={a._id}
              className="flex flex-wrap items-center justify-between gap-4 rounded-[4px] border border-terracotta bg-white p-5 shadow-card"
            >
              <div className="flex items-center gap-4">
                <SafeImage
                  src={resolveImageUrl(a.mainImage, a.slug || a.title)}
                  fallbackSeed={a.slug || a.title}
                  alt={a.title}
                  className="h-16 w-16 rounded-[3px] bg-[#FBF9F4] object-cover"
                />
                <div>
                  <h3 className="font-serif text-xl font-medium text-brown">{a.title}</h3>
                  <p className="text-xs text-brown-muted">
                    Winning Bid: <strong>{formatINR(a.winningBidAmount || 0)}</strong> · Payment:{' '}
                    <Badge variant={a.paymentStatus === 'paid' ? 'sage' : 'terracotta'}>
                      {a.paymentStatus}
                    </Badge>
                  </p>
                </div>
              </div>
              <Link href={`/auction/${a._id}`}>
                <Button size="sm">
                  {a.paymentStatus === 'paid' ? 'View Lot' : 'Complete Settlement'}
                </Button>
              </Link>
            </div>
          ))}
        </div>
      )}

      <div className="rounded-[4px] border border-border bg-white p-6 shadow-card">
        <h2 className="flex items-center gap-2 font-serif text-2xl font-medium text-brown">
          <Gavel className="h-5 w-5 text-terracotta" /> My Bid History ({bids.length})
        </h2>

        {bids.length === 0 ? (
          <p className="mt-4 text-sm text-brown-muted">
            You have not placed any bids yet.{' '}
            <Link href="/auction" className="font-semibold text-brown underline">
              Explore Canvas Live Auctions
            </Link>
          </p>
        ) : (
          <div className="mt-4 divide-y divide-border">
            {bids.map((b) => (
              <div key={b._id} className="flex flex-wrap items-center justify-between gap-3 py-3.5 text-sm">
                <div>
                  <Link
                    href={`/auction/${b.auction?._id || ''}`}
                    className="font-medium text-brown hover:text-terracotta"
                  >
                    {b.auction?.title || 'Auction Lot'}
                  </Link>
                  <div className="text-xs text-brown-muted">
                    {formatDateTime(b.serverTimestamp)}
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <span className="font-semibold tabular-nums text-brown">
                    {formatINR(b.amount)}
                  </span>
                  <Badge variant={b.status === 'accepted' || b.status === 'won' ? 'sage' : 'champagne'}>
                    {formatStatusLabel(b.status)}
                  </Badge>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
