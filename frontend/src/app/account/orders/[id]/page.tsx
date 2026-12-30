'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { FileDown, Printer } from 'lucide-react';
import { OrderTaxInvoice } from '@/components/orders/OrderTaxInvoice';
import { SafeImage } from '@/components/ui/SafeImage';
import { Badge, Button, Skeleton } from '@/components/ui/primitives';
import { apiFetch } from '@/lib/api';
import { buildOrderPaymentDisplay, downloadOrderInvoicePdf } from '@/lib/invoice';
import { formatDateTime, formatINR, formatStatusLabel, resolveImageUrl } from '@/lib/utils';
import { useStoryArtStore } from '@/store/useStore';
import { OrderRecord } from '@/types';

export default function OrderDetailPage() {
  const { id } = useParams<{ id: string }>();
  const [order, setOrder] = useState<OrderRecord | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const pushToast = useStoryArtStore((s) => s.pushToast);

  useEffect(() => {
    if (!id) return;
    apiFetch<OrderRecord>(`/orders/${id}`)
      .then((res) => setOrder(res.data))
      .catch(() => setOrder(null))
      .finally(() => setLoading(false));
  }, [id]);

  const handleCancel = async () => {
    if (!order) return;
    setBusy(true);
    try {
      const res = await apiFetch<OrderRecord>(`/orders/${order._id}/cancel`, {
        method: 'POST',
        body: JSON.stringify({ reason: 'Cancelled by customer from Account Dashboard' }),
      });
      setOrder(res.data);
      pushToast({ title: 'Order cancelled', variant: 'success' });
    } catch (err) {
      pushToast({
        title: 'Cannot cancel order',
        description: err instanceof Error ? err.message : undefined,
        variant: 'error',
      });
    } finally {
      setBusy(false);
    }
  };

  const handleReturn = async () => {
    if (!order) return;
    const reason = window.prompt('Please describe the reason for return (min 5 characters):');
    if (!reason || reason.trim().length < 5) return;
    setBusy(true);
    try {
      const res = await apiFetch<OrderRecord>(`/orders/${order._id}/return`, {
        method: 'POST',
        body: JSON.stringify({ reason }),
      });
      setOrder(res.data);
      pushToast({ title: 'Return request submitted', variant: 'success' });
    } catch (err) {
      pushToast({
        title: 'Return request failed',
        description: err instanceof Error ? err.message : undefined,
        variant: 'error',
      });
    } finally {
      setBusy(false);
    }
  };

  if (loading) return <Skeleton className="h-80 w-full" />;
  if (!order) return <div className="p-8 text-sm text-brown-muted">Order not found.</div>;

  const canPayNow =
    order.paymentMethod === 'razorpay' &&
    (order.paymentStatus === 'pending' || order.paymentStatus === 'failed') &&
    order.fulfillmentStatus !== 'cancelled';
  const canCancel = ['order_placed', 'payment_confirmed', 'processing'].includes(
    order.fulfillmentStatus
  );
  const canReturn = order.fulfillmentStatus === 'delivered' && order.orderType !== 'digital';
  const paymentDisplay = buildOrderPaymentDisplay(order);

  return (
    <>
      <div className="min-w-0 space-y-6 print:hidden">
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-[4px] border border-border bg-white p-4 shadow-card sm:p-6">
          <div className="min-w-0 flex-1">
            <h1 className="break-words font-serif text-2xl font-medium text-brown sm:text-3xl">
              {order.orderNumber}
            </h1>
            <p className="break-words text-xs text-brown-muted">
              Placed {formatDateTime(order.createdAt)} · {paymentDisplay.fullStatusText}
            </p>
            {(paymentDisplay.transactionId || paymentDisplay.upiReferenceNumber) && (
              <p className="mt-0.5 break-all font-mono text-[11px] text-brown-muted">
                {paymentDisplay.transactionId ? `TXN: ${paymentDisplay.transactionId}` : ''}
                {paymentDisplay.transactionId && paymentDisplay.upiReferenceNumber ? ' · ' : ''}
                {paymentDisplay.upiReferenceNumber
                  ? `UPI Ref: ${paymentDisplay.upiReferenceNumber}`
                  : ''}
              </p>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="terracotta">{formatStatusLabel(order.fulfillmentStatus)}</Badge>
            {canPayNow && (
              <Link href={`/checkout?orderId=${order._id}`}>
                <Button size="sm">Complete Payment</Button>
              </Link>
            )}
            <Link href={`/orders/${order._id}/track`}>
              <Button variant="outline" size="sm">
                Track Order
              </Button>
            </Link>
            <Button variant="secondary" size="sm" onClick={() => window.print()}>
              <Printer className="h-3.5 w-3.5" /> Print Bill / Invoice
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                downloadOrderInvoicePdf(order._id, order.orderNumber).catch((err) =>
                  pushToast({
                    title: 'PDF download failed',
                    description: err instanceof Error ? err.message : undefined,
                    variant: 'error',
                  })
                );
              }}
            >
              <FileDown className="h-3.5 w-3.5" /> Download PDF
            </Button>
          </div>
        </div>

      <div className="min-w-0 rounded-[4px] border border-border bg-white p-4 shadow-card sm:p-6">
        <h2 className="font-serif text-xl font-medium text-brown">Artworks &amp; Items</h2>
        <div className="mt-4 divide-y divide-border">
          {order.items.map((item, i) => (
            <div key={i} className="flex flex-wrap items-center gap-3 py-3.5 sm:flex-nowrap sm:gap-4">
              <SafeImage
                src={resolveImageUrl(item.image, item.slug || item.title)}
                fallbackSeed={item.slug || item.title}
                alt={item.title}
                className="h-16 w-14 rounded-[2px] border border-border bg-[#FBF9F4] object-cover"
              />
              <div className="min-w-0 flex-1">
                <p className="font-medium text-brown">{item.title}</p>
                <p className="text-xs text-brown-muted">
                  {item.variantLabel} · SKU: {item.sku} · Qty {item.quantity}
                </p>
                {item.customConfig && (
                  <p className="mt-1 text-xs text-brown-muted">
                    Custom: {item.customConfig.frameDesign} · {item.customConfig.material} ·{' '}
                    {item.customConfig.matOption}
                  </p>
                )}
              </div>
              <span className="font-semibold tabular-nums text-brown">
                {formatINR(item.lineTotal)}
              </span>
            </div>
          ))}
        </div>

        <div className="mt-4 grid min-w-0 grid-cols-1 gap-6 border-t border-border pt-5 sm:grid-cols-2">
          {order.shippingAddressSnapshot && (
            <div className="text-xs text-brown-muted">
              <p className="font-semibold uppercase tracking-wider text-brown">Delivery Address</p>
              <p className="mt-1.5 text-brown">{order.shippingAddressSnapshot.fullName}</p>
              <p>{order.shippingAddressSnapshot.line1}</p>
              <p>
                {order.shippingAddressSnapshot.city}, {order.shippingAddressSnapshot.state}{' '}
                {order.shippingAddressSnapshot.postalCode}
              </p>
              <p>{order.shippingAddressSnapshot.phone}</p>
            </div>
          )}

          <dl className="space-y-1.5 text-xs">
            <div className="flex justify-between text-brown-muted">
              <dt>Subtotal</dt>
              <dd className="tabular-nums text-brown">{formatINR(order.pricing.subtotal)}</dd>
            </div>
            {order.pricing.discountTotal > 0 && (
              <div className="flex justify-between text-[#5C7A52]">
                <dt>Discount</dt>
                <dd className="tabular-nums">-{formatINR(order.pricing.discountTotal)}</dd>
              </div>
            )}
            <div className="flex justify-between text-brown-muted">
              <dt>Shipping</dt>
              <dd className="tabular-nums text-brown">{formatINR(order.pricing.shippingFee)}</dd>
            </div>
            <div className="flex justify-between text-brown-muted">
              <dt>Tax ({order.pricing.taxRatePercent}%)</dt>
              <dd className="tabular-nums text-brown">{formatINR(order.pricing.taxTotal)}</dd>
            </div>
            <div className="flex justify-between border-t border-border pt-2 text-sm font-semibold text-brown">
              <dt>Grand Total</dt>
              <dd className="tabular-nums">{formatINR(order.pricing.grandTotal)}</dd>
            </div>
          </dl>
        </div>

        {(canCancel || canReturn) && (
          <div className="mt-6 flex flex-wrap gap-3 border-t border-border pt-5">
            {canCancel && (
              <Button variant="danger" size="sm" disabled={busy} onClick={handleCancel}>
                Cancel Order
              </Button>
            )}
            {canReturn && (
              <Button variant="outline" size="sm" disabled={busy} onClick={handleReturn}>
                Request Return
              </Button>
            )}
          </div>
        )}
        </div>
      </div>

      {/* Dedicated Single-Page E-Commerce Tax Invoice Rendered Exclusively on Print */}
      <div className="hidden print:block">
        <OrderTaxInvoice order={order} />
      </div>
    </>
  );
}
