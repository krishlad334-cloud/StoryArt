'use client';

import React, { Suspense, useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { CheckoutConfirmation } from '@/components/checkout/CheckoutConfirmation';
import { CheckoutStepContact } from '@/components/checkout/CheckoutStepContact';
import { CheckoutStepPayment } from '@/components/checkout/CheckoutStepPayment';
import { CheckoutStepShipping } from '@/components/checkout/CheckoutStepShipping';
import { CheckoutSummarySidebar } from '@/components/checkout/CheckoutSummarySidebar';
import { AddressFormState, EMPTY_ADDRESS } from '@/components/checkout/types';
import { apiFetch } from '@/lib/api';
import { useStoryArtStore } from '@/store/useStore';
import { AddressRecord, OrderRecord } from '@/types';

declare global {
  interface Window {
    Razorpay?: new (options: Record<string, unknown>) => {
      open: () => void;
      on: (
        event: string,
        handler: (response: { error?: { description?: string; reason?: string } }) => void
      ) => void;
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

  const [shippingAddress, setShippingAddress] = useState<AddressFormState>({ ...EMPTY_ADDRESS });
  const [billingSame, setBillingSame] = useState(true);
  const [billingAddress, setBillingAddress] = useState<AddressFormState>({ ...EMPTY_ADDRESS });

  const [shippingMethod, setShippingMethod] = useState<'standard' | 'express'>('standard');
  const [paymentMethod, setPaymentMethod] = useState<'razorpay' | 'cod'>('razorpay');

  const [placingOrder, setPlacingOrder] = useState(false);
  const [createdOrder, setCreatedOrder] = useState<OrderRecord | null>(null);
  const [gatewayPendingConfig, setGatewayPendingConfig] = useState<string | null>(null);
  const [confirmedOrder, setConfirmedOrder] = useState<OrderRecord | null>(null);
  const checkoutIdempotencyKey = useRef<string | null>(null);

  const getCheckoutIdempotencyKey = (): string => {
    if (checkoutIdempotencyKey.current) return checkoutIdempotencyKey.current;

    let key: string | null = null;
    try {
      key = window.sessionStorage.getItem('story_art_checkout_idempotency_key');
    } catch {
      key = null;
    }

    if (!key) {
      key = window.crypto.randomUUID();
      try {
        window.sessionStorage.setItem('story_art_checkout_idempotency_key', key);
      } catch {
        // Keep the key in memory when session storage is unavailable.
      }
    }

    checkoutIdempotencyKey.current = key;
    return key;
  };

  const clearCheckoutIdempotencyKey = (): void => {
    checkoutIdempotencyKey.current = null;
    try {
      window.sessionStorage.removeItem('story_art_checkout_idempotency_key');
    } catch {
      // The completed checkout no longer needs a persistent retry key.
    }
  };

  useEffect(() => {
    if (!user) return;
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
  }, [user]);

  useEffect(() => {
    if (!auctionOrderId) return;
    apiFetch<OrderRecord>(`/orders/${auctionOrderId}`)
      .then((res) => {
        setCreatedOrder(res.data);
        setStep(3);
      })
      .catch(() => undefined);
  }, [auctionOrderId]);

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
      theme: { color: '#183D34' },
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
          clearCheckoutIdempotencyKey();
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
      modal: {
        ondismiss: () => {
          pushToast({
            title: 'Payment cancelled',
            description: 'Your order is still pending. You can reopen secure checkout to try again.',
            variant: 'default',
          });
        },
      },
    });
    rzp.on('payment.failed', (response) => {
      pushToast({
        title: 'Payment failed',
        description:
          response.error?.description ||
          response.error?.reason ||
          'The payment was not completed. Please try another supported method.',
        variant: 'error',
      });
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

      const orderRes = await apiFetch<OrderRecord>('/orders', {
        method: 'POST',
        body: JSON.stringify({
          guestEmail: guestEmail || user?.email,
          guestPhone: guestPhone || shippingAddress.phone || user?.mobile,
          idempotencyKey: getCheckoutIdempotencyKey(),
          shippingAddress:
            cart.hasPhysicalItems || shippingAddress.line1 ? normalizedShipping : undefined,
          billingAddress:
            cart.hasPhysicalItems || shippingAddress.line1 ? normalizedBilling : undefined,
          shippingMethod: cart.hasPhysicalItems ? shippingMethod : 'digital_instant',
          paymentMethod,
          couponCode: cart.appliedCouponCode || undefined,
        }),
      });

      const order = orderRes.data;
      setCreatedOrder(order);

      if (paymentMethod === 'cod') {
        setConfirmedOrder(order);
        clearCheckoutIdempotencyKey();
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
    return (
      <CheckoutConfirmation
        order={confirmedOrder || createdOrder!}
        gatewayPendingConfig={gatewayPendingConfig}
      />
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
            <CheckoutStepContact
              user={user}
              guestEmail={guestEmail}
              guestPhone={guestPhone}
              onGuestEmailChange={setGuestEmail}
              onGuestPhoneChange={setGuestPhone}
              onContinue={() => setStep(2)}
            />
          )}

          {step === 2 && (
            <CheckoutStepShipping
              hasPhysicalItems={cart.hasPhysicalItems}
              subtotal={cart.pricing.subtotal}
              savedAddresses={savedAddresses}
              defaultEmail={user?.email || guestEmail}
              shippingAddress={shippingAddress}
              onShippingAddressChange={setShippingAddress}
              billingSame={billingSame}
              onBillingSameChange={setBillingSame}
              billingAddress={billingAddress}
              onBillingAddressChange={setBillingAddress}
              shippingMethod={shippingMethod}
              onShippingMethodChange={setShippingMethod}
              onBack={() => setStep(1)}
              onContinue={() => setStep(3)}
            />
          )}

          {step === 3 && (
            <CheckoutStepPayment
              paymentMethod={paymentMethod}
              onPaymentMethodChange={setPaymentMethod}
              codEligible={cart.codEligible}
              hasExistingOrder={Boolean(createdOrder)}
              placingOrder={placingOrder}
              onBack={() => setStep(2)}
              onPlaceOrder={handlePlaceOrder}
            />
          )}
        </div>

        <CheckoutSummarySidebar
          createdOrder={createdOrder}
          cart={cart}
          shippingMethod={shippingMethod}
        />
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
