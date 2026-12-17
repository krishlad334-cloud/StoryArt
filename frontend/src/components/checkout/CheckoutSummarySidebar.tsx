'use client';

import React from 'react';
import { ShieldCheck } from 'lucide-react';
import {
  formatINR,
  getCanvasArtworkImageUrl,
  getCanvasVariantLabel,
} from '@/lib/utils';
import { CartSummary, OrderRecord } from '@/types';

interface Props {
  createdOrder: OrderRecord | null;
  cart: CartSummary;
  shippingMethod: 'standard' | 'express';
}

export function CheckoutSummarySidebar({ createdOrder, cart, shippingMethod }: Props) {
  const items = createdOrder ? createdOrder.items : cart.items;
  const pricing = createdOrder ? createdOrder.pricing : cart.pricing;

  const displayedShippingFee =
    shippingMethod === 'express' && cart.hasPhysicalItems && !createdOrder
      ? 399
      : pricing.shippingFee;

  const displayedGrandTotal = createdOrder
    ? createdOrder.pricing.grandTotal
    : cart.pricing.grandTotal +
      (shippingMethod === 'express' && cart.hasPhysicalItems
        ? Math.max(0, 399 - cart.pricing.shippingFee)
        : 0);

  return (
    <aside className="lg:col-span-5">
      <div className="sticky top-28 rounded-[4px] border border-border bg-white p-6 shadow-card">
        <h2 className="font-serif text-2xl font-medium text-brown">Order Summary</h2>
        <div className="mt-4 max-h-72 space-y-3 overflow-y-auto pr-1">
          {items.map((item, idx) => (
            <div key={idx} className="flex items-center gap-3 border-b border-border/60 pb-3">
              <img
                src={getCanvasArtworkImageUrl(item.slug || '', item.image)}
                alt={item.title}
                className="h-14 w-12 rounded-[2px] border border-border object-cover"
              />
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium text-brown">{item.title}</p>
                <p className="text-xs text-brown-muted">
                  {getCanvasVariantLabel(item.slug, item.variantLabel)} × {item.quantity}
                </p>
              </div>
              <span className="text-sm font-semibold tabular-nums text-brown">
                {formatINR(item.lineTotal)}
              </span>
            </div>
          ))}
        </div>

        <dl className="mt-5 space-y-2 text-sm">
          <div className="flex justify-between text-brown-muted">
            <dt>Subtotal</dt>
            <dd className="tabular-nums text-brown">{formatINR(pricing.subtotal)}</dd>
          </div>
          {pricing.discountTotal > 0 && (
            <div className="flex justify-between text-terracotta">
              <dt>Discount</dt>
              <dd className="tabular-nums">-{formatINR(pricing.discountTotal)}</dd>
            </div>
          )}
          <div className="flex justify-between text-brown-muted">
            <dt>Shipping</dt>
            <dd className="tabular-nums text-brown">
              {displayedShippingFee === 0 ? 'Complimentary' : formatINR(displayedShippingFee)}
            </dd>
          </div>
          <div className="flex justify-between text-brown-muted">
            <dt>GST (12%)</dt>
            <dd className="tabular-nums text-brown">{formatINR(pricing.taxTotal)}</dd>
          </div>
          <div className="flex justify-between border-t border-border pt-3 text-lg font-semibold text-brown">
            <dt>Total Payable</dt>
            <dd className="tabular-nums">{formatINR(displayedGrandTotal)}</dd>
          </div>
        </dl>

        <div className="mt-5 flex items-center gap-2 text-xs text-brown-muted">
          <ShieldCheck className="h-4 w-4 text-sage" />
          Double-crated corner protection &amp; insured transit guarantee.
        </div>
      </div>
    </aside>
  );
}
