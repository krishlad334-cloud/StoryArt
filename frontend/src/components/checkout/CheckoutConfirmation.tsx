'use client';

import React from 'react';
import Link from 'next/link';
import { AlertTriangle, CheckCircle2, FileDown, MapPin, Printer } from 'lucide-react';
import { BarcodeSvg } from '@/components/orders/BarcodeSvg';
import { OrderTaxInvoice } from '@/components/orders/OrderTaxInvoice';
import { SafeImage } from '@/components/ui/SafeImage';
import { Badge, Button } from '@/components/ui/primitives';
import {
  buildOrderPaymentDisplay,
  downloadOrderInvoicePdf,
  formatOrderDateAndTime,
  OrderPaymentDetailsInput,
} from '@/lib/invoice';
import { formatINR, getCanvasArtworkImageUrl } from '@/lib/utils';
import { useStoryArtStore } from '@/store/useStore';
import { OrderRecord } from '@/types';

export type VerifiedPaymentSummary = OrderPaymentDetailsInput;

interface Props {
  order: OrderRecord;
  gatewayPendingConfig: string | null;
  paymentDetails?: VerifiedPaymentSummary | null;
}

export function CheckoutConfirmation({ order, gatewayPendingConfig, paymentDetails }: Props) {
  const pushToast = useStoryArtStore((s) => s.pushToast);
  const paymentDisplay = buildOrderPaymentDisplay(order, paymentDetails);
  const { dateLabel, timeLabel } = formatOrderDateAndTime(order.createdAt);

  return (
    <>
      <div className="gallery-container py-12 sm:py-16 print:hidden">
        <div className="mx-auto max-w-3xl rounded-[4px] border border-border bg-white p-6 shadow-elevated sm:p-8">
        {gatewayPendingConfig ? (
          <div className="flex items-start gap-3 rounded-[4px] border border-terracotta/60 bg-ivory p-4 text-sm text-brown">
            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-terracotta" />
            <div>
              <p className="font-semibold">
                Order Created ({order.orderNumber}) — Razorpay Gateway Pending Configuration
              </p>
              <p className="mt-1 text-xs text-brown-muted">{gatewayPendingConfig}</p>
            </div>
          </div>
        ) : (
          <div className="text-center">
            <CheckCircle2 className="mx-auto h-12 w-12 text-terracotta" />
            <p className="mt-3 text-xs font-semibold uppercase tracking-[0.25em] text-terracotta">
              Order Confirmed
            </p>
            <h1 className="mt-2 font-serif text-4xl font-medium text-brown">
              Thank You for Collecting With Us
            </h1>
            <p className="mt-2 text-sm text-brown-muted">
              Order Reference: <strong className="text-brown">{order.orderNumber}</strong>
            </p>
          </div>
        )}

        <div className="mt-8 grid gap-6 border-t border-border pt-6 sm:grid-cols-2">
          <div className="space-y-2.5 text-sm">
            <p className="text-xs font-semibold uppercase tracking-wider text-brown-muted">
              Payment &amp; Order Details
            </p>
            <div className="flex justify-between gap-2">
              <span className="text-brown-muted">Order ID</span>
              <span className="font-mono font-semibold text-brown">{order.orderNumber}</span>
            </div>
            <div className="flex justify-between gap-2">
              <span className="text-brown-muted">Order Date &amp; Time</span>
              <span className="text-right text-xs font-medium text-brown">
                {dateLabel} · {timeLabel}
              </span>
            </div>
            <div className="flex justify-between gap-2">
              <span className="text-brown-muted">Payment Method</span>
              <span className="text-right font-medium text-brown">{paymentDisplay.modeLabel}</span>
            </div>
            {paymentDisplay.transactionId && (
              <div className="flex justify-between gap-2">
                <span className="text-brown-muted">Transaction ID</span>
                <span className="break-all text-right font-mono text-xs text-brown">
                  {paymentDisplay.transactionId}
                </span>
              </div>
            )}
            {paymentDisplay.upiReferenceNumber && (
              <div className="flex justify-between gap-2">
                <span className="text-brown-muted">UPI Reference No. (RRN)</span>
                <span className="break-all text-right font-mono text-xs font-semibold text-brown">
                  {paymentDisplay.upiReferenceNumber}
                </span>
              </div>
            )}
            {paymentDisplay.gatewayOrderId &&
              paymentDisplay.gatewayOrderId !== paymentDisplay.transactionId && (
                <div className="flex justify-between gap-2">
                  <span className="text-brown-muted">Gateway Reference</span>
                  <span className="break-all text-right font-mono text-xs text-brown-muted">
                    {paymentDisplay.gatewayOrderId}
                  </span>
                </div>
              )}
            <div className="flex items-start justify-between gap-2">
              <span className="text-brown-muted">Payment Status</span>
              <Badge variant={order.paymentStatus === 'paid' ? 'sage' : 'terracotta'} className="text-right">
                {paymentDisplay.fullStatusText}
              </Badge>
            </div>
            <div className="pt-1">
              <BarcodeSvg value={order.orderNumber} height={30} className="w-48" />
            </div>
            <div className="space-y-1.5 border-t border-border/70 pt-2.5 text-xs">
              <div className="flex justify-between text-brown-muted">
                <span>Subtotal</span>
                <span className="tabular-nums text-brown">{formatINR(order.pricing.subtotal)}</span>
              </div>
              {order.pricing.discountTotal > 0 && (
                <div className="flex justify-between text-[#5C7A52]">
                  <span>Discount</span>
                  <span className="tabular-nums">-{formatINR(order.pricing.discountTotal)}</span>
                </div>
              )}
              <div className="flex justify-between text-brown-muted">
                <span>Tax ({order.pricing.taxRatePercent}%)</span>
                <span className="tabular-nums text-brown">{formatINR(order.pricing.taxTotal)}</span>
              </div>
              <div className="flex justify-between text-brown-muted">
                <span>Shipping</span>
                <span className="tabular-nums text-brown">
                  {order.pricing.shippingFee === 0 ? 'Free' : formatINR(order.pricing.shippingFee)}
                </span>
              </div>
            </div>
            <div className="flex justify-between border-t border-border/70 pt-2">
              <span className="font-medium text-brown">Grand Total</span>
              <span className="font-semibold tabular-nums text-brown">
                {formatINR(order.pricing.grandTotal)}
              </span>
            </div>
          </div>

          {order.shippingAddressSnapshot && (
            <div className="rounded-[3px] border border-border bg-ivory/40 p-4 text-xs">
              <p className="flex items-center gap-1.5 font-semibold uppercase tracking-wider text-brown">
                <MapPin className="h-3.5 w-3.5 text-terracotta" />
                Shipping Destination
              </p>
              <p className="mt-2 font-semibold text-brown">
                {order.shippingAddressSnapshot.fullName}
              </p>
              <p className="mt-0.5 text-brown-muted">{order.shippingAddressSnapshot.line1}</p>
              {order.shippingAddressSnapshot.line2 && (
                <p className="text-brown-muted">{order.shippingAddressSnapshot.line2}</p>
              )}
              <p className="text-brown-muted">
                {order.shippingAddressSnapshot.city}, {order.shippingAddressSnapshot.state}{' '}
                {order.shippingAddressSnapshot.postalCode}
              </p>
              <p className="mt-1 text-brown-muted">{order.shippingAddressSnapshot.phone}</p>
            </div>
          )}
        </div>

        {/* Ordered Artworks Breakdown */}
        <div className="mt-6 border-t border-border pt-5">
          <p className="text-xs font-semibold uppercase tracking-wider text-brown-muted">
            Artworks in This Order ({order.items.length})
          </p>
          <div className="mt-3 divide-y divide-border/70">
            {order.items.map((item, idx) => (
              <div key={idx} className="flex items-center gap-3 py-2.5 text-xs">
                <SafeImage
                  src={getCanvasArtworkImageUrl(item.slug || '', item.image)}
                  fallbackSeed={item.slug || item.title}
                  alt={`${item.title} — Story Art Studio`}
                  width={96}
                  height={96}
                  loading="lazy"
                  decoding="async"
                  className="h-12 w-12 shrink-0 rounded-[2px] border border-border bg-[#FBF9F4] object-cover"
                />
                <div className="min-w-0 flex-1">
                  <p className="truncate font-semibold text-brown">{item.title}</p>
                  <p className="text-brown-muted">
                    {item.variantLabel || item.sku} · Qty {item.quantity}
                  </p>
                </div>
                <span className="font-semibold tabular-nums text-brown">
                  {formatINR(item.lineTotal)}
                </span>
              </div>
            ))}
          </div>
        </div>

        <div className="mt-8 flex flex-wrap justify-center gap-3">
          <Link href={`/orders/${order._id}/track`}>
            <Button>Track Order</Button>
          </Link>
          <Button type="button" variant="secondary" onClick={() => window.print()}>
            <Printer className="h-4 w-4" /> Print Tax Invoice / Bill
          </Button>
          {order.user?._id && (
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                downloadOrderInvoicePdf(order._id, order.orderNumber).catch((err) =>
                  pushToast({
                    title: 'Could not download PDF',
                    description: err instanceof Error ? err.message : undefined,
                    variant: 'error',
                  })
                );
              }}
            >
              <FileDown className="h-4 w-4" /> Download PDF Bill
            </Button>
          )}
          {order.digitalFulfillmentStatus === 'released' && (
            <Link href="/account/downloads">
              <Button variant="terracotta">Access Digital Downloads</Button>
            </Link>
          )}
          <Link href="/shop">
            <Button variant="outline">Continue Exploring</Button>
          </Link>
        </div>
      </div>
    </div>

      {/* Dedicated Single-Page E-Commerce Tax Invoice Rendered Exclusively on Print */}
      <div className="hidden print:block">
        <OrderTaxInvoice order={order} paymentDetails={paymentDetails} />
      </div>
    </>
  );
}
