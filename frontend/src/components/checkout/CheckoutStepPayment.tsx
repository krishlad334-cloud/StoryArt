'use client';

import React from 'react';
import { CreditCard, Lock, Truck } from 'lucide-react';
import { Badge, Button } from '@/components/ui/primitives';

interface Props {
  paymentMethod: 'razorpay' | 'cod';
  onPaymentMethodChange: (method: 'razorpay' | 'cod') => void;
  codEligible: boolean;
  hasExistingOrder: boolean;
  placingOrder: boolean;
  onBack: () => void;
  onPlaceOrder: () => void;
}

export function CheckoutStepPayment({
  paymentMethod,
  onPaymentMethodChange,
  codEligible,
  hasExistingOrder,
  placingOrder,
  onBack,
  onPlaceOrder,
}: Props) {
  return (
    <div className="rounded-[4px] border border-border bg-white p-6 shadow-card">
      <h2 className="flex items-center gap-2 font-serif text-2xl font-medium text-brown">
        <CreditCard className="h-5 w-5 text-terracotta" /> Payment Method
      </h2>

      <div className="mt-5 space-y-3">
        <button
          type="button"
          onClick={() => onPaymentMethodChange('razorpay')}
          className={`flex w-full items-start justify-between rounded-[3px] border p-4 text-left ${
            paymentMethod === 'razorpay'
              ? 'border-brown bg-champagne/35'
              : 'border-border hover:border-brown/50'
          }`}
        >
          <div>
            <div className="text-sm font-semibold text-brown">Online Payment via Razorpay</div>
            <p className="mt-1 text-xs text-brown-muted">
              UPI (GPay, PhonePe, Paytm), Credit &amp; Debit Cards, Net Banking &amp; Wallets
            </p>
          </div>
          <Badge variant="sage">Instant Verification</Badge>
        </button>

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
                ? 'Available for physical framed artworks across India.'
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
          <Button variant="outline" onClick={onBack}>
            Back
          </Button>
        )}
        <Button onClick={onPlaceOrder} disabled={placingOrder} size="lg" className="flex-1">
          {placingOrder
            ? 'Processing...'
            : paymentMethod === 'cod'
              ? 'Confirm COD Order'
              : 'Proceed to Secure Razorpay Payment'}
        </Button>
      </div>
    </div>
  );
}
