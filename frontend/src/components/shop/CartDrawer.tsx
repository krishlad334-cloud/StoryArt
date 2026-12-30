'use client';

import React from 'react';
import Link from 'next/link';
import { AnimatePresence, motion } from 'framer-motion';
import { Minus, Plus, ShoppingBag, Trash2, X, ArrowRight } from 'lucide-react';
import { FreeShippingProgress } from './FreeShippingProgress';
import { SafeImage } from '@/components/ui/SafeImage';
import { Button } from '@/components/ui/primitives';
import {
  formatINR,
  getCanvasArtworkImageUrl,
  getCanvasVariantLabel,
} from '@/lib/utils';
import { useStoryArtStore } from '@/store/useStore';

export function CartDrawer() {
  const isOpen = useStoryArtStore((s) => s.isCartDrawerOpen);
  const setOpen = useStoryArtStore((s) => s.setCartDrawerOpen);
  const cart = useStoryArtStore((s) => s.cart);
  const updateCartItem = useStoryArtStore((s) => s.updateCartItem);
  const removeCartItem = useStoryArtStore((s) => s.removeCartItem);

  return (
    <AnimatePresence>
      {isOpen && (
        <>
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setOpen(false)}
            className="fixed inset-0 z-[70] bg-brown/35 backdrop-blur-xs"
          />
          <motion.aside
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ type: 'spring', damping: 30, stiffness: 280 }}
            className="fixed bottom-0 right-0 top-0 z-[75] flex w-full max-w-md flex-col bg-ivory shadow-elevated"
            aria-label="Shopping Bag"
          >
            <div className="flex items-center justify-between border-b border-border bg-white px-6 py-4">
              <div className="flex items-center gap-2.5">
                <ShoppingBag className="h-5 w-5 text-terracotta" />
                <h2 className="font-serif text-xl font-medium text-brown">
                  Your Gallery Bag ({cart.items.reduce((s, i) => s + i.quantity, 0)})
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="rounded-[3px] p-1.5 text-brown-muted hover:bg-champagne/50 hover:text-brown"
                aria-label="Close bag"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto px-6 py-5">
              {cart.items.length === 0 ? (
                <div className="flex h-full flex-col items-center justify-center text-center">
                  <div className="flex h-16 w-16 items-center justify-center rounded-full bg-champagne/60 text-brown">
                    <ShoppingBag className="h-7 w-7" />
                  </div>
                  <p className="mt-4 font-serif text-2xl text-brown">Your bag is empty</p>
                  <p className="mt-1.5 max-w-xs text-sm text-brown-muted">
                    Find a canvas that brings a little more life to your walls.
                  </p>
                  <Link href="/shop" onClick={() => setOpen(false)} className="mt-6">
                    <Button>Shop Canvas Art</Button>
                  </Link>
                </div>
              ) : (
                <div className="space-y-4">
                  <AnimatePresence initial={false}>
                    {cart.items.map((item) => (
                      <motion.div
                        key={item._id}
                        layout
                        initial={{ opacity: 0, y: 10 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, x: 30 }}
                        className="flex gap-4 rounded-[3px] border border-border bg-white p-3.5"
                      >
                        <SafeImage
                          src={getCanvasArtworkImageUrl(item.slug, item.image)}
                          fallbackSeed={item.slug || item.title}
                          alt={`${item.title} — Story Art Studio`}
                          width={160}
                          height={192}
                          loading="lazy"
                          decoding="async"
                          className="h-24 w-20 shrink-0 rounded-[2px] border border-border/60 bg-[#FBF9F4] object-cover"
                        />
                        <div className="min-w-0 flex-1">
                          <div className="flex items-start justify-between gap-2">
                            <Link
                              href={`/product/${item.slug}`}
                              onClick={() => setOpen(false)}
                              className="line-clamp-1 text-sm font-medium text-brown hover:text-terracotta"
                            >
                              {item.title}
                            </Link>
                            <button
                              type="button"
                              onClick={() => void removeCartItem(item._id)}
                              className="text-brown-soft hover:text-[#9E4747]"
                              aria-label={`Remove ${item.title}`}
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </div>
                          <p className="mt-0.5 text-xs text-brown-muted">
                            {getCanvasVariantLabel(item.slug, item.variantLabel)} · Canvas art
                          </p>
                          {item.customConfig && (
                            <p className="mt-1 rounded-[2px] bg-ivory px-2 py-1 text-[11px] text-brown-muted">
                              {item.customConfig.frameDesign} · {item.customConfig.material} ·{' '}
                              {item.customConfig.matOption}
                            </p>
                          )}
                          <div className="mt-3 flex items-center justify-between">
                            <div className="inline-flex items-center rounded-[2px] border border-border">
                              <button
                                type="button"
                                onClick={() =>
                                  item.quantity > 1
                                    ? void updateCartItem(item._id, item.quantity - 1)
                                    : void removeCartItem(item._id)
                                }
                                className="flex h-7 w-7 items-center justify-center text-brown hover:bg-champagne/40"
                                aria-label="Decrease quantity"
                              >
                                <Minus className="h-3 w-3" />
                              </button>
                              <span className="w-7 text-center text-xs font-medium tabular-nums">
                                {item.quantity}
                              </span>
                              <button
                                type="button"
                                onClick={() => void updateCartItem(item._id, item.quantity + 1)}
                                disabled={item.quantity >= item.availableStock}
                                className="flex h-7 w-7 items-center justify-center text-brown hover:bg-champagne/40 disabled:opacity-40"
                                aria-label="Increase quantity"
                              >
                                <Plus className="h-3 w-3" />
                              </button>
                            </div>
                            <span className="text-sm font-semibold tabular-nums text-brown">
                              {formatINR(item.lineTotal)}
                            </span>
                          </div>
                        </div>
                      </motion.div>
                    ))}
                  </AnimatePresence>
                </div>
              )}
            </div>

            {cart.items.length > 0 && (
              <div className="safe-pb border-t border-border bg-white p-6">
                <FreeShippingProgress
                  subtotal={cart.pricing.subtotal}
                  discountTotal={cart.pricing.discountTotal}
                  shippingFee={cart.pricing.shippingFee}
                  freeShippingThreshold={cart.pricing.freeShippingThreshold}
                  hasPhysicalItems={cart.hasPhysicalItems}
                />
                <div className="space-y-1.5 text-sm">
                  <div className="flex justify-between text-brown-muted">
                    <span>Subtotal</span>
                    <span className="tabular-nums">{formatINR(cart.pricing.subtotal)}</span>
                  </div>
                  {cart.pricing.discountTotal > 0 && (
                    <div className="flex justify-between text-terracotta">
                      <span>Coupon ({cart.appliedCouponCode})</span>
                      <span className="tabular-nums">-{formatINR(cart.pricing.discountTotal)}</span>
                    </div>
                  )}
                  <div className="flex justify-between text-brown-muted">
                    <span>Estimated Shipping</span>
                    <span className="tabular-nums">
                      {cart.pricing.shippingFee === 0
                        ? 'Complimentary'
                        : formatINR(cart.pricing.shippingFee)}
                    </span>
                  </div>
                  <div className="flex justify-between border-t border-border pt-2.5 text-base font-semibold text-brown">
                    <span>Estimated Total (incl. GST)</span>
                    <span className="tabular-nums">{formatINR(cart.pricing.grandTotal)}</span>
                  </div>
                </div>

                <div className="mt-5 grid grid-cols-2 gap-3">
                  <Link href="/cart" onClick={() => setOpen(false)}>
                    <Button variant="outline" className="w-full">
                      View Bag
                    </Button>
                  </Link>
                  <Link href="/checkout" onClick={() => setOpen(false)}>
                    <Button className="w-full">
                      Checkout <ArrowRight className="h-4 w-4" />
                    </Button>
                  </Link>
                </div>
              </div>
            )}
          </motion.aside>
        </>
      )}
    </AnimatePresence>
  );
}
