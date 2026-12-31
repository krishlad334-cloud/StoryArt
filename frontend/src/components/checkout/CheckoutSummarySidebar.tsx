'use client';

import React, { useState } from 'react';
import { ShieldCheck, Tag, X } from 'lucide-react';
import { SafeImage } from '@/components/ui/SafeImage';
import { Button, Input } from '@/components/ui/primitives';
import { apiFetch } from '@/lib/api';
import { formatINR, getCanvasArtworkImageUrl, getCanvasVariantLabel } from '@/lib/utils';
import { useStoryArtStore } from '@/store/useStore';
import { CartSummary, OrderRecord } from '@/types';

interface Props {
  createdOrder: OrderRecord | null;
  cart: CartSummary;
  shippingMethod: 'standard' | 'express';
}

export function CheckoutSummarySidebar({ createdOrder, cart, shippingMethod }: Props) {
  const [couponInput, setCouponInput] = useState('');
  const [applyingCoupon, setApplyingCoupon] = useState(false);

  const fetchCart = useStoryArtStore((s) => s.fetchCart);
  const pushToast = useStoryArtStore((s) => s.pushToast);

  const items = createdOrder ? createdOrder.items : cart.items;
  const pricing = createdOrder ? createdOrder.pricing : cart.pricing;

  const displayedShippingFee =
    shippingMethod === 'express' && cart.hasPhysicalItems && !createdOrder
      ? 399
      : pricing.shippingFee;

  const displayedGrandTotal = createdOrder
    ? createdOrder.pricing.grandTotal
    : Math.max(0, cart.pricing.grandTotal - pricing.shippingFee + displayedShippingFee);

  const handleApplyCoupon = async (e: React.FormEvent) => {
    e.preventDefault();
    const code = couponInput.trim().toUpperCase();
    if (!code || createdOrder) return;
    setApplyingCoupon(true);
    try {
      await apiFetch('/cart/coupon', {
        method: 'POST',
        body: JSON.stringify({ code }),
      });
      await fetchCart();
      setCouponInput('');
      pushToast({ title: `Promo code ${code} applied`, variant: 'success' });
    } catch (err) {
      pushToast({
        title: 'Invalid coupon code',
        description: err instanceof Error ? err.message : undefined,
        variant: 'error',
      });
    } finally {
      setApplyingCoupon(false);
    }
  };

  const handleRemoveCoupon = async () => {
    if (createdOrder) return;
    setApplyingCoupon(true);
    try {
      await apiFetch('/cart/coupon', { method: 'DELETE' });
      await fetchCart();
      pushToast({ title: 'Promo code removed' });
    } catch {
      // Ignore transient error
    } finally {
      setApplyingCoupon(false);
    }
  };

  return (
    <aside className="min-w-0 lg:col-span-5">
      <div className="sticky top-28 rounded-[4px] border border-border bg-white p-4 shadow-card sm:p-6">
        <div className="flex items-center justify-between border-b border-border pb-3">
          <h2 className="font-serif text-2xl font-medium text-brown">Order Summary</h2>
          <span className="text-xs text-brown-muted">{items.length} item(s)</span>
        </div>

        <div className="mt-4 max-h-64 space-y-3 overflow-y-auto pr-1">
          {items.map((item, idx) => (
            <div key={idx} className="flex items-center gap-3 border-b border-border/60 pb-3">
              <SafeImage
                src={getCanvasArtworkImageUrl(item.slug || '', item.image)}
                fallbackSeed={item.slug || item.title}
                alt={`${item.title} — Story Art Studio`}
                width={96}
                height={112}
                loading="lazy"
                decoding="async"
                className="h-14 w-12 shrink-0 rounded-[2px] border border-border bg-[#FBF9F4] object-cover"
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

        {/* Coupon Offer Box (Nykaa style) */}
        {!createdOrder && (
          <div className="mt-4 border-b border-border pb-4">
            {cart.appliedCouponCode ? (
              <div className="flex items-center justify-between rounded-[3px] border border-sage/60 bg-sage/15 px-3 py-2 text-xs text-brown">
                <span className="flex items-center gap-1.5 font-semibold">
                  <Tag className="h-3.5 w-3.5 text-[#5C7A52]" />
                  {cart.appliedCouponCode} applied (-{formatINR(pricing.discountTotal)})
                </span>
                <button
                  type="button"
                  disabled={applyingCoupon}
                  onClick={() => void handleRemoveCoupon()}
                  aria-label="Remove coupon"
                  className="text-brown-muted hover:text-brown"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            ) : (
              <form onSubmit={handleApplyCoupon} className="flex min-w-0 gap-2">
                <Input
                  value={couponInput}
                  onChange={(e) => setCouponInput(e.target.value)}
                  placeholder="Promo code (e.g. STORY10)"
                  className="h-9 min-w-0 flex-1 text-xs"
                />
                <Button
                  type="submit"
                  size="sm"
                  variant="outline"
                  disabled={applyingCoupon || !couponInput.trim()}
                  className="shrink-0"
                >
                  Apply
                </Button>
              </form>
            )}
          </div>
        )}

        <dl className="mt-4 space-y-2 text-sm">
          <div className="flex justify-between text-brown-muted">
            <dt>Bag Total</dt>
            <dd className="tabular-nums text-brown">{formatINR(pricing.subtotal)}</dd>
          </div>
          {pricing.discountTotal > 0 && (
            <div className="flex justify-between text-[#5C7A52]">
              <dt>Promo Discount</dt>
              <dd className="tabular-nums">-{formatINR(pricing.discountTotal)}</dd>
            </div>
          )}
          <div className="flex justify-between text-brown-muted">
            <dt>Delivery ({shippingMethod === 'express' ? 'Express' : 'Standard'})</dt>
            <dd className="tabular-nums text-brown">
              {displayedShippingFee === 0 ? 'Complimentary' : formatINR(displayedShippingFee)}
            </dd>
          </div>
          <div className="flex justify-between text-brown-muted">
            <dt>GST ({pricing.taxRatePercent}%)</dt>
            <dd className="tabular-nums text-brown">{formatINR(pricing.taxTotal)}</dd>
          </div>
          <div className="flex justify-between border-t border-border pt-3 text-lg font-semibold text-brown">
            <dt>Total Payable</dt>
            <dd className="tabular-nums">{formatINR(displayedGrandTotal)}</dd>
          </div>
        </dl>

        <div className="mt-5 flex items-center gap-2 text-xs text-brown-muted">
          <ShieldCheck className="h-4 w-4 shrink-0 text-sage" />
          Double-crated corner protection &amp; insured transit guarantee.
        </div>
      </div>
    </aside>
  );
}
