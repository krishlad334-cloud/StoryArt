'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { Clock, Gavel, ArrowRight } from 'lucide-react';
import { SafeImage } from '@/components/ui/SafeImage';
import { Badge, Button, Skeleton } from '@/components/ui/primitives';
import { apiFetch } from '@/lib/api';
import {
  formatINR,
  formatStatusLabel,
  getAuctionArtworkImage,
  resolveImageUrl,
} from '@/lib/utils';
import { Auction } from '@/types';

function RemainingTimer({ targetDate }: { targetDate: string }) {
  const [text, setText] = useState('');

  useEffect(() => {
    const update = () => {
      const diff = new Date(targetDate).getTime() - Date.now();
      if (diff <= 0) {
        setText('Closing...');
        return;
      }
      const d = Math.floor(diff / 86400000);
      const h = Math.floor((diff / 3600000) % 24);
      const m = Math.floor((diff / 60000) % 60);
      const s = Math.floor((diff / 1000) % 60);
      setText(`${d}d ${String(h).padStart(2, '0')}h ${String(m).padStart(2, '0')}m ${String(s).padStart(2, '0')}s`);
    };
    update();
    const id = setInterval(update, 1000);
    return () => clearInterval(id);
  }, [targetDate]);

  return <span className="font-mono text-xs font-semibold tabular-nums">{text}</span>;
}

export default function AuctionListingPage() {
  const [auctions, setAuctions] = useState<Auction[]>([]);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<'all' | 'live' | 'scheduled' | 'completed'>('all');

  useEffect(() => {
    setLoading(true);
    const query = tab === 'all' ? '' : `?status=${tab}`;
    apiFetch<Auction[]>(`/auctions${query}`)
      .then((res) => setAuctions(res.data))
      .catch(() => setAuctions([]))
      .finally(() => setLoading(false));
  }, [tab]);

  return (
    <div className="gallery-container py-10 sm:py-16">
      <div className="border-b border-border pb-8">
        <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.26em] text-terracotta">
          <Gavel className="h-4 w-4" /> Exclusive Canvas Bidding Events
        </div>
        <h1 className="mt-2 font-serif text-4xl font-medium text-brown sm:text-5xl">
          Canvas Live Auction
        </h1>
        <p className="mt-3 max-w-2xl text-sm text-brown-muted sm:text-base">
          Admin-curated canvas artworks with transparent bidding and schedules set for each lot.
          Anti-sniping protection extends live auctions by 2 minutes whenever a valid bid arrives in the final moments.
        </p>

        <div className="mt-6 flex flex-wrap gap-2">
          {[
            { key: 'all', label: 'All Lots' },
            { key: 'live', label: 'Live Now' },
            { key: 'scheduled', label: 'Upcoming' },
            { key: 'completed', label: 'Past & Settled' },
          ].map((t) => (
            <button
              key={t.key}
              type="button"
              onClick={() => setTab(t.key as typeof tab)}
              className={`rounded-[3px] border px-4 py-2 text-xs font-semibold uppercase tracking-wider transition-colors ${
                tab === t.key
                  ? 'border-brown bg-brown text-white'
                  : 'border-border bg-white text-brown-muted hover:border-brown/40'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {loading ? (
        <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 3 }).map((_, i) => (
            <Skeleton key={i} className="h-[520px] w-full" />
          ))}
        </div>
      ) : auctions.length === 0 ? (
        <div className="mt-10 rounded-[4px] border border-border bg-white p-14 text-center">
          <p className="font-serif text-2xl text-brown">No auctions in this category right now</p>
          <p className="mt-2 text-sm text-brown-muted">
            Check back soon or switch tabs to browse active and upcoming collector lots.
          </p>
        </div>
      ) : (
        <div className="mt-10 grid gap-7 sm:grid-cols-2 lg:grid-cols-3">
          {auctions.map((auction) => (
            <article
              key={auction._id}
              className="group flex h-full flex-col overflow-hidden rounded-[4px] border border-border bg-white shadow-card transition-all duration-300 hover:-translate-y-0.5 hover:shadow-elevated"
            >
              <Link
                href={`/auction/${auction._id}`}
                className="relative aspect-[4/5] overflow-hidden bg-ivory"
              >
                <SafeImage
                  src={resolveImageUrl(getAuctionArtworkImage(auction), auction.slug || auction.title)}
                  fallbackSeed={auction.slug || auction.title}
                  alt={`${auction.title} — Story Art Studio live auction canvas`}
                  width={800}
                  height={1000}
                  loading="lazy"
                  decoding="async"
                  className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-[1.04]"
                />
                <div className="absolute left-3.5 top-3.5 flex items-center gap-2">
                  <Badge
                    variant={
                      auction.status === 'live'
                        ? 'terracotta'
                        : auction.status === 'scheduled'
                        ? 'sage'
                        : 'champagne'
                    }
                    className="shadow-xs"
                  >
                    {auction.status === 'live' && (
                      <span className="mr-1.5 inline-block h-1.5 w-1.5 rounded-full bg-white animate-pulse" />
                    )}
                    {formatStatusLabel(auction.status)}
                  </Badge>
                </div>
              </Link>

              <div className="flex flex-1 flex-col p-6">
                <p
                  className="truncate text-[11px] font-medium uppercase tracking-[0.14em] text-brown-muted"
                  title={`${auction.artworkDetails.artist} · ${auction.artworkDetails.dimensions}`}
                >
                  {auction.artworkDetails.artist} · {auction.artworkDetails.dimensions}
                </p>

                <h2 className="mt-2 line-clamp-2 min-h-[3.25rem] font-serif text-[22px] font-medium leading-[1.2] text-brown">
                  <Link href={`/auction/${auction._id}`} className="hover:text-[#183D34] transition-colors">
                    {auction.title}
                  </Link>
                </h2>

                <div className="mt-auto pt-5">
                  <div className="grid grid-cols-2 gap-3 rounded-[3px] border border-border bg-ivory/80 p-3.5">
                    <div className="min-w-0">
                      <div className="text-[10px] font-semibold uppercase tracking-[0.14em] text-brown-muted">
                        {auction.totalBidsCount > 0 ? 'Current Bid' : 'Starting Bid'}
                      </div>
                      <div className="mt-1 font-serif text-xl font-semibold tabular-nums text-brown">
                        {formatINR(
                          auction.currentHighestBid > 0
                            ? auction.currentHighestBid
                            : auction.startingBid
                        )}
                      </div>
                    </div>
                    <div className="min-w-0 border-l border-border/70 pl-3">
                      <div className="flex items-center gap-1 text-[10px] font-semibold uppercase tracking-[0.14em] text-brown-muted">
                        <Clock className="h-3 w-3 shrink-0 text-terracotta" />
                        {auction.status === 'live'
                          ? 'Ends In'
                          : auction.status === 'scheduled'
                          ? 'Starts In'
                          : 'Status'}
                      </div>
                      <div className="mt-1.5 text-brown">
                        {auction.status === 'live' ? (
                          <RemainingTimer targetDate={auction.endTime} />
                        ) : auction.status === 'scheduled' ? (
                          <RemainingTimer targetDate={auction.startTime} />
                        ) : (
                          <span className="text-xs font-medium">
                            {formatStatusLabel(auction.status)}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="mt-4 flex items-center justify-between text-xs text-brown-muted">
                    <span>{auction.totalBidsCount} bid(s) placed</span>
                    <span className="tabular-nums">Min increment {formatINR(auction.minimumIncrement)}</span>
                  </div>

                  <Link href={`/auction/${auction._id}`} className="mt-4 block">
                    <Button className="w-full">
                      {auction.status === 'live' ? 'View Auction & Bid' : 'View Auction Lot'}{' '}
                      <ArrowRight className="h-4 w-4" />
                    </Button>
                  </Link>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
