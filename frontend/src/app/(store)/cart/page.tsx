'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { Minus, Plus, ShoppingBag, Tag, Trash2, ArrowRight, X } from 'lucide-react';
import { FreeShippingProgress } from '@/components/shop/FreeShippingProgress';
import { SafeImage } from '@/components/ui/SafeImage';
import { Badge, Button, Input } from '@/components/ui/primitives';
import {
  formatINR,
  getCanvasArtworkImageUrl,
  getCanvasVariantLabel,
} from '@/lib/utils';
import { useStoryArtStore } from '@/store/useStore';

export default function CartPage() {
  const cart = useStoryArtStore((s) => s.cart);
  const updateCartItem = useStoryArtStore((s) => s.updateCartItem);
  const removeCartItem = useStoryArtStore((s) => s.removeCartItem);
  const applyCoupon = useStoryArtStore((s) => s.applyCoupon);
  const removeCoupon = useStoryArtStore((s) => s.removeCoupon);
  const pushToast = useStoryArtStore((s) => s.pushToast);

  const [couponInput, setCouponInput] = useState('');
  const [couponBusy, setCouponBusy] = useState(false);

  const handleApplyCoupon = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!couponInput.trim()) return;
    setCouponBusy(true);
    try {
      await applyCoupon(couponInput.trim());
      setCouponInput('');
    } catch (err) {
      pushToast({
        title: 'Coupon invalid',
        description: err instanceof Error ? err.message : undefined,
        variant: 'error',
      });
    } finally {
      setCouponBusy(false);
    }
  };

  return (
    <div className={cart.items.length > 0 ? 'gallery-container py-6 pb-28 sm:py-16 lg:pb-16' : 'gallery-container py-8 sm:py-16'}>
      <h1 className="font-serif text-3xl font-medium text-brown sm:text-5xl">Shopping Bag</h1>
      <p className="mt-2 text-sm text-brown-muted">
        Your selected canvas artworks, ready for checkout.
      </p>

      {cart.items.length === 0 ? (
        <div className="mt-10 rounded-[4px] border border-border bg-white px-6 py-16 text-center shadow-card">
          <ShoppingBag className="mx-auto h-10 w-10 text-terracotta" />
          <h2 className="mt-4 font-serif text-3xl text-brown">Your gallery bag is empty</h2>
          <p className="mt-2 text-sm text-brown-muted">
            Find a canvas that brings a little more life to your walls.
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <Link href="/shop">
              <Button>Shop Canvas Art</Button>
            </Link>
          </div>
        </div>
      ) : (
        <div className="mt-8 grid gap-8 lg:grid-cols-12">
          <div className="space-y-4 lg:col-span-8">
            {cart.items.map((item) => (
              <div
                key={item._id}
                className="flex flex-row items-start gap-3.5 rounded-[4px] border border-border bg-white p-3.5 shadow-card sm:items-center sm:gap-4 sm:p-5"
              >
                <SafeImage
                  src={getCanvasArtworkImageUrl(item.slug, item.image)}
                  fallbackSeed={item.slug || item.title}
                  alt={item.title}
                  className="h-24 w-20 shrink-0 rounded-[2px] border border-border bg-[#FBF9F4] object-cover sm:h-28 sm:w-24"
                />
                <div className="min-w-0 flex-1">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <Link
                        href={`/product/${item.slug}`}
                        className="font-serif text-xl font-medium text-brown hover:text-terracotta"
                      >
                        {item.title}
                      </Link>
                      <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-brown-muted">
                        <span>{getCanvasVariantLabel(item.slug, item.variantLabel)}</span>
                        <Badge variant="champagne">Canvas art</Badge>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => void removeCartItem(item._id)}
                      className="p-1 text-brown-soft hover:text-[#9E4747]"
                      aria-label={`Remove ${item.title}`}
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>

                  {item.customConfig && (
                    <div className="mt-2 rounded-[3px] border border-border/70 bg-ivory/70 px-3 py-2 text-xs text-brown-muted">
                      <strong>Custom Frame:</strong> {item.customConfig.frameDesign} ·{' '}
                      {item.customConfig.size} · {item.customConfig.material} (
                      {item.customConfig.frameColor}) · {item.customConfig.matOption}
                    </div>
                  )}

                  <div className="mt-4 flex items-center justify-between">
                    <div className="inline-flex items-center rounded-[3px] border border-border">
                      <button
                        type="button"
                        onClick={() =>
                          item.quantity > 1
                            ? void updateCartItem(item._id, item.quantity - 1)
                            : void removeCartItem(item._id)
                        }
                        aria-label={`Decrease quantity for ${item.title}`}
                        className="flex h-10 w-10 items-center justify-center text-brown hover:bg-champagne/40"
                      >
                        <Minus className="h-3.5 w-3.5" />
                      </button>
                      <span className="w-9 text-center text-xs font-semibold tabular-nums">
                        {item.quantity}
                      </span>
                      <button
                        type="button"
                        onClick={() => void updateCartItem(item._id, item.quantity + 1)}
                        disabled={item.quantity >= item.availableStock}
                        aria-label={`Increase quantity for ${item.title}`}
                        className="flex h-10 w-10 items-center justify-center text-brown hover:bg-champagne/40 disabled:opacity-40"
                      >
                        <Plus className="h-3.5 w-3.5" />
                      </button>
                    </div>

                    <div className="text-right">
                      <div className="text-base font-semibold tabular-nums text-brown">
                        {formatINR(item.lineTotal)}
                      </div>
                      <div className="text-[11px] text-brown-muted">
                        {formatINR(item.effectiveUnitPrice)} each
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>

          <aside className="lg:col-span-4">
            <div className="sticky top-28 rounded-[4px] border border-border bg-white p-6 shadow-card">
              <h2 className="font-serif text-2xl font-medium text-brown">Order Summary</h2>
              <div className="mt-4">
                <FreeShippingProgress
                  subtotal={cart.pricing.subtotal}
                  discountTotal={cart.pricing.discountTotal}
                  shippingFee={cart.pricing.shippingFee}
                  freeShippingThreshold={cart.pricing.freeShippingThreshold}
                  hasPhysicalItems={cart.hasPhysicalItems}
                />
              </div>

              {/* Coupon Form */}
              <form onSubmit={handleApplyCoupon} className="mt-5 flex gap-2">
                <div className="relative flex-1">
                  <Tag className="absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-brown-muted" />
                  <Input
                    value={couponInput}
                    onChange={(e) => setCouponInput(e.target.value.toUpperCase())}
                    placeholder="Coupon (e.g. STORY10)"
                    className="h-10 pl-8 text-xs uppercase"
                  />
                </div>
                <Button type="submit" variant="outline" size="sm" disabled={couponBusy} className="h-10">
                  Apply
                </Button>
              </form>

              {cart.appliedCouponCode && (
                <div className="mt-3 flex items-center justify-between rounded-[3px] bg-sage/20 px-3 py-2 text-xs text-brown">
                  <span>
                    Active Coupon: <strong>{cart.appliedCouponCode}</strong>
                  </span>
                  <button
                    type="button"
                    onClick={() => void removeCoupon()}
                    className="text-brown hover:text-[#9E4747]"
                    aria-label="Remove coupon"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              )}

              <dl className="mt-6 space-y-2.5 border-t border-border pt-5 text-sm">
                <div className="flex justify-between text-brown-muted">
                  <dt>Subtotal</dt>
                  <dd className="tabular-nums text-brown">{formatINR(cart.pricing.subtotal)}</dd>
                </div>
                {cart.pricing.discountTotal > 0 && (
                  <div className="flex justify-between text-terracotta">
                    <dt>Discount</dt>
                    <dd className="tabular-nums">-{formatINR(cart.pricing.discountTotal)}</dd>
                  </div>
                )}
                <div className="flex justify-between text-brown-muted">
                  <dt>Shipping Estimate</dt>
                  <dd className="tabular-nums text-brown">
                    {cart.pricing.shippingFee === 0
                      ? 'Complimentary'
                      : formatINR(cart.pricing.shippingFee)}
                  </dd>
                </div>
                <div className="flex justify-between text-brown-muted">
                  <dt>Estimated GST ({cart.pricing.taxRatePercent}%)</dt>
                  <dd className="tabular-nums text-brown">{formatINR(cart.pricing.taxTotal)}</dd>
                </div>
                <div className="flex justify-between border-t border-border pt-3 text-base font-semibold text-brown">
                  <dt>Grand Total</dt>
                  <dd className="tabular-nums">{formatINR(cart.pricing.grandTotal)}</dd>
                </div>
              </dl>

              {cart.hasDigitalItems && (
                <p className="mt-4 rounded-[3px] bg-ivory p-3 text-xs text-brown-muted">
                  Your bag includes instant digital downloads. Cash on Delivery is disabled for
                  orders containing digital products.
                </p>
              )}

              <Link href="/checkout" className="mt-6 block">
                <Button size="lg" className="w-full">
                  Proceed to Checkout <ArrowRight className="h-4 w-4" />
                </Button>
              </Link>
            </div>
          </aside>
        </div>
      )}

      {/* Mobile & Tablet Sticky Cart Checkout Bar */}
      {cart.items.length > 0 && (
        <div className="safe-pb fixed inset-x-0 bottom-0 z-40 flex items-center justify-between gap-3 border-t border-border bg-white/95 px-4 pt-3 backdrop-blur-md shadow-[0_-4px_20px_rgba(24,61,52,0.08)] lg:hidden">
          <div className="min-w-0 flex-1">
            <div className="text-[11px] uppercase tracking-wider text-brown-muted">
              Total ({cart.items.reduce((s, i) => s + i.quantity, 0)} item
              {cart.items.reduce((s, i) => s + i.quantity, 0) > 1 ? 's' : ''})
            </div>
            <div className="text-lg font-semibold tabular-nums text-brown">
              {formatINR(cart.pricing.grandTotal)}
            </div>
          </div>
          <Link href="/checkout" className="shrink-0">
            <Button size="md">
              Checkout <ArrowRight className="h-4 w-4" />
            </Button>
          </Link>
        </div>
      )}
    </div>
  );
}
