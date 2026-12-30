'use client';

import React from 'react';
import { Truck } from 'lucide-react';
import { formatINR } from '@/lib/utils';

interface FreeShippingProgressProps {
  subtotal: number;
  discountTotal: number;
  shippingFee: number;
  freeShippingThreshold?: number;
  hasPhysicalItems: boolean;
}

/** Displays remaining spend needed to unlock complimentary insured Pan-India delivery. */
export function FreeShippingProgress({
  subtotal,
  discountTotal,
  shippingFee,
  freeShippingThreshold = 2500,
  hasPhysicalItems,
}: FreeShippingProgressProps) {
  if (!hasPhysicalItems || subtotal <= 0 || freeShippingThreshold <= 0) {
    return null;
  }

  const netSubtotal = Math.max(0, subtotal - discountTotal);
  const unlocked = shippingFee === 0 || netSubtotal >= freeShippingThreshold;
  const remaining = Math.max(0, freeShippingThreshold - netSubtotal);
  const pct = unlocked ? 100 : Math.min(98, Math.max(6, Math.round((netSubtotal / freeShippingThreshold) * 100)));

  return (
    <div
      data-testid="free-shipping-progress"
      className="mb-4 rounded-[3px] border border-border/80 bg-ivory/80 px-3.5 py-2.5 text-xs"
    >
      <div className="flex items-center gap-2 text-brown">
        <Truck className="h-3.5 w-3.5 shrink-0 text-terracotta" />
        {unlocked ? (
          <span className="font-medium">Complimentary insured Pan-India shipping unlocked</span>
        ) : (
          <span>
            Add <strong className="tabular-nums text-brown">{formatINR(remaining)}</strong> more for
            complimentary insured shipping
          </span>
        )}
      </div>
      <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-champagne">
        <div
          className="h-full rounded-full bg-terracotta transition-[width] duration-300"
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  );
}
