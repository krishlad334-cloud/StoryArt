'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { PackageSearch, CheckCircle2, Lock, Truck } from 'lucide-react';
import { Badge, Button, Input } from '@/components/ui/primitives';
import { apiFetch } from '@/lib/api';
import { formatDate, formatINR, formatStatusLabel } from '@/lib/utils';
import { useStoryArtStore } from '@/store/useStore';

interface LookupResponse {
  _id: string;
  orderNumber: string;
  createdAt: string;
  fulfillmentStatus: string;
  paymentStatus: string;
  pricing: { grandTotal: number };
  statusHistory: Array<{ status: string; note: string; timestamp: string }>;
  shipment?: {
    courierName: string;
    awbNumber?: string;
    trackingHistory: Array<{
      status: string;
      location: string;
      description: string;
      timestamp: string;
    }>;
  } | null;
}

const TRACK_STAGES = [
  'order_placed',
  'payment_confirmed',
  'processing',
  'packed',
  'shipped',
  'out_for_delivery',
  'delivered',
];

export default function TrackOrderLookupPage() {
  const router = useRouter();
  const user = useStoryArtStore((s) => s.user);
  const pushToast = useStoryArtStore((s) => s.pushToast);

  const [orderNumber, setOrderNumber] = useState('');
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState<LookupResponse | null>(null);

  const handleLookup = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      pushToast({
        title: 'Sign in required',
        description: 'Sign in with your collector account to verify and track your order.',
        variant: 'default',
      });
      router.push('/login?redirect=%2Ftrack-order');
      return;
    }
    setLoading(true);
    setError('');
    try {
      const res = await apiFetch<LookupResponse>('/orders/track-lookup', {
        method: 'POST',
        body: JSON.stringify({ orderNumber, email }),
      });
      setResult(res.data);
    } catch (err) {
      setResult(null);
      setError(err instanceof Error ? err.message : 'Unable to locate order');
    } finally {
      setLoading(false);
    }
  };

  const activeIndex = result ? TRACK_STAGES.indexOf(result.fulfillmentStatus) : -1;

  return (
    <div className="gallery-container py-12 sm:py-16">
      <div className="mx-auto max-w-2xl">
        <div className="text-center">
          <PackageSearch className="mx-auto h-10 w-10 text-terracotta" />
          <h1 className="mt-3 font-serif text-4xl font-medium text-brown">Track Your Order</h1>
          <p className="mt-2 text-sm text-brown-muted">
            Enter your STORY ART order number and email address to check live shipment status.
          </p>
        </div>

        {!user && (
          <div className="mt-6 flex flex-wrap items-center justify-between gap-3 rounded-[4px] border border-border bg-champagne/40 px-4 py-3 text-xs text-brown">
            <div className="flex items-center gap-2">
              <Lock className="h-4 w-4 shrink-0 text-terracotta" />
              <span>
                Order tracking is protected for your privacy. Sign in with your collector account before searching.
              </span>
            </div>
            <Link href="/login?redirect=%2Ftrack-order">
              <Button size="sm" variant="outline">
                Sign In to Track
              </Button>
            </Link>
          </div>
        )}

        <form
          onSubmit={handleLookup}
          className="mt-8 space-y-4 rounded-[4px] border border-border bg-white p-6 shadow-card"
        >
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium text-brown">Order Number</label>
              <Input
                required
                value={orderNumber}
                onChange={(e) => setOrderNumber(e.target.value)}
                placeholder="e.g. SA-20261201-CURATED1"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-brown">Email Address</label>
              <Input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="collector@storyart.gallery"
              />
            </div>
          </div>
          {error && <p className="text-xs text-[#9E4747]">{error}</p>}
          <Button type="submit" disabled={loading} className="w-full">
            {loading ? 'Searching...' : 'Track Shipment'}
          </Button>
        </form>

        {result && (
          <div className="mt-8 rounded-[4px] border border-border bg-white p-6 shadow-card">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-4">
              <div>
                <h2 className="font-serif text-2xl text-brown">{result.orderNumber}</h2>
                <p className="text-xs text-brown-muted">
                  Ordered {formatDate(result.createdAt)} ·{' '}
                  {formatINR(result.pricing.grandTotal)}
                </p>
              </div>
              <Badge variant="terracotta">{formatStatusLabel(result.fulfillmentStatus)}</Badge>
            </div>

            {activeIndex >= 0 && (
              <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-7">
                {TRACK_STAGES.map((stage, idx) => {
                  const done = idx <= activeIndex;
                  return (
                    <div key={stage} className="text-center">
                      <div
                        className={`mx-auto flex h-8 w-8 items-center justify-center rounded-full border ${
                          done
                            ? 'border-sage bg-sage text-white'
                            : 'border-border bg-ivory text-brown-soft'
                        }`}
                      >
                        <CheckCircle2 className="h-4 w-4" />
                      </div>
                      <p className="mt-1.5 text-[10px] font-medium leading-tight text-brown">
                        {formatStatusLabel(stage)}
                      </p>
                    </div>
                  );
                })}
              </div>
            )}

            {result.shipment && (
              <div className="mt-6 rounded-[3px] border border-border bg-ivory/70 p-4 text-xs">
                <div className="flex items-center gap-2 font-semibold text-brown">
                  <Truck className="h-4 w-4 text-terracotta" />
                  {result.shipment.courierName}
                  {result.shipment.awbNumber && ` · AWB: ${result.shipment.awbNumber}`}
                </div>
                <div className="mt-3 space-y-2">
                  {result.shipment.trackingHistory.map((ev, i) => (
                    <div key={i} className="flex justify-between text-brown-muted">
                      <span>
                        <strong className="text-brown">{ev.location}</strong> — {ev.description}
                      </span>
                      <span>{formatDate(ev.timestamp)}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
