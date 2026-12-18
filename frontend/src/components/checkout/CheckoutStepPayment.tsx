'use client';

import React from 'react';
import {
  AlertCircle,
  Building2,
  CreditCard,
  Lock,
  Smartphone,
  Truck,
  Wallet,
} from 'lucide-react';
import { Badge, Button } from '@/components/ui/primitives';

export type PreferredOnlineChannel = 'all' | 'upi' | 'card' | 'netbanking' | 'wallet';

interface Props {
  paymentMethod: 'razorpay' | 'cod';
  preferredChannel: PreferredOnlineChannel;
  onPaymentMethodChange: (method: 'razorpay' | 'cod') => void;
  onPreferredChannelChange: (channel: PreferredOnlineChannel) => void;
  codEligible: boolean;
  hasExistingOrder: boolean;
  existingOrderNumber?: string;
  paymentFailure?: { message: string; code?: string } | null;
  verifyingPayment?: boolean;
  placingOrder: boolean;
  onBack: () => void;
  onPlaceOrder: () => void;
}

const CHANNEL_OPTIONS: Array<{
  id: PreferredOnlineChannel;
  label: string;
  desc: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  {
    id: 'all',
    label: 'All Razorpay Methods',
    desc: 'Recommended · Full Indian gateway checkout',
    icon: CreditCard,
  },
  {
    id: 'upi',
    label: 'Google Pay (GPay) & UPI',
    desc: 'GPay, PhonePe, Paytm, BHIM & QR',
    icon: Smartphone,
  },
  {
    id: 'card',
    label: 'Credit / Debit Cards',
    desc: 'Visa, Mastercard, RuPay, Amex',
    icon: CreditCard,
  },
  {
    id: 'netbanking',
    label: 'Net Banking',
    desc: 'HDFC, ICICI, SBI, Axis & 50+ banks',
    icon: Building2,
  },
  {
    id: 'wallet',
    label: 'Wallets & Pay Later',
    desc: 'Amazon Pay, PhonePe Wallet, Freecharge',
    icon: Wallet,
  },
];

export function CheckoutStepPayment({
  paymentMethod,
  preferredChannel,
  onPaymentMethodChange,
  onPreferredChannelChange,
  codEligible,
  hasExistingOrder,
  existingOrderNumber,
  paymentFailure,
  verifyingPayment = false,
  placingOrder,
  onBack,
  onPlaceOrder,
}: Props) {
  return (
    <div className="rounded-[4px] border border-border bg-white p-6 shadow-card">
      <h2 className="flex items-center gap-2 font-serif text-2xl font-medium text-brown">
        <CreditCard className="h-5 w-5 text-terracotta" /> Payment Method
      </h2>

      {hasExistingOrder && existingOrderNumber && (
        <div className="mt-4 rounded-[3px] border border-border bg-ivory/70 px-3.5 py-2.5 text-xs text-brown">
          Order Reference <strong className="font-mono">{existingOrderNumber}</strong> has reserved
          your canvas stock. Complete payment below without creating a duplicate order.
        </div>
      )}

      {paymentFailure && (
        <div className="mt-4 flex items-start gap-2.5 rounded-[3px] border border-[#C66B6B]/50 bg-[#F8E4E4] p-3.5 text-xs text-[#8E3535]">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <div>
            <p className="font-semibold">Payment could not be completed</p>
            <p className="mt-0.5">{paymentFailure.message}</p>
            <p className="mt-1 opacity-85">
              You can switch payment channel below or click Retry to reopen Razorpay Checkout.
            </p>
          </div>
        </div>
      )}

      <div className="mt-5 space-y-3">
        <div
          className={`rounded-[3px] border p-4 transition-colors ${
            paymentMethod === 'razorpay'
              ? 'border-brown bg-champagne/25'
              : 'border-border hover:border-brown/50'
          }`}
        >
          <button
            type="button"
            onClick={() => onPaymentMethodChange('razorpay')}
            className="flex w-full items-start justify-between text-left"
          >
            <div>
              <div className="text-sm font-semibold text-brown">Online Payment via Razorpay</div>
              <p className="mt-1 text-xs text-brown-muted">
                Google Pay (GPay), UPI ID / QR, Credit &amp; Debit Cards, Net Banking &amp; Wallets
              </p>
            </div>
            <Badge variant="sage">Instant Verification</Badge>
          </button>

          {paymentMethod === 'razorpay' && (
            <div className="mt-4 grid gap-2 border-t border-border/70 pt-3.5 sm:grid-cols-2">
              {CHANNEL_OPTIONS.map((ch) => {
                const Icon = ch.icon;
                const active = preferredChannel === ch.id;
                return (
                  <button
                    key={ch.id}
                    type="button"
                    onClick={() => onPreferredChannelChange(ch.id)}
                    className={`flex items-start gap-2.5 rounded-[3px] border px-3 py-2 text-left text-xs transition-colors ${
                      active
                        ? 'border-brown bg-white shadow-xs'
                        : 'border-border/80 bg-ivory/40 hover:bg-white'
                    }`}
                  >
                    <Icon
                      className={`mt-0.5 h-4 w-4 shrink-0 ${
                        active ? 'text-terracotta' : 'text-brown-muted'
                      }`}
                    />
                    <div className="min-w-0">
                      <div className="font-semibold text-brown">{ch.label}</div>
                      <div className="text-[11px] text-brown-muted">{ch.desc}</div>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        <button
          type="button"
          disabled={!codEligible || hasExistingOrder}
          onClick={() => codEligible && onPaymentMethodChange('cod')}
          className={`flex w-full items-start justify-between rounded-[3px] border p-4 text-left disabled:cursor-not-allowed disabled:opacity-50 ${
            paymentMethod === 'cod'
              ? 'border-brown bg-champagne/35'
              : 'border-border hover:border-brown/50'
          }`}
        >
          <div>
            <div className="text-sm font-semibold text-brown">Cash on Delivery (COD)</div>
            <p className="mt-1 text-xs text-brown-muted">
              {codEligible
                ? 'Available for physical canvas artworks across India.'
                : 'Not eligible for digital downloads, mixed orders, or auction wins.'}
            </p>
          </div>
          <Truck className="h-4 w-4 text-brown-muted" />
        </button>
      </div>

      <div className="mt-6 flex items-center gap-2 text-xs text-brown-muted">
        <Lock className="h-3.5 w-3.5 text-sage" />
        All totals, taxes, and payment signatures are cryptographically verified by the STORY ART
        backend.
      </div>

      <div className="mt-6 flex gap-3">
        {!hasExistingOrder && (
          <Button variant="outline" onClick={onBack} disabled={placingOrder || verifyingPayment}>
            Back
          </Button>
        )}
        <Button
          onClick={onPlaceOrder}
          disabled={placingOrder || verifyingPayment}
          size="lg"
          className="flex-1"
        >
          {verifyingPayment
            ? 'Verifying Payment Signature...'
            : placingOrder
              ? 'Preparing Secure Checkout...'
              : paymentMethod === 'cod'
                ? 'Confirm COD Order'
                : paymentFailure
                  ? 'Retry Secure Razorpay Payment'
                  : 'Proceed to Secure Razorpay Payment'}
        </Button>
      </div>
    </div>
  );
}
