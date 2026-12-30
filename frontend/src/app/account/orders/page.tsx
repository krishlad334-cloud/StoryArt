'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { Package } from 'lucide-react';
import { Badge, Button, Skeleton } from '@/components/ui/primitives';
import { apiFetch } from '@/lib/api';
import { formatDate, formatINR, formatStatusLabel } from '@/lib/utils';
import { OrderRecord } from '@/types';

export default function AccountOrdersPage() {
  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    apiFetch<OrderRecord[]>('/orders?limit=25')
      .then((res) => setOrders(res.data))
      .catch(() => setOrders([]))
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="w-full min-w-0 space-y-6">
      <div className="border-b border-border pb-4">
        <h1 className="font-serif text-3xl font-medium text-brown">My Orders</h1>
        <p className="mt-1 text-sm text-brown-muted">
          Track shipments, view invoices, and manage cancellations or returns.
        </p>
      </div>

      {loading ? (
        <Skeleton className="h-48 w-full" />
      ) : orders.length === 0 ? (
        <div className="rounded-[4px] border border-border bg-white p-10 text-center">
          <Package className="mx-auto h-8 w-8 text-terracotta" />
          <p className="mt-3 font-serif text-2xl text-brown">No orders yet</p>
          <Link href="/shop" className="mt-4 inline-block">
            <Button size="sm">Explore Artworks</Button>
          </Link>
        </div>
      ) : (
        <div className="space-y-4">
          {orders.map((order) => (
            <div
              key={order._id}
              className="rounded-[4px] border border-border bg-white p-5 shadow-card"
            >
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border/70 pb-3">
                <div>
                  <span className="font-serif text-xl font-medium text-brown">
                    {order.orderNumber}
                  </span>
                  <span className="ml-3 text-xs text-brown-muted">
                    {formatDate(order.createdAt)}
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <Badge variant={order.paymentStatus === 'paid' ? 'sage' : 'champagne'}>
                    Payment: {order.paymentStatus}
                  </Badge>
                  <Badge variant="terracotta">
                    {formatStatusLabel(order.fulfillmentStatus)}
                  </Badge>
                </div>
              </div>

              <div className="mt-3 flex flex-col gap-3 text-sm sm:flex-row sm:items-center sm:justify-between">
                <div className="text-brown-muted">
                  {order.items.length} item(s):{' '}
                  <span className="text-brown">
                    {order.items.map((i) => i.title).join(', ')}
                  </span>
                </div>
                <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:gap-3">
                  <span className="text-base font-semibold tabular-nums text-brown">
                    {formatINR(order.pricing.grandTotal)}
                  </span>
                  <div className="grid grid-cols-2 gap-2 sm:flex sm:items-center sm:gap-2">
                    <Link href={`/orders/${order._id}/track`}>
                      <Button variant="outline" size="sm" className="w-full sm:w-auto">
                        Track
                      </Button>
                    </Link>
                    <Link href={`/account/orders/${order._id}`}>
                      <Button size="sm" className="w-full sm:w-auto">
                        Details
                      </Button>
                    </Link>
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
