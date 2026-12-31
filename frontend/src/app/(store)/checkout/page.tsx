'use client';

import React, { Suspense, useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import {
  CheckoutConfirmation,
  VerifiedPaymentSummary,
} from '@/components/checkout/CheckoutConfirmation';
import { CheckoutStepContact } from '@/components/checkout/CheckoutStepContact';
import {
  buildPaymentSubLabel,
  CheckoutStepPayment,
  INITIAL_PAYMENT_SELECTION,
  PaymentSelectionState,
  PreferredOnlineChannel,
} from '@/components/checkout/CheckoutStepPayment';
import { CheckoutStepShipping } from '@/components/checkout/CheckoutStepShipping';
import { CheckoutSummarySidebar } from '@/components/checkout/CheckoutSummarySidebar';
import { AddressFormState, EMPTY_ADDRESS } from '@/components/checkout/types';
import { StoryArtLoader } from '@/components/ui/StoryArtLoader';
import {
  isValidIndianPinCode,
  normalizeIndianCityName,
  normalizeIndianStateName,
} from '@/data/indiaLocations';
import { apiFetch } from '@/lib/api';
import { trackBeginCheckout, trackPurchase } from '@/lib/analytics';
import { fetchPublicStoreSettings } from '@/lib/storeSettingsClient';
import { formatINR } from '@/lib/utils';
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

let razorpayScriptPromise: Promise<boolean> | null = null;

function loadRazorpayScript(): Promise<boolean> {
  if (typeof window === 'undefined') return Promise.resolve(false);
  if (window.Razorpay) return Promise.resolve(true);
  if (razorpayScriptPromise) return razorpayScriptPromise;

  razorpayScriptPromise = new Promise((resolve) => {
    const existing = document.querySelector<HTMLScriptElement>(
      'script[src="https://checkout.razorpay.com/v1/checkout.js"]'
    );
    if (existing) {
      existing.addEventListener('load', () => resolve(Boolean(window.Razorpay)), { once: true });
      existing.addEventListener(
        'error',
        () => {
          razorpayScriptPromise = null;
          resolve(false);
        },
        { once: true }
      );
      return;
    }

    const script = document.createElement('script');
    script.src = 'https://checkout.razorpay.com/v1/checkout.js';
    script.async = true;
    script.onload = () => resolve(Boolean(window.Razorpay));
    script.onerror = () => {
      razorpayScriptPromise = null;
      resolve(false);
    };
    document.body.appendChild(script);
  });

  return razorpayScriptPromise;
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
  const [storefrontPricing, setStorefrontPricing] = useState({
    freeShippingThreshold: 2999,
    defaultShippingFee: 199,
    codMaxOrderAmount: 0,
  });
  const [gatewayConfig, setGatewayConfig] = useState<{
    configured: boolean;
    mode: 'live' | 'test' | 'unconfigured';
  } | null>(null);
  const [paymentSel, setPaymentSel] = useState<PaymentSelectionState>(INITIAL_PAYMENT_SELECTION);

  const [placingOrder, setPlacingOrder] = useState(false);
  const [awaitingApprovalMsg, setAwaitingApprovalMsg] = useState<string | null>(null);
  const [verifyingPayment, setVerifyingPayment] = useState(false);
  const [paymentFailure, setPaymentFailure] = useState<{ message: string; code?: string } | null>(
    null
  );
  const [createdOrder, setCreatedOrder] = useState<OrderRecord | null>(null);
  const [gatewayPendingConfig, setGatewayPendingConfig] = useState<string | null>(null);
  const [confirmedOrder, setConfirmedOrder] = useState<OrderRecord | null>(null);
  const [paymentDetails, setPaymentDetails] = useState<VerifiedPaymentSummary | null>(null);
  const checkoutIdempotencyKey = useRef<string | null>(null);

  const updatePaymentSelection = (patch: Partial<PaymentSelectionState>) => {
    setPaymentSel((prev) => ({ ...prev, ...patch }));
  };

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
          const normalizedState = normalizeIndianStateName(def.state);
          const normalizedCity = normalizeIndianCityName(normalizedState, def.city);
          setShippingAddress({
            fullName: def.fullName,
            phone: def.phone,
            email: user.email,
            line1: def.line1,
            line2: def.line2 || '',
            city: normalizedCity,
            state: normalizedState,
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
    Promise.allSettled([
      fetchPublicStoreSettings(),
      apiFetch<{ configured: boolean; mode: 'live' | 'test' | 'unconfigured' }>('/payments/config'),
    ]).then(([settingsRes, gatewayRes]) => {
      if (settingsRes.status === 'fulfilled') {
        setStorefrontPricing({
          freeShippingThreshold: settingsRes.value.freeShippingThreshold,
          defaultShippingFee: settingsRes.value.defaultShippingFee,
          codMaxOrderAmount: settingsRes.value.codMaxOrderAmount,
        });
      }
      if (gatewayRes.status === 'fulfilled' && gatewayRes.value.data) {
        setGatewayConfig(gatewayRes.value.data);
      }
    });
  }, []);

  useEffect(() => {
    // Preload Razorpay Checkout script once customer reaches Shipping or Payment step
    if (step >= 2 && gatewayConfig?.configured !== false) {
      void loadRazorpayScript();
    }
  }, [step, gatewayConfig?.configured]);

  useEffect(() => {
    if (step === 3) {
      const items = createdOrder?.items || cart.items;
      const count = items.reduce((sum, i) => sum + i.quantity, 0);
      trackBeginCheckout(
        createdOrder ? createdOrder.pricing.grandTotal : cart.pricing.grandTotal,
        count
      );
    }
  }, [step, createdOrder, cart.items, cart.pricing.grandTotal]);

  useEffect(() => {
    if (!cart.codEligible && paymentSel.paymentMethod === 'cod') {
      setPaymentSel((prev) => ({ ...prev, paymentMethod: 'razorpay' }));
    }
  }, [cart.codEligible, paymentSel.paymentMethod]);

  const buildRazorpayConfig = (channel: PreferredOnlineChannel) => {
    if (channel === 'all') {
      return {
        display: {
          blocks: {
            upi_preferred: {
              name: 'Google Pay (GPay) & UPI',
              instruments: [{ method: 'upi' }],
            },
            cards_and_banks: {
              name: 'Cards, NetBanking & Wallets',
              instruments: [{ method: 'card' }, { method: 'netbanking' }, { method: 'wallet' }],
            },
          },
          sequence: ['block.upi_preferred', 'block.cards_and_banks'],
          preferences: { show_default_blocks: true },
        },
      };
    }

    const blockMap: Record<Exclude<PreferredOnlineChannel, 'all'>, { name: string; method: string }> =
      {
        upi: { name: 'Google Pay (GPay) & UPI', method: 'upi' },
        card: { name: 'Credit & Debit Cards', method: 'card' },
        netbanking: { name: 'Indian Net Banking', method: 'netbanking' },
        wallet: { name: 'Wallets', method: 'wallet' },
      };

    const chosen = blockMap[channel];

    return {
      display: {
        blocks: {
          selected_channel: {
            name: chosen.name,
            instruments: [{ method: chosen.method }],
          },
        },
        sequence: ['block.selected_channel'],
        preferences: { show_default_blocks: true },
      },
    };
  };

  const formatIndianPhoneForGateway = (rawPhone?: string): string | undefined => {
    if (!rawPhone) return undefined;
    const digits = rawPhone.replace(/\D/g, '');
    if (digits.length >= 10) {
      return digits.slice(-10);
    }
    return digits || undefined;
  };

  const recordGatewayFailure = async (params: {
    orderId: string;
    gatewayOrderId?: string;
    reason?: string;
    code?: string;
    cancelledByCustomer?: boolean;
  }) => {
    try {
      await apiFetch('/payments/failure', {
        method: 'POST',
        body: JSON.stringify(params),
      });
    } catch {
      // Preserve UI error feedback cleanly
    }
  };

  const displayedShippingFee =
    shippingMethod === 'express' && cart.hasPhysicalItems && !createdOrder
      ? 399
      : cart.pricing.shippingFee;
  const totalPayableInr = createdOrder
    ? createdOrder.pricing.grandTotal
    : Math.max(0, cart.pricing.grandTotal - cart.pricing.shippingFee + displayedShippingFee);

  const initiateOnlinePayment = async (order: OrderRecord) => {
    setPaymentFailure(null);
    setAwaitingApprovalMsg(null);
    const paymentSubLabel = buildPaymentSubLabel(paymentSel);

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
      body: JSON.stringify({
        orderId: order._id,
        preferredChannel: paymentSel.preferredChannel,
        paymentSubLabel,
      }),
    });

    if (!payRes.data.gatewayConfigured || !payRes.data.gatewayOrderId) {
      setGatewayPendingConfig(
        payRes.data.message ||
          'Razorpay credentials are not configured yet on this server. Order is saved as Pending Payment.'
      );
      setPaymentDetails({ paymentMethod: paymentSubLabel });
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

    if (paymentSel.preferredChannel === 'upi' && !paymentSel.useUpiQr && paymentSel.upiId.trim()) {
      setAwaitingApprovalMsg(
        `Approve the collect request for ${formatINR(order.pricing.grandTotal)} in your ${
          paymentSel.upiApp === 'gpay' ? 'Google Pay (GPay)' : 'UPI'
        } app (${paymentSel.upiId.trim()}) inside the Razorpay window.`
      );
    }

    const prefillPayload: Record<string, unknown> = {
      name:
        paymentSel.preferredChannel === 'card' && paymentSel.cardName.trim()
          ? paymentSel.cardName.trim()
          : shippingAddress.fullName || user?.name,
      email: guestEmail || user?.email,
      contact: formatIndianPhoneForGateway(shippingAddress.phone || guestPhone || user?.mobile),
    };

    if (paymentSel.preferredChannel === 'upi') {
      prefillPayload.method = 'upi';
      if (!paymentSel.useUpiQr && paymentSel.upiId.trim()) {
        prefillPayload.vpa = paymentSel.upiId.trim().toLowerCase();
      }
    } else if (paymentSel.preferredChannel === 'card') {
      prefillPayload.method = 'card';
    } else if (paymentSel.preferredChannel === 'netbanking') {
      prefillPayload.method = 'netbanking';
      prefillPayload.bank = paymentSel.bankCode;
    } else if (paymentSel.preferredChannel === 'wallet') {
      prefillPayload.method = 'wallet';
      prefillPayload.wallet = paymentSel.walletCode;
    }

    const brandLogoUrl =
      typeof window !== 'undefined' && window.location.protocol === 'https:'
        ? `${window.location.origin}/images/brand/storyart-mark.png`
        : undefined;

    const rzp = new window.Razorpay({
      key: payRes.data.keyId,
      amount: payRes.data.amountPaise,
      currency: payRes.data.currency || 'INR',
      name: 'STORY ART',
      description: `Order ${order.orderNumber} · Every Frame Tells a Story`,
      ...(brandLogoUrl ? { image: brandLogoUrl } : {}),
      order_id: payRes.data.gatewayOrderId,
      prefill: prefillPayload,
      config: buildRazorpayConfig(paymentSel.preferredChannel),
      retry: { enabled: true, max_count: 3 },
      notes: {
        order_number: order.orderNumber,
        preferred_channel: paymentSel.preferredChannel,
      },
      theme: { color: '#183D34', backdrop_color: 'rgba(24, 61, 52, 0.42)' },
      handler: async (response: {
        razorpay_order_id: string;
        razorpay_payment_id: string;
        razorpay_signature: string;
      }) => {
        setAwaitingApprovalMsg(null);
        setVerifyingPayment(true);
        try {
          const verified = await apiFetch<{
            order: OrderRecord;
            payment?: {
              gatewayPaymentId?: string;
              gatewayOrderId?: string;
              upiVpa?: string;
              upiReferenceNumber?: string;
              paymentSubMethod?: string;
              paymentMethod?: string;
            };
          }>('/payments/verify', {
            method: 'POST',
            body: JSON.stringify({
              orderId: order._id,
              ...response,
              preferredChannel: paymentSel.preferredChannel,
              paymentSubLabel,
            }),
          });
          setConfirmedOrder(verified.data.order);
          trackPurchase({
            transactionId: verified.data.order.orderNumber,
            valueInr: verified.data.order.pricing.grandTotal,
            taxInr: verified.data.order.pricing.taxTotal,
            shippingInr: verified.data.order.pricing.shippingFee,
            coupon: verified.data.order.pricing.couponCode,
          });
          setPaymentDetails({
            gatewayPaymentId:
              verified.data.payment?.gatewayPaymentId || response.razorpay_payment_id,
            gatewayOrderId: verified.data.payment?.gatewayOrderId || response.razorpay_order_id,
            upiVpa: verified.data.payment?.upiVpa,
            upiReferenceNumber: verified.data.payment?.upiReferenceNumber,
            paymentSubMethod: verified.data.payment?.paymentSubMethod,
            paymentMethod: verified.data.payment?.paymentMethod || paymentSubLabel,
          });
          setPaymentFailure(null);
          clearCheckoutIdempotencyKey();
          setStep(4);
          await fetchCart();
          pushToast({ title: 'Payment verified & order confirmed!', variant: 'success' });
        } catch (err) {
          const msg =
            err instanceof Error
              ? err.message
              : 'Payment signature could not be verified. Please contact support or retry.';
          setPaymentFailure({ message: msg });
          pushToast({
            title: 'Payment verification failed',
            description: msg,
            variant: 'error',
          });
        } finally {
          setVerifyingPayment(false);
        }
      },
      modal: {
        confirm_close: true,
        escape: false,
        backdropclose: false,
        ondismiss: () => {
          setAwaitingApprovalMsg(null);
          void recordGatewayFailure({
            orderId: order._id,
            gatewayOrderId: payRes.data.gatewayOrderId,
            reason: 'Payment window closed before completion',
            cancelledByCustomer: true,
          });
          setPaymentFailure({
            message: `Checkout closed before payment finished for order ${order.orderNumber}.`,
          });
          pushToast({
            title: 'Payment cancelled',
            description: 'Your order is still pending. You can reopen secure checkout to try again.',
            variant: 'default',
          });
        },
      },
    });
    rzp.on('payment.failed', (response) => {
      setAwaitingApprovalMsg(null);
      const description =
        response.error?.description ||
        response.error?.reason ||
        'The payment was declined or timed out. Try approving in Google Pay / UPI or choose another method.';
      void recordGatewayFailure({
        orderId: order._id,
        gatewayOrderId: payRes.data.gatewayOrderId,
        reason: description,
      });
      setPaymentFailure({ message: description });
      pushToast({
        title: 'Payment failed',
        description,
        variant: 'error',
      });
    });
    rzp.open();
  };

  const handlePlaceOrder = async () => {
    if (createdOrder && createdOrder.paymentStatus !== 'paid') {
      if (cart.hasPhysicalItems) {
      if (!shippingAddress.state.trim() || !shippingAddress.city.trim()) {
        pushToast({
          title: 'Delivery location required',
          description: 'Please select your State and City before placing the order.',
          variant: 'error',
        });
        setStep(2);
        return;
      }
      if (!isValidIndianPinCode(shippingAddress.postalCode)) {
        pushToast({
          title: 'Mandatory PIN Code required',
          description: 'Please enter a valid 6-digit Indian PIN code.',
          variant: 'error',
        });
        setStep(2);
        return;
      }
      if (!billingSame && !isValidIndianPinCode(billingAddress.postalCode)) {
        pushToast({
          title: 'Billing PIN Code required',
          description: 'Please enter a valid 6-digit PIN code for your billing address.',
          variant: 'error',
        });
        setStep(2);
        return;
      }
    }

    setPlacingOrder(true);
      try {
        await initiateOnlinePayment(createdOrder);
      } finally {
        setPlacingOrder(false);
      }
      return;
    }

    if (cart.hasPhysicalItems) {
      if (!shippingAddress.state.trim() || !shippingAddress.city.trim()) {
        pushToast({
          title: 'Delivery location required',
          description: 'Please select your State and City before placing the order.',
          variant: 'error',
        });
        setStep(2);
        return;
      }
      if (!isValidIndianPinCode(shippingAddress.postalCode)) {
        pushToast({
          title: 'Mandatory PIN Code required',
          description: 'Please enter a valid 6-digit Indian PIN code.',
          variant: 'error',
        });
        setStep(2);
        return;
      }
      if (!billingSame && !isValidIndianPinCode(billingAddress.postalCode)) {
        pushToast({
          title: 'Billing PIN Code required',
          description: 'Please enter a valid 6-digit PIN code for your billing address.',
          variant: 'error',
        });
        setStep(2);
        return;
      }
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
          paymentMethod: paymentSel.paymentMethod,
          couponCode: cart.appliedCouponCode || undefined,
        }),
      });

      const order = orderRes.data;
      setCreatedOrder(order);

      if (paymentSel.paymentMethod === 'cod') {
        setConfirmedOrder(order);
        trackPurchase({
          transactionId: order.orderNumber,
          valueInr: order.pricing.grandTotal,
          taxInr: order.pricing.taxTotal,
          shippingInr: order.pricing.shippingFee,
          coupon: order.pricing.couponCode,
        });
        setPaymentDetails({ paymentMethod: 'Cash on Delivery (COD)' });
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
        paymentDetails={paymentDetails}
      />
    );
  }

  return (
    <div className="gallery-container py-8 sm:py-14">
      <div className="border-b border-border pb-5 sm:pb-6">
        <p className="text-xs font-semibold uppercase tracking-[0.25em] text-terracotta">
          Secure Checkout
        </p>
        <h1 className="mt-1 font-serif text-3xl font-medium text-brown sm:text-4xl">
          Complete Your Order
        </h1>

        <div className="mt-4 grid grid-cols-3 gap-1.5 text-[11px] sm:mt-5 sm:flex sm:flex-wrap sm:gap-3 sm:text-xs">
          {[
            { num: 1, label: '1. Collector Info', shortLabel: '1. Info' },
            { num: 2, label: '2. Delivery & Shipping', shortLabel: '2. Delivery' },
            { num: 3, label: '3. Payment & Review', shortLabel: '3. Payment' },
          ].map((s) => (
            <button
              key={s.num}
              type="button"
              onClick={() => !createdOrder && setStep(s.num as 1 | 2 | 3)}
              className={`rounded-[3px] border px-2 py-2.5 text-center font-medium sm:px-3.5 sm:py-2 sm:text-left ${
                step === s.num
                  ? 'border-brown bg-brown text-white'
                  : 'border-border bg-white text-brown-muted'
              }`}
            >
              <span className="sm:hidden">{s.shortLabel}</span>
              <span className="hidden sm:inline">{s.label}</span>
            </button>
          ))}
        </div>

        {/* Upfront Mobile Bag Summary Strip */}
        <div className="mt-4 flex items-center justify-between rounded-[3px] border border-border bg-champagne/40 px-3.5 py-2.5 text-xs lg:hidden">
          <span className="text-brown-muted">
            Bag Total ({(createdOrder?.items || cart.items).reduce((sum, i) => sum + i.quantity, 0)}{' '}
            item
            {(createdOrder?.items || cart.items).reduce((sum, i) => sum + i.quantity, 0) === 1
              ? ''
              : 's'}
            )
          </span>
          <span className="font-serif text-base font-semibold tabular-nums text-brown">
            {formatINR(totalPayableInr)}
          </span>
        </div>
      </div>

      <div className="mt-6 grid grid-cols-1 gap-6 sm:mt-8 sm:gap-8 lg:grid-cols-12">
        <div className="min-w-0 space-y-6 lg:col-span-7">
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
              freeShippingThreshold={storefrontPricing.freeShippingThreshold}
              defaultShippingFee={storefrontPricing.defaultShippingFee}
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
              selection={paymentSel}
              onSelectionChange={updatePaymentSelection}
              totalPayableInr={totalPayableInr}
              shippingSummary={
                createdOrder?.shippingAddressSnapshot || {
                  fullName: shippingAddress.fullName,
                  line1: shippingAddress.line1,
                  city: shippingAddress.city,
                  postalCode: shippingAddress.postalCode,
                  phone: shippingAddress.phone,
                }
              }
              hasPhysicalItems={
                createdOrder
                  ? Boolean(
                      createdOrder.shippingAddressSnapshot || createdOrder.orderType !== 'digital'
                    )
                  : cart.hasPhysicalItems
              }
              codEligible={
                createdOrder
                  ? createdOrder.paymentMethod === 'cod'
                  : cart.codEligible &&
                    (storefrontPricing.codMaxOrderAmount <= 0 ||
                      totalPayableInr <= storefrontPricing.codMaxOrderAmount)
              }
              codUnavailableReason={
                !cart.codEligible
                  ? 'Unavailable for digital / auction orders'
                  : storefrontPricing.codMaxOrderAmount > 0 &&
                      totalPayableInr > storefrontPricing.codMaxOrderAmount
                    ? `COD available up to ${formatINR(storefrontPricing.codMaxOrderAmount)}`
                    : undefined
              }
              gatewayConfig={gatewayConfig}
              hasExistingOrder={Boolean(createdOrder)}
              existingOrderNumber={createdOrder?.orderNumber}
              paymentFailure={paymentFailure}
              awaitingApprovalMsg={awaitingApprovalMsg}
              verifyingPayment={verifyingPayment}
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
    <Suspense
      fallback={
        <StoryArtLoader
          fullScreen
          label="Preparing Checkout..."
          sublabel="Loading delivery options and Razorpay security"
        />
      }
    >
      <CheckoutContent />
    </Suspense>
  );
}
