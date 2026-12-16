'use client';

import React, { Suspense, useEffect, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import {
  AlertTriangle,
  CheckCircle2,
  CreditCard,
  Lock,
  MapPin,
  ShieldCheck,
  Truck,
} from 'lucide-react';
import { Badge, Button, Input } from '@/components/ui/primitives';
import { apiFetch } from '@/lib/api';
import { formatINR, resolveImageUrl } from '@/lib/utils';
import { useStoryArtStore } from '@/store/useStore';
import { AddressRecord, OrderRecord } from '@/types';

declare global {
  interface Window {
    Razorpay?: new (options: Record<string, unknown>) => {
      open: () => void;
    };
  }
}

function loadRazorpayScript(): Promise<boolean> {
  return new Promise((resolve) => {
    if (typeof window === 'undefined') return resolve(false);
    if (window.Razorpay) return resolve(true);
    const script = document.createElement('script');
    script.src = 'https://checkout.razorpay.com/v1/checkout.js';
    script.onload = () => resolve(true);
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });
}

function CheckoutContent() {
  const searchParams = useSearchParams();
  const auctionOrderId = searchParams.get('orderId');

  const user = useStoryArtStore((s) => s.user);
  const cart = useStoryArtStore((s) => s.cart);
  const fetchCart = useStoryArtStore((s) => s.fetchCart);
  const pushToast = useStoryArtStore((s) => s.pushToast);

  const [step, setStep] = useState<1 | 2 | 3 | 4>(1);
  const [savedAddresses, setSavedAddresses] = useState<AddressRecord[]>([]);
  const [guestEmail, setGuestEmail] = useState('');
  const [guestPhone, setGuestPhone] = useState('');

  const [shippingAddress, setShippingAddress] = useState({
    fullName: '',
    phone: '',
    email: '',
    line1: '',
    line2: '',
    city: '',
    state: '',
    postalCode: '',
    country: 'India',
  });
  const [billingSame, setBillingSame] = useState(true);
  const [billingAddress, setBillingAddress] = useState({ ...shippingAddress });

  const [shippingMethod, setShippingMethod] = useState<'standard' | 'express'>('standard');
  const [paymentMethod, setPaymentMethod] = useState<'razorpay' | 'cod'>('razorpay');

  const [placingOrder, setPlacingOrder] = useState(false);
  const [createdOrder, setCreatedOrder] = useState<OrderRecord | null>(null);
  const [gatewayPendingConfig, setGatewayPendingConfig] = useState<string | null>(null);
  const [confirmedOrder, setConfirmedOrder] = useState<OrderRecord | null>(null);

  useEffect(() => {
    if (user) {
      setGuestEmail(user.email);
      setGuestPhone(user.mobile);
      setShippingAddress((prev) => ({
        ...prev,
        fullName: prev.fullName || user.name,
        phone: prev.phone || user.mobile,
        email: prev.email || user.email,
      }));
      apiFetch<AddressRecord[]>('/addresses')
        .then((res) => {
          setSavedAddresses(res.data);
          const def = res.data.find((a) => a.isDefaultShipping) || res.data[0];
          if (def) {
            setShippingAddress({
              fullName: def.fullName,
              phone: def.phone,
              email: user.email,
              line1: def.line1,
              line2: def.line2 || '',
              city: def.city,
              state: def.state,
              postalCode: def.postalCode,
              country: def.country || 'India',
            });
          }
        })
        .catch(() => undefined);
    }
  }, [user]);

  // If settling an Auction Order directly
  useEffect(() => {
    if (!auctionOrderId) return;
    apiFetch<OrderRecord>(`/orders/${auctionOrderId}`)
      .then((res) => {
        setCreatedOrder(res.data);
        setStep(3);
      })
      .catch(() => undefined);
  }, [auctionOrderId]);

  // Enforce no COD if digital items exist
  useEffect(() => {
    if (!cart.codEligible && paymentMethod === 'cod') {
      setPaymentMethod('razorpay');
    }
  }, [cart.codEligible, paymentMethod]);

  const initiateOnlinePayment = async (order: OrderRecord) => {
    const payRes = await apiFetch<{
      gatewayConfigured: boolean;
      gatewayStatus?: string;
      gatewayOrderId?: string;
      amountPaise?: number;
      currency?: string;
      keyId?: string;
      message?: string;
    }>('/payments/create', {
      method: 'POST',
      body: JSON.stringify({ orderId: order._id }),
    });

    if (!payRes.data.gatewayConfigured || !payRes.data.gatewayOrderId) {
      setGatewayPendingConfig(
        payRes.data.message ||
          'Razorpay credentials are not configured yet on this server. Order is saved as Pending Payment.'
      );
      setCreatedOrder(order);
      setStep(4);
      return;
    }

    const loaded = await loadRazorpayScript();
    if (!loaded || !window.Razorpay) {
      pushToast({
        title: 'Unable to load Razorpay Checkout SDK',
        description: 'Please check your network or try again.',
        variant: 'error',
      });
      return;
    }

    const rzp = new window.Razorpay({
      key: payRes.data.keyId,
      amount: payRes.data.amountPaise,
      currency: payRes.data.currency || 'INR',
      name: 'STORY ART',
      description: `Order ${order.orderNumber}`,
      order_id: payRes.data.gatewayOrderId,
      prefill: {
        name: shippingAddress.fullName || user?.name,
        email: guestEmail || user?.email,
        contact: shippingAddress.phone || user?.mobile,
      },
      theme: { color: '#675548' },
      handler: async (response: {
        razorpay_order_id: string;
        razorpay_payment_id: string;
        razorpay_signature: string;
      }) => {
        try {
          const verified = await apiFetch<{ order: OrderRecord }>('/payments/verify', {
            method: 'POST',
            body: JSON.stringify({
              orderId: order._id,
              ...response,
            }),
          });
          setConfirmedOrder(verified.data.order);
          setStep(4);
          await fetchCart();
          pushToast({ title: 'Payment verified & order confirmed!', variant: 'success' });
        } catch (err) {
          pushToast({
            title: 'Payment verification failed',
            description: err instanceof Error ? err.message : undefined,
            variant: 'error',
          });
        }
      },
    });
    rzp.open();
  };

  const handlePlaceOrder = async () => {
    if (createdOrder && createdOrder.paymentStatus !== 'paid') {
      setPlacingOrder(true);
      try {
        await initiateOnlinePayment(createdOrder);
      } finally {
        setPlacingOrder(false);
      }
      return;
    }

    setPlacingOrder(true);
    setGatewayPendingConfig(null);

    try {
      const normalizedShipping = {
        ...shippingAddress,
        email: shippingAddress.email || guestEmail || user?.email || undefined,
        line2: shippingAddress.line2 || undefined,
      };
      const normalizedBilling = billingSame
        ? normalizedShipping
        : {
            ...billingAddress,
            email: billingAddress.email || guestEmail || user?.email || undefined,
            line2: billingAddress.line2 || undefined,
          };

      const payload = {
        guestEmail: guestEmail || user?.email,
        guestPhone: guestPhone || shippingAddress.phone || user?.mobile,
        shippingAddress:
          cart.hasPhysicalItems || shippingAddress.line1 ? normalizedShipping : undefined,
        billingAddress: cart.hasPhysicalItems || shippingAddress.line1 ? normalizedBilling : undefined,
        shippingMethod: cart.hasPhysicalItems ? shippingMethod : 'digital_instant',
        paymentMethod,
        couponCode: cart.appliedCouponCode || undefined,
      };

      const orderRes = await apiFetch<OrderRecord>('/orders', {
        method: 'POST',
        body: JSON.stringify(payload),
      });

      const order = orderRes.data;
      setCreatedOrder(order);

      if (paymentMethod === 'cod') {
        setConfirmedOrder(order);
        setStep(4);
        await fetchCart();
        pushToast({ title: 'Order placed with Cash on Delivery', variant: 'success' });
        return;
      }

      await initiateOnlinePayment(order);
    } catch (err) {
      pushToast({
        title: 'Checkout error',
        description: err instanceof Error ? err.message : 'Unable to place order',
        variant: 'error',
      });
    } finally {
      setPlacingOrder(false);
    }
  };

  if (step === 4 && (confirmedOrder || createdOrder)) {
    const finalOrder = confirmedOrder || createdOrder!;
    return (
      <div className="gallery-container py-12 sm:py-16">
        <div className="mx-auto max-w-2xl rounded-[4px] border border-border bg-white p-8 shadow-elevated">
          {gatewayPendingConfig ? (
            <div className="flex items-start gap-3 rounded-[4px] border border-terracotta/60 bg-ivory p-4 text-sm text-brown">
              <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-terracotta" />
              <div>
                <p className="font-semibold">
                  Order Created ({finalOrder.orderNumber}) — Razorpay Gateway Pending Configuration
                </p>
                <p className="mt-1 text-xs text-brown-muted">{gatewayPendingConfig}</p>
              </div>
            </div>
          ) : (
            <div className="text-center">
              <CheckCircle2 className="mx-auto h-12 w-12 text-[#5C7A52]" />
              <p className="mt-3 text-xs font-semibold uppercase tracking-[0.25em] text-terracotta">
                Order Confirmed
              </p>
              <h1 className="mt-2 font-serif text-4xl font-medium text-brown">
                Thank You for Collecting With Us
              </h1>
              <p className="mt-2 text-sm text-brown-muted">
                Order Reference: <strong className="text-brown">{finalOrder.orderNumber}</strong>
              </p>
            </div>
          )}

          <div className="mt-8 space-y-3 border-t border-border pt-6 text-sm">
            <div className="flex justify-between">
              <span className="text-brown-muted">Order Number</span>
              <span className="font-semibold text-brown">{finalOrder.orderNumber}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-brown-muted">Payment Method</span>
              <span className="uppercase">{finalOrder.paymentMethod}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-brown-muted">Payment Status</span>
              <Badge variant={finalOrder.paymentStatus === 'paid' ? 'sage' : 'terracotta'}>
                {finalOrder.paymentStatus}
              </Badge>
            </div>
            <div className="flex justify-between">
              <span className="text-brown-muted">Grand Total</span>
              <span className="font-semibold tabular-nums text-brown">
                {formatINR(finalOrder.pricing.grandTotal)}
              </span>
            </div>
          </div>

          <div className="mt-8 flex flex-wrap justify-center gap-3">
            <Link href={`/orders/${finalOrder._id}/track`}>
              <Button>Track Order</Button>
            </Link>
            {finalOrder.digitalFulfillmentStatus === 'released' && (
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

  return (
    <div className="gallery-container py-10 sm:py-14">
      <div className="border-b border-border pb-6">
        <p className="text-xs font-semibold uppercase tracking-[0.25em] text-terracotta">
          Secure Checkout
        </p>
        <h1 className="mt-1 font-serif text-4xl font-medium text-brown">Complete Your Order</h1>

        <div className="mt-5 flex flex-wrap gap-3 text-xs">
          {[
            { num: 1, label: '1. Collector Info' },
            { num: 2, label: '2. Delivery & Shipping' },
            { num: 3, label: '3. Payment & Review' },
          ].map((s) => (
            <button
              key={s.num}
              type="button"
              onClick={() => !createdOrder && setStep(s.num as 1 | 2 | 3)}
              className={`rounded-[3px] border px-3.5 py-2 font-medium ${
                step === s.num
                  ? 'border-brown bg-brown text-white'
                  : 'border-border bg-white text-brown-muted'
              }`}
            >
              {s.label}
            </button>
          ))}
        </div>
      </div>

      <div className="mt-8 grid gap-8 lg:grid-cols-12">
        <div className="space-y-6 lg:col-span-7">
          {step === 1 && (
            <div className="rounded-[4px] border border-border bg-white p-6 shadow-card">
              <h2 className="font-serif text-2xl font-medium text-brown">
                Collector Information
              </h2>
              {user ? (
                <div className="mt-4 rounded-[3px] bg-ivory p-4 text-sm">
                  <p className="font-medium text-brown">Signed in as {user.name}</p>
                  <p className="text-xs text-brown-muted">
                    {user.email} · {user.mobile}
                  </p>
                </div>
              ) : (
                <div className="mt-4 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-[3px] bg-champagne/40 p-3 text-xs">
                    <span>Have a STORY ART collector account?</span>
                    <Link href="/login?redirect=/checkout" className="font-semibold underline">
                      Sign In for Saved Addresses &amp; Digital Downloads
                    </Link>
                  </div>
                  <div className="grid gap-4 sm:grid-cols-2">
                    <div>
                      <label className="mb-1 block text-xs font-medium text-brown">
                        Guest Email *
                      </label>
                      <Input
                        type="email"
                        required
                        value={guestEmail}
                        onChange={(e) => setGuestEmail(e.target.value)}
                        placeholder="collector@example.com"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-medium text-brown">
                        Mobile Number *
                      </label>
                      <Input
                        required
                        value={guestPhone}
                        onChange={(e) => setGuestPhone(e.target.value)}
                        placeholder="+91 98XXXXXXXX"
                      />
                    </div>
                  </div>
                </div>
              )}

              <Button
                onClick={() => setStep(2)}
                disabled={!user && !guestEmail.trim()}
                className="mt-6"
              >
                Continue to Delivery
              </Button>
            </div>
          )}

          {step === 2 && (
            <div className="rounded-[4px] border border-border bg-white p-6 shadow-card">
              <h2 className="flex items-center gap-2 font-serif text-2xl font-medium text-brown">
                <MapPin className="h-5 w-5 text-terracotta" /> Delivery &amp; Shipping Method
              </h2>

              {savedAddresses.length > 0 && (
                <div className="mt-4 space-y-2">
                  <p className="text-xs font-semibold uppercase tracking-wider text-brown-muted">
                    Saved Addresses
                  </p>
                  <div className="grid gap-2.5 sm:grid-cols-2">
                    {savedAddresses.map((addr) => (
                      <button
                        key={addr._id}
                        type="button"
                        onClick={() =>
                          setShippingAddress({
                            fullName: addr.fullName,
                            phone: addr.phone,
                            email: user?.email || guestEmail,
                            line1: addr.line1,
                            line2: addr.line2 || '',
                            city: addr.city,
                            state: addr.state,
                            postalCode: addr.postalCode,
                            country: addr.country || 'India',
                          })
                        }
                        className="rounded-[3px] border border-border bg-ivory/60 p-3 text-left text-xs hover:border-brown"
                      >
                        <div className="font-semibold text-brown">{addr.label}</div>
                        <div className="mt-0.5 text-brown-muted">
                          {addr.fullName}, {addr.line1}, {addr.city} {addr.postalCode}
                        </div>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {cart.hasPhysicalItems && (
                <div className="mt-5 space-y-3">
                  <div className="grid gap-3 sm:grid-cols-2">
                    <Input
                      required
                      placeholder="Full Name *"
                      value={shippingAddress.fullName}
                      onChange={(e) =>
                        setShippingAddress({ ...shippingAddress, fullName: e.target.value })
                      }
                    />
                    <Input
                      required
                      placeholder="Phone Number *"
                      value={shippingAddress.phone}
                      onChange={(e) =>
                        setShippingAddress({ ...shippingAddress, phone: e.target.value })
                      }
                    />
                  </div>
                  <Input
                    required
                    placeholder="Street / House / Gallery Address Line 1 *"
                    value={shippingAddress.line1}
                    onChange={(e) =>
                      setShippingAddress({ ...shippingAddress, line1: e.target.value })
                    }
                  />
                  <Input
                    placeholder="Landmark / Apartment (Optional)"
                    value={shippingAddress.line2}
                    onChange={(e) =>
                      setShippingAddress({ ...shippingAddress, line2: e.target.value })
                    }
                  />
                  <div className="grid gap-3 sm:grid-cols-3">
                    <Input
                      required
                      placeholder="City *"
                      value={shippingAddress.city}
                      onChange={(e) =>
                        setShippingAddress({ ...shippingAddress, city: e.target.value })
                      }
                    />
                    <Input
                      required
                      placeholder="State *"
                      value={shippingAddress.state}
                      onChange={(e) =>
                        setShippingAddress({ ...shippingAddress, state: e.target.value })
                      }
                    />
                    <Input
                      required
                      placeholder="PIN Code *"
                      value={shippingAddress.postalCode}
                      onChange={(e) =>
                        setShippingAddress({ ...shippingAddress, postalCode: e.target.value })
                      }
                    />
                  </div>

                  <label className="flex items-center gap-2 pt-2 text-xs text-brown">
                    <input
                      type="checkbox"
                      checked={billingSame}
                      onChange={(e) => setBillingSame(e.target.checked)}
                      className="accent-brown"
                    />
                    Billing address same as delivery address
                  </label>

                  {!billingSame && (
                    <div className="mt-3 space-y-2 rounded-[3px] border border-border bg-ivory/60 p-4">
                      <p className="text-xs font-semibold uppercase text-brown">Billing Address</p>
                      <Input
                        placeholder="Billing Full Name"
                        value={billingAddress.fullName}
                        onChange={(e) =>
                          setBillingAddress({ ...billingAddress, fullName: e.target.value })
                        }
                      />
                      <Input
                        placeholder="Billing Address Line 1"
                        value={billingAddress.line1}
                        onChange={(e) =>
                          setBillingAddress({ ...billingAddress, line1: e.target.value })
                        }
                      />
                      <div className="grid gap-2 sm:grid-cols-3">
                        <Input
                          placeholder="City"
                          value={billingAddress.city}
                          onChange={(e) =>
                            setBillingAddress({ ...billingAddress, city: e.target.value })
                          }
                        />
                        <Input
                          placeholder="State"
                          value={billingAddress.state}
                          onChange={(e) =>
                            setBillingAddress({ ...billingAddress, state: e.target.value })
                          }
                        />
                        <Input
                          placeholder="PIN Code"
                          value={billingAddress.postalCode}
                          onChange={(e) =>
                            setBillingAddress({ ...billingAddress, postalCode: e.target.value })
                          }
                        />
                      </div>
                    </div>
                  )}

                  <div className="pt-4">
                    <p className="text-xs font-semibold uppercase tracking-wider text-brown">
                      Shipping Method
                    </p>
                    <div className="mt-2.5 grid gap-3 sm:grid-cols-2">
                      <button
                        type="button"
                        onClick={() => setShippingMethod('standard')}
                        className={`flex items-center justify-between rounded-[3px] border p-3.5 text-left text-xs ${
                          shippingMethod === 'standard'
                            ? 'border-brown bg-champagne/40 font-semibold'
                            : 'border-border'
                        }`}
                      >
                        <div>
                          <div className="text-sm text-brown">Insured Standard Courier</div>
                          <div className="text-brown-muted">5–7 business days</div>
                        </div>
                        <span>
                          {cart.pricing.subtotal >= 2999 ? 'Free' : formatINR(199)}
                        </span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setShippingMethod('express')}
                        className={`flex items-center justify-between rounded-[3px] border p-3.5 text-left text-xs ${
                          shippingMethod === 'express'
                            ? 'border-brown bg-champagne/40 font-semibold'
                            : 'border-border'
                        }`}
                      >
                        <div>
                          <div className="text-sm text-brown">Express Air Art Courier</div>
                          <div className="text-brown-muted">2–4 business days</div>
                        </div>
                        <span>{formatINR(399)}</span>
                      </button>
                    </div>
                  </div>
                </div>
              )}

              {!cart.hasPhysicalItems && (
                <div className="mt-4 rounded-[3px] bg-sage/20 p-4 text-xs text-brown">
                  Your cart contains digital artworks only. No physical shipping is needed—files will
                  be released securely after verified payment.
                </div>
              )}

              <div className="mt-6 flex gap-3">
                <Button variant="outline" onClick={() => setStep(1)}>
                  Back
                </Button>
                <Button
                  onClick={() => setStep(3)}
                  disabled={
                    cart.hasPhysicalItems &&
                    (!shippingAddress.fullName ||
                      !shippingAddress.line1 ||
                      !shippingAddress.city ||
                      !shippingAddress.postalCode)
                  }
                >
                  Continue to Payment
                </Button>
              </div>
            </div>
          )}

          {step === 3 && (
            <div className="rounded-[4px] border border-border bg-white p-6 shadow-card">
              <h2 className="flex items-center gap-2 font-serif text-2xl font-medium text-brown">
                <CreditCard className="h-5 w-5 text-terracotta" /> Payment Method
              </h2>

              <div className="mt-5 space-y-3">
                <button
                  type="button"
                  onClick={() => setPaymentMethod('razorpay')}
                  className={`flex w-full items-start justify-between rounded-[3px] border p-4 text-left ${
                    paymentMethod === 'razorpay'
                      ? 'border-brown bg-champagne/35'
                      : 'border-border hover:border-brown/50'
                  }`}
                >
                  <div>
                    <div className="text-sm font-semibold text-brown">
                      Online Payment via Razorpay
                    </div>
                    <p className="mt-1 text-xs text-brown-muted">
                      UPI (GPay, PhonePe, Paytm), Credit &amp; Debit Cards, Net Banking &amp; Wallets
                    </p>
                  </div>
                  <Badge variant="sage">Instant Verification</Badge>
                </button>

                <button
                  type="button"
                  disabled={!cart.codEligible || Boolean(createdOrder)}
                  onClick={() => cart.codEligible && setPaymentMethod('cod')}
                  className={`flex w-full items-start justify-between rounded-[3px] border p-4 text-left disabled:cursor-not-allowed disabled:opacity-50 ${
                    paymentMethod === 'cod'
                      ? 'border-brown bg-champagne/35'
                      : 'border-border hover:border-brown/50'
                  }`}
                >
                  <div>
                    <div className="text-sm font-semibold text-brown">Cash on Delivery (COD)</div>
                    <p className="mt-1 text-xs text-brown-muted">
                      {cart.codEligible
                        ? 'Available for physical framed artworks across India.'
                        : 'Not eligible for digital downloads, mixed orders, or auction wins.'}
                    </p>
                  </div>
                  <Truck className="h-4 w-4 text-brown-muted" />
                </button>
              </div>

              <div className="mt-6 flex items-center gap-2 text-xs text-brown-muted">
                <Lock className="h-3.5 w-3.5 text-sage" />
                All totals, taxes, and payment signatures are cryptographically verified by the
                STORY ART backend.
              </div>

              <div className="mt-6 flex gap-3">
                {!createdOrder && (
                  <Button variant="outline" onClick={() => setStep(2)}>
                    Back
                  </Button>
                )}
                <Button onClick={handlePlaceOrder} disabled={placingOrder} size="lg" className="flex-1">
                  {placingOrder
                    ? 'Processing...'
                    : paymentMethod === 'cod'
                    ? 'Confirm COD Order'
                    : 'Proceed to Secure Razorpay Payment'}
                </Button>
              </div>
            </div>
          )}
        </div>

        {/* Right: Order Summary */}
        <aside className="lg:col-span-5">
          <div className="sticky top-28 rounded-[4px] border border-border bg-white p-6 shadow-card">
            <h2 className="font-serif text-2xl font-medium text-brown">Order Summary</h2>
            <div className="mt-4 max-h-72 space-y-3 overflow-y-auto pr-1">
              {(createdOrder ? createdOrder.items : cart.items).map((item, idx) => (
                <div key={idx} className="flex items-center gap-3 border-b border-border/60 pb-3">
                  <img
                    src={resolveImageUrl(item.image)}
                    alt={item.title}
                    className="h-14 w-12 rounded-[2px] border border-border object-cover"
                  />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium text-brown">{item.title}</p>
                    <p className="text-xs text-brown-muted">
                      {item.variantLabel} × {item.quantity}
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
                <dd className="tabular-nums text-brown">
                  {formatINR(
                    createdOrder ? createdOrder.pricing.subtotal : cart.pricing.subtotal
                  )}
                </dd>
              </div>
              {(createdOrder ? createdOrder.pricing.discountTotal : cart.pricing.discountTotal) >
                0 && (
                <div className="flex justify-between text-[#5C7A52]">
                  <dt>Discount</dt>
                  <dd className="tabular-nums">
                    -
                    {formatINR(
                      createdOrder
                        ? createdOrder.pricing.discountTotal
                        : cart.pricing.discountTotal
                    )}
                  </dd>
                </div>
              )}
              <div className="flex justify-between text-brown-muted">
                <dt>Shipping</dt>
                <dd className="tabular-nums text-brown">
                  {shippingMethod === 'express' && cart.hasPhysicalItems
                    ? formatINR(399)
                    : (createdOrder ? createdOrder.pricing.shippingFee : cart.pricing.shippingFee) ===
                      0
                    ? 'Complimentary'
                    : formatINR(
                        createdOrder ? createdOrder.pricing.shippingFee : cart.pricing.shippingFee
                      )}
                </dd>
              </div>
              <div className="flex justify-between text-brown-muted">
                <dt>GST (12%)</dt>
                <dd className="tabular-nums text-brown">
                  {formatINR(createdOrder ? createdOrder.pricing.taxTotal : cart.pricing.taxTotal)}
                </dd>
              </div>
              <div className="flex justify-between border-t border-border pt-3 text-lg font-semibold text-brown">
                <dt>Total Payable</dt>
                <dd className="tabular-nums">
                  {formatINR(
                    createdOrder
                      ? createdOrder.pricing.grandTotal
                      : cart.pricing.grandTotal +
                          (shippingMethod === 'express' && cart.hasPhysicalItems
                            ? Math.max(0, 399 - cart.pricing.shippingFee)
                            : 0)
                  )}
                </dd>
              </div>
            </dl>

            <div className="mt-5 flex items-center gap-2 text-xs text-brown-muted">
              <ShieldCheck className="h-4 w-4 text-sage" />
              Double-crated corner protection &amp; insured transit guarantee.
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}

export default function CheckoutPage() {
  return (
    <Suspense fallback={<div className="gallery-container py-16">Preparing checkout...</div>}>
      <CheckoutContent />
    </Suspense>
  );
}
