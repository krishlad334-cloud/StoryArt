'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { CheckCircle2, Truck } from 'lucide-react';
import { Badge, Button, Skeleton } from '@/components/ui/primitives';
import { apiFetch } from '@/lib/api';
import { formatStatusLabel } from '@/lib/utils';

const STAGES = [
  'order_placed',
  'payment_confirmed',
  'processing',
  'packed',
  'shipped',
  'out_for_delivery',
  'delivered',
];

export default function OrderTrackingDetailPage() {
  const { id } = useParams<{ id: string }>();
  const [data, setData] = useState<{
    orderNumber: string;
    orderDate: string;
    fulfillmentStatus: string;
    paymentStatus: string;
    statusHistory: Array<{ status: string; note: string; timestamp: string }>;
    shipment?: {
      courierName: string;
      awbNumber?: string;
      estimatedDelivery?: string;
      trackingHistory: Array<{
        status: string;
        location: string;
        description: string;
        timestamp: string;
      }>;
    } | null;
  } | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!id) return;
    apiFetch<typeof data>(`/orders/${id}/tracking`)
      .then((res) => setData(res.data))
      .catch(() => setData(null))
      .finally(() => setLoading(false));
  }, [id]);

  if (loading) {
    return (
      <div className="gallery-container py-12">
        <Skeleton className="h-72 w-full" />
      </div>
    );
  }

  if (!data) {
    return (
      <div className="gallery-container py-16 text-center">
        <h1 className="font-serif text-3xl text-brown">Tracking Details Unavailable</h1>
        <p className="mt-2 text-sm text-brown-muted">
          Please sign in or use our public Order Lookup page.
        </p>
        <Link href="/track-order" className="mt-5 inline-block">
          <Button>Open Order Lookup</Button>
        </Link>
      </div>
    );
  }

  const activeIdx = STAGES.indexOf(data.fulfillmentStatus);

  return (
    <div className="gallery-container py-10 sm:py-14">
      <div className="mx-auto max-w-4xl rounded-[4px] border border-border bg-white p-6 shadow-card sm:p-10">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-border pb-6">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.22em] text-terracotta">
              Live Order Timeline
            </p>
            <h1 className="mt-1 font-serif text-3xl font-medium text-brown">{data.orderNumber}</h1>
            <p className="mt-1 text-xs text-brown-muted">
              Placed on {new Date(data.orderDate).toLocaleString('en-IN')}
            </p>
          </div>
          <Badge variant="terracotta">{formatStatusLabel(data.fulfillmentStatus)}</Badge>
        </div>

        {/* Visual Timeline */}
        {activeIdx >= 0 && (
          <div className="my-8 grid grid-cols-2 gap-4 sm:grid-cols-7">
            {STAGES.map((s, idx) => {
              const reached = idx <= activeIdx;
              return (
                <div key={s} className="flex flex-col items-center text-center">
                  <div
                    className={`flex h-10 w-10 items-center justify-center rounded-full border-2 ${
                      reached
                        ? 'border-sage bg-sage text-white'
                        : 'border-border bg-ivory text-brown-soft'
                    }`}
                  >
                    <CheckCircle2 className="h-5 w-5" />
                  </div>
                  <span className="mt-2 text-[11px] font-medium text-brown">
                    {formatStatusLabel(s)}
                  </span>
                </div>
              );
            })}
          </div>
        )}

        {data.shipment && (
          <div className="mb-8 rounded-[4px] border border-border bg-ivory p-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2 font-medium text-brown">
                <Truck className="h-5 w-5 text-terracotta" />
                <span>{data.shipment.courierName}</span>
                {data.shipment.awbNumber && (
                  <span className="rounded-[2px] bg-white px-2.5 py-0.5 text-xs font-mono">
                    AWB: {data.shipment.awbNumber}
                  </span>
                )}
              </div>
              {data.shipment.estimatedDelivery && (
                <span className="text-xs text-brown-muted">
                  Est. Delivery:{' '}
                  {new Date(data.shipment.estimatedDelivery).toLocaleDateString('en-IN')}
                </span>
              )}
            </div>
          </div>
        )}

        <h2 className="font-serif text-xl font-medium text-brown">Status Updates</h2>
        <div className="mt-4 space-y-3 border-l-2 border-champagne pl-5">
          {[...data.statusHistory].reverse().map((ev, i) => (
            <div key={i} className="relative">
              <span className="absolute -left-[25px] top-1.5 h-2.5 w-2.5 rounded-full bg-terracotta" />
              <div className="text-sm font-semibold text-brown">
                {formatStatusLabel(ev.status)}
              </div>
              <div className="text-xs text-brown-muted">{ev.note}</div>
              <div className="mt-0.5 text-[11px] text-brown-soft">
                {new Date(ev.timestamp).toLocaleString('en-IN')}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
