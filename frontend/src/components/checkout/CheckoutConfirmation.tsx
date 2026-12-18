'use client';

import React from 'react';
import Link from 'next/link';
import { AlertTriangle, CheckCircle2 } from 'lucide-react';
import { Badge, Button } from '@/components/ui/primitives';
import { formatINR } from '@/lib/utils';
import { OrderRecord } from '@/types';

export interface VerifiedPaymentSummary {
  gatewayPaymentId?: string;
  gatewayOrderId?: string;
  paymentMethod?: string;
}

interface Props {
  order: OrderRecord;
  gatewayPendingConfig: string | null;
  paymentDetails?: VerifiedPaymentSummary | null;
}

export function CheckoutConfirmation({ order, gatewayPendingConfig, paymentDetails }: Props) {
  const methodLabel =
    paymentDetails?.paymentMethod && paymentDetails.paymentMethod !== 'razorpay'
      ? `${paymentDetails.paymentMethod.toUpperCase()} · RAZORPAY`
      : order.paymentMethod.toUpperCase();

  return (
    <div className="gallery-container py-12 sm:py-16">
      <div className="mx-auto max-w-2xl rounded-[4px] border border-border bg-white p-8 shadow-elevated">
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

        <div className="mt-8 space-y-3 border-t border-border pt-6 text-sm">
          <div className="flex justify-between">
            <span className="text-brown-muted">Order Number</span>
            <span className="font-semibold text-brown">{order.orderNumber}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-brown-muted">Payment Method</span>
            <span className="uppercase">{methodLabel}</span>
          </div>
          {paymentDetails?.gatewayPaymentId && (
            <div className="flex justify-between">
              <span className="text-brown-muted">Transaction ID</span>
              <span className="font-mono text-xs text-brown">
                {paymentDetails.gatewayPaymentId}
              </span>
            </div>
          )}
          {paymentDetails?.gatewayOrderId && (
            <div className="flex justify-between">
              <span className="text-brown-muted">Gateway Reference</span>
              <span className="font-mono text-xs text-brown-muted">
                {paymentDetails.gatewayOrderId}
              </span>
            </div>
          )}
          <div className="flex justify-between">
            <span className="text-brown-muted">Payment Status</span>
            <Badge variant={order.paymentStatus === 'paid' ? 'sage' : 'terracotta'}>
              {order.paymentStatus}
            </Badge>
          </div>
          <div className="flex justify-between">
            <span className="text-brown-muted">Grand Total</span>
            <span className="font-semibold tabular-nums text-brown">
              {formatINR(order.pricing.grandTotal)}
            </span>
          </div>
        </div>

        <div className="mt-8 flex flex-wrap justify-center gap-3">
          <Link href={`/orders/${order._id}/track`}>
            <Button>Track Order</Button>
          </Link>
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
  );
}
