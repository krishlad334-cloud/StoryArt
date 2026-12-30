'use client';

import React, { useState } from 'react';
import {
  AlertCircle,
  Building2,
  CheckCircle2,
  CreditCard,
  Lock,
  MapPin,
  ShieldCheck,
  Smartphone,
  Truck,
  Wallet,
} from 'lucide-react';
import { GallerySelect } from '@/components/ui/GallerySelect';
import { Badge, Button, Input } from '@/components/ui/primitives';
import { formatINR } from '@/lib/utils';

export type PreferredOnlineChannel = 'upi' | 'card' | 'netbanking' | 'wallet' | 'all';
export type UpiAppOption = 'gpay' | 'phonepe' | 'paytm' | 'other_upi' | 'qr';
export type WalletOption = 'amazonpay' | 'phonepe' | 'freecharge' | 'mobikwik';

export interface PaymentSelectionState {
  paymentMethod: 'razorpay' | 'cod';
  preferredChannel: PreferredOnlineChannel;
  upiApp: UpiAppOption;
  upiId: string;
  useUpiQr: boolean;
  cardNumber: string;
  cardName: string;
  cardExpiry: string;
  cardCvv: string;
  enterCardInPopup: boolean;
  bankCode: string;
  walletCode: WalletOption;
}

export const INITIAL_PAYMENT_SELECTION: PaymentSelectionState = {
  paymentMethod: 'razorpay',
  preferredChannel: 'upi',
  upiApp: 'gpay',
  upiId: '',
  useUpiQr: false,
  cardNumber: '',
  cardName: '',
  cardExpiry: '',
  cardCvv: '',
  enterCardInPopup: true,
  bankCode: 'HDFC',
  walletCode: 'amazonpay',
};

const UPI_APPS: Array<{ id: UpiAppOption; label: string; tag: string; handles: string[] }> = [
  { id: 'gpay', label: 'Google Pay (GPay)', tag: 'Direct Approval', handles: ['@okaxis', '@oksbi', '@okicici', '@okhdfcbank'] },
  { id: 'phonepe', label: 'PhonePe', tag: 'UPI Intent', handles: ['@ybl', '@ibl', '@axl'] },
  { id: 'paytm', label: 'Paytm UPI', tag: 'Instant', handles: ['@paytm'] },
  { id: 'other_upi', label: 'BHIM / Any UPI ID', tag: 'All Banks', handles: ['@upi', '@kotak'] },
];

const POPULAR_BANKS = [
  { code: 'HDFC', name: 'HDFC Bank' },
  { code: 'ICIC', name: 'ICICI Bank' },
  { code: 'SBIN', name: 'State Bank of India' },
  { code: 'UTIB', name: 'Axis Bank' },
  { code: 'KKBK', name: 'Kotak Mahindra' },
  { code: 'YESB', name: 'Yes Bank' },
];

const OTHER_BANKS = [
  { code: 'BARB_R', name: 'Bank of Baroda' },
  { code: 'PUNB_R', name: 'Punjab National Bank' },
  { code: 'CNRB', name: 'Canara Bank' },
  { code: 'INDB', name: 'IndusInd Bank' },
  { code: 'IDFB', name: 'IDFC First Bank' },
  { code: 'FDRL', name: 'Federal Bank' },
];

const WALLET_OPTIONS: Array<{ code: WalletOption; label: string; note: string }> = [
  { code: 'amazonpay', label: 'Amazon Pay', note: 'One-tap Amazon wallet' },
  { code: 'phonepe', label: 'PhonePe Wallet', note: 'Wallet + linked UPI' },
  { code: 'freecharge', label: 'Freecharge', note: 'Instant wallet balance' },
  { code: 'mobikwik', label: 'Mobikwik', note: 'Wallet & ZIP pay later' },
];

export function detectCardBrand(rawNumber: string): 'Visa' | 'Mastercard' | 'RuPay' | 'Amex' | 'Card' {
  const digits = rawNumber.replace(/\D/g, '');
  if (!digits) return 'Card';
  if (/^4/.test(digits)) return 'Visa';
  if (/^(5[1-5]|222[1-9]|22[3-9]|2[3-6]|27[01]|2720)/.test(digits)) return 'Mastercard';
  if (/^3[47]/.test(digits)) return 'Amex';
  if (/^(60|6521|6522|81|82|508)/.test(digits)) return 'RuPay';
  return 'Card';
}

export function formatCardNumberDisplay(raw: string): string {
  const digits = raw.replace(/\D/g, '').slice(0, 16);
  return digits.replace(/(\d{4})(?=\d)/g, '$1 ');
}

export function formatCardExpiryDisplay(raw: string): string {
  const digits = raw.replace(/\D/g, '').slice(0, 4);
  if (digits.length <= 2) return digits;
  return `${digits.slice(0, 2)}/${digits.slice(2)}`;
}

export function isValidLuhnCard(rawNumber: string): boolean {
  const digits = rawNumber.replace(/\D/g, '');
  if (digits.length < 13 || digits.length > 19) return false;
  let sum = 0;
  let doubleNext = false;
  for (let i = digits.length - 1; i >= 0; i--) {
    let d = Number(digits[i]);
    if (doubleNext) {
      d *= 2;
      if (d > 9) d -= 9;
    }
    sum += d;
    doubleNext = !doubleNext;
  }
  return sum % 10 === 0;
}

export function isValidCardExpiry(mmYy: string): boolean {
  const match = /^(\d{2})\/(\d{2})$/.exec(mmYy.trim());
  if (!match) return false;
  const month = Number(match[1]);
  const year = 2000 + Number(match[2]);
  if (month < 1 || month > 12) return false;
  const now = new Date();
  const currentMonth = now.getMonth() + 1;
  const currentYear = now.getFullYear();
  return year > currentYear || (year === currentYear && month >= currentMonth);
}

export function isValidUpiHandle(vpa: string): boolean {
  return /^[a-zA-Z0-9._-]{2,}@[a-zA-Z0-9.-]{2,}$/.test(vpa.trim());
}

export function buildPaymentSubLabel(sel: PaymentSelectionState): string {
  if (sel.paymentMethod === 'cod') return 'Cash on Delivery (COD)';
  if (sel.preferredChannel === 'upi') {
    const appName = UPI_APPS.find((a) => a.id === sel.upiApp)?.label.split(' ')[0] || 'UPI';
    if (!sel.useUpiQr && sel.upiId.trim()) {
      return `${appName} UPI (${sel.upiId.trim().toLowerCase()})`;
    }
    return `${appName} / UPI QR`;
  }
  if (sel.preferredChannel === 'card') {
    const digits = sel.cardNumber.replace(/\D/g, '');
    const brand = detectCardBrand(digits);
    return digits.length >= 4 ? `${brand} •••• ${digits.slice(-4)}` : 'Credit / Debit Card';
  }
  if (sel.preferredChannel === 'netbanking') {
    const bank = [...POPULAR_BANKS, ...OTHER_BANKS].find((b) => b.code === sel.bankCode);
    return `NetBanking · ${bank?.name || sel.bankCode}`;
  }
  if (sel.preferredChannel === 'wallet') {
    const w = WALLET_OPTIONS.find((item) => item.code === sel.walletCode);
    return `Wallet · ${w?.label || sel.walletCode}`;
  }
  return 'Razorpay Checkout';
}

interface Props {
  selection: PaymentSelectionState;
  onSelectionChange: (patch: Partial<PaymentSelectionState>) => void;
  totalPayableInr: number;
  shippingSummary?: {
    fullName: string;
    line1: string;
    city: string;
    postalCode: string;
    phone: string;
  } | null;
  hasPhysicalItems: boolean;
  codEligible: boolean;
  codUnavailableReason?: string;
  gatewayConfig?: {
    configured: boolean;
    mode: 'live' | 'test' | 'unconfigured';
  } | null;
  hasExistingOrder: boolean;
  existingOrderNumber?: string;
  paymentFailure?: { message: string; code?: string } | null;
  awaitingApprovalMsg?: string | null;
  verifyingPayment?: boolean;
  placingOrder: boolean;
  onBack: () => void;
  onPlaceOrder: () => void;
}

export function CheckoutStepPayment({
  selection,
  onSelectionChange,
  totalPayableInr,
  shippingSummary,
  hasPhysicalItems,
  codEligible,
  codUnavailableReason,
  gatewayConfig,
  hasExistingOrder,
  existingOrderNumber,
  paymentFailure,
  awaitingApprovalMsg,
  verifyingPayment = false,
  placingOrder,
  onBack,
  onPlaceOrder,
}: Props) {
  const [formError, setFormError] = useState('');

  const activeUpiApp = UPI_APPS.find((a) => a.id === selection.upiApp) || UPI_APPS[0];
  const cardBrand = detectCardBrand(selection.cardNumber);

  const applyUpiSuffix = (suffix: string) => {
    const current = selection.upiId.trim();
    const baseUser = current.includes('@') ? current.split('@')[0] : current;
    const prefix = baseUser || 'collector';
    onSelectionChange({ upiId: `${prefix}${suffix}`, useUpiQr: false });
    setFormError('');
  };

  const handleSubmitPayment = () => {
    setFormError('');

    if (selection.paymentMethod === 'razorpay') {
      if (selection.preferredChannel === 'upi' && !selection.useUpiQr) {
        if (!selection.upiId.trim()) {
          setFormError('Please enter your Google Pay / UPI ID (e.g., yourname@okaxis) or select Pay via UPI QR.');
          return;
        }
        if (!isValidUpiHandle(selection.upiId)) {
          setFormError('Please enter a valid UPI ID format (for example, rahul@okaxis or name@oksbi).');
          return;
        }
      }

      if (selection.preferredChannel === 'card' && !selection.enterCardInPopup) {
        const digits = selection.cardNumber.replace(/\D/g, '');
        if (!isValidLuhnCard(digits)) {
          setFormError('Please enter a valid 13–19 digit Credit or Debit Card number.');
          return;
        }
        if (!selection.cardName.trim() || selection.cardName.trim().length < 2) {
          setFormError('Please enter the Cardholder Name exactly as shown on your card.');
          return;
        }
        if (!isValidCardExpiry(selection.cardExpiry)) {
          setFormError('Please enter a valid future expiry date in MM/YY format.');
          return;
        }
        const cvvDigits = selection.cardCvv.replace(/\D/g, '');
        const expectedCvvLen = cardBrand === 'Amex' ? 4 : 3;
        if (cvvDigits.length < expectedCvvLen || cvvDigits.length > 4) {
          setFormError(`Please enter a valid ${expectedCvvLen}-digit CVV code.`);
          return;
        }
      }
    }

    onPlaceOrder();
  };

  const modeTabs: Array<{
    id: string;
    label: string;
    sub: string;
    icon: React.ComponentType<{ className?: string }>;
    badge?: string;
    disabled?: boolean;
    active: boolean;
    onSelect: () => void;
  }> = [
    {
      id: 'upi',
      label: 'Google Pay (GPay) / UPI',
      sub: 'Direct amount approval via UPI ID or QR',
      icon: Smartphone,
      badge: 'Instant',
      active: selection.paymentMethod === 'razorpay' && selection.preferredChannel === 'upi',
      onSelect: () => {
        setFormError('');
        onSelectionChange({ paymentMethod: 'razorpay', preferredChannel: 'upi' });
      },
    },
    {
      id: 'card',
      label: 'Credit / Debit Cards',
      sub: 'Visa, Mastercard, RuPay & Amex',
      icon: CreditCard,
      active: selection.paymentMethod === 'razorpay' && selection.preferredChannel === 'card',
      onSelect: () => {
        setFormError('');
        onSelectionChange({ paymentMethod: 'razorpay', preferredChannel: 'card' });
      },
    },
    {
      id: 'netbanking',
      label: 'Net Banking',
      sub: 'HDFC, ICICI, SBI, Axis & 50+ banks',
      icon: Building2,
      active: selection.paymentMethod === 'razorpay' && selection.preferredChannel === 'netbanking',
      onSelect: () => {
        setFormError('');
        onSelectionChange({ paymentMethod: 'razorpay', preferredChannel: 'netbanking' });
      },
    },
    {
      id: 'wallet',
      label: 'Wallets & Pay Later',
      sub: 'Amazon Pay, PhonePe Wallet, Freecharge',
      icon: Wallet,
      active: selection.paymentMethod === 'razorpay' && selection.preferredChannel === 'wallet',
      onSelect: () => {
        setFormError('');
        onSelectionChange({ paymentMethod: 'razorpay', preferredChannel: 'wallet' });
      },
    },
    {
      id: 'cod',
      label: 'Cash on Delivery (COD)',
      sub: codEligible
        ? 'Pay upon artwork doorstep delivery'
        : codUnavailableReason || 'Unavailable for digital / auction orders',
      icon: Truck,
      disabled: !codEligible || hasExistingOrder,
      active: selection.paymentMethod === 'cod',
      onSelect: () => {
        if (!codEligible || hasExistingOrder) return;
        setFormError('');
        onSelectionChange({ paymentMethod: 'cod' });
      },
    },
  ];

  const ctaLabel = (() => {
    if (verifyingPayment) return 'Verifying Payment Signature...';
    if (placingOrder) return 'Connecting Secure Gateway...';
    if (selection.paymentMethod === 'cod') return `Confirm COD Order (${formatINR(totalPayableInr)})`;
    if (selection.preferredChannel === 'upi') {
      return selection.useUpiQr
        ? `Pay ${formatINR(totalPayableInr)} via UPI QR`
        : `Verify UPI ID & Request ${formatINR(totalPayableInr)} on ${selection.upiApp === 'gpay' ? 'GPay' : 'UPI'}`;
    }
    if (selection.preferredChannel === 'card') {
      return `Pay ${formatINR(totalPayableInr)} Securely via Card`;
    }
    if (selection.preferredChannel === 'netbanking') {
      return `Proceed to ${selection.bankCode} Net Banking (${formatINR(totalPayableInr)})`;
    }
    return `Pay ${formatINR(totalPayableInr)} via Razorpay`;
  })();

  return (
    <div className="space-y-5">
      {/* Delivery Address Strip (Nykaa Fashion style review bar) */}
      {hasPhysicalItems && shippingSummary?.line1 && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-[4px] border border-border bg-white px-5 py-3.5 shadow-xs">
          <div className="flex items-start gap-2.5 text-xs">
            <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-terracotta" />
            <div>
              <p className="font-semibold text-brown">
                Delivering to {shippingSummary.fullName} · {shippingSummary.postalCode}
              </p>
              <p className="text-brown-muted">
                {shippingSummary.line1}, {shippingSummary.city} · {shippingSummary.phone}
              </p>
            </div>
          </div>
          {!hasExistingOrder && (
            <button
              type="button"
              onClick={onBack}
              className="text-xs font-semibold uppercase tracking-wider text-terracotta underline underline-offset-2 hover:text-brown"
            >
              Change
            </button>
          )}
        </div>
      )}

      <div className="rounded-[4px] border border-border bg-white p-5 shadow-card sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-4">
          <h2 className="flex items-center gap-2 font-serif text-2xl font-medium text-brown">
            <ShieldCheck className="h-5 w-5 text-terracotta" /> Choose Payment Option
          </h2>
          <div className="flex items-center gap-2">
            {gatewayConfig?.configured && (
              <Badge variant={gatewayConfig.mode === 'live' ? 'sage' : 'champagne'}>
                Razorpay {gatewayConfig.mode === 'live' ? 'Live' : 'Test'}
              </Badge>
            )}
            <span className="text-xs font-medium text-brown-muted">
              100% Encrypted Checkout
            </span>
          </div>
        </div>

        {hasExistingOrder && existingOrderNumber && (
          <div className="mt-4 rounded-[3px] border border-border bg-ivory/70 px-3.5 py-2.5 text-xs text-brown">
            Order Reference <strong className="font-mono">{existingOrderNumber}</strong> has
            reserved your stock. Complete payment below without creating a duplicate order.
          </div>
        )}

        {awaitingApprovalMsg && (
          <div className="mt-4 flex items-center gap-3 rounded-[3px] border border-sage/60 bg-sage/15 p-3.5 text-xs text-brown">
            <Smartphone className="h-5 w-5 shrink-0 animate-pulse text-[#28594B]" />
            <div>
              <p className="font-semibold">Approval Request Active</p>
              <p className="mt-0.5 text-brown-muted">{awaitingApprovalMsg}</p>
            </div>
          </div>
        )}

        {(paymentFailure || formError) && (
          <div className="mt-4 flex items-start gap-2.5 rounded-[3px] border border-[#C66B6B]/50 bg-[#F8E4E4] p-3.5 text-xs text-[#8E3535]">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <div>
              <p className="font-semibold">
                {formError ? 'Check Payment Details' : 'Payment Could Not Be Completed'}
              </p>
              <p className="mt-0.5">{formError || paymentFailure?.message}</p>
            </div>
          </div>
        )}

        {/* Nykaa Fashion–Style Left Mode Rail + Right Detail Form */}
        <div className="mt-5 grid gap-5 md:grid-cols-12">
          {/* Left Mode Rail */}
          <div className="space-y-2 md:col-span-5" role="tablist" aria-label="Payment modes">
            {modeTabs.map((tab) => {
              const Icon = tab.icon;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={tab.active}
                  disabled={tab.disabled}
                  onClick={tab.onSelect}
                  className={`flex w-full items-start gap-3 rounded-[3px] border p-3 text-left transition-all disabled:cursor-not-allowed disabled:opacity-50 ${
                    tab.active
                      ? 'border-brown bg-champagne/35 shadow-xs'
                      : 'border-border bg-white hover:border-brown/45 hover:bg-ivory/40'
                  }`}
                >
                  <Icon
                    className={`mt-0.5 h-4 w-4 shrink-0 ${
                      tab.active ? 'text-terracotta' : 'text-brown-muted'
                    }`}
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-1.5">
                      <span className="text-xs font-semibold text-brown">{tab.label}</span>
                      {tab.badge && <Badge variant="sage">{tab.badge}</Badge>}
                    </div>
                    <p className="mt-0.5 text-[11px] text-brown-muted">{tab.sub}</p>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Right Interactive Detail Form */}
          <div className="rounded-[4px] border border-border bg-ivory/35 p-4 sm:p-5 md:col-span-7">
            {/* 1. UPI / GOOGLE PAY (GPAY) */}
            {selection.paymentMethod === 'razorpay' && selection.preferredChannel === 'upi' && (
              <div className="space-y-4 text-xs">
                <div>
                  <h3 className="font-serif text-xl font-medium text-brown">
                    Pay via Google Pay (GPay) or Any UPI App
                  </h3>
                  <p className="mt-1 text-brown-muted">
                    Enter your UPI ID to receive a direct payment approval notification in GPay for{' '}
                    <strong className="text-brown">{formatINR(totalPayableInr)}</strong>.
                  </p>
                </div>

                {/* App Selector Tiles */}
                <div className="grid grid-cols-2 gap-2">
                  {UPI_APPS.map((app) => {
                    const active = selection.upiApp === app.id;
                    return (
                      <button
                        key={app.id}
                        type="button"
                        onClick={() =>
                          onSelectionChange({ upiApp: app.id, useUpiQr: false })
                        }
                        className={`rounded-[3px] border px-3 py-2 text-left transition-colors ${
                          active
                            ? 'border-brown bg-white font-semibold text-brown shadow-xs'
                            : 'border-border/80 bg-white/70 text-brown-muted hover:border-brown/40'
                        }`}
                      >
                        <div className="text-xs text-brown">{app.label}</div>
                        <div className="text-[10px] text-terracotta">{app.tag}</div>
                      </button>
                    );
                  })}
                </div>

                {!selection.useUpiQr ? (
                  <div className="space-y-2.5 rounded-[3px] border border-border bg-white p-3.5">
                    <label className="block font-semibold text-brown">
                      Enter {activeUpiApp.label} UPI ID *
                    </label>
                    <Input
                      value={selection.upiId}
                      onChange={(e) => {
                        setFormError('');
                        onSelectionChange({ upiId: e.target.value });
                      }}
                      placeholder={`yourname${activeUpiApp.handles[0]}`}
                      aria-label="Enter UPI ID"
                    />

                    <div className="flex flex-wrap gap-1.5">
                      {activeUpiApp.handles.map((handle) => (
                        <button
                          key={handle}
                          type="button"
                          onClick={() => applyUpiSuffix(handle)}
                          className="rounded-full border border-border bg-ivory px-2.5 py-0.5 text-[11px] font-medium text-brown hover:border-brown"
                        >
                          {handle}
                        </button>
                      ))}
                    </div>

                    {isValidUpiHandle(selection.upiId) && (
                      <div className="flex items-center gap-2 rounded-[3px] bg-sage/20 px-2.5 py-2 text-[11px] text-brown">
                        <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-[#5C7A52]" />
                        <span>
                          Ready to send <strong>{formatINR(totalPayableInr)}</strong> approval
                          request to <strong className="font-mono">{selection.upiId.trim()}</strong>
                        </span>
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="rounded-[3px] border border-border bg-white p-3.5 text-brown-muted">
                    Razorpay Checkout will generate an encrypted dynamic BharatQR / UPI QR for{' '}
                    <strong className="text-brown">{formatINR(totalPayableInr)}</strong> that you
                    can scan with GPay, PhonePe, or Paytm.
                  </div>
                )}

                <label className="flex items-center gap-2 text-[11px] text-brown-muted cursor-pointer">
                  <input
                    type="checkbox"
                    checked={selection.useUpiQr}
                    onChange={(e) => {
                      setFormError('');
                      onSelectionChange({ useUpiQr: e.target.checked });
                    }}
                  />
                  Prefer scanning Dynamic UPI QR Code instead of entering UPI ID
                </label>
              </div>
            )}

            {/* 2. CREDIT / DEBIT CARD FORM */}
            {selection.paymentMethod === 'razorpay' && selection.preferredChannel === 'card' && (
              <div className="space-y-3.5 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <h3 className="font-serif text-xl font-medium text-brown">
                      Enter Credit or Debit Card Details
                    </h3>
                    <p className="mt-0.5 text-[11px] text-brown-muted">
                      Visa, Mastercard, RuPay &amp; American Express supported
                    </p>
                  </div>
                  <Badge variant="champagne">{cardBrand}</Badge>
                </div>

                {!selection.enterCardInPopup && (
                  <div className="space-y-3 rounded-[3px] border border-border bg-white p-3.5">
                    <div>
                      <label className="mb-1 block font-medium text-brown">Card Number *</label>
                      <Input
                        inputMode="numeric"
                        maxLength={19}
                        value={selection.cardNumber}
                        onChange={(e) => {
                          setFormError('');
                          onSelectionChange({
                            cardNumber: formatCardNumberDisplay(e.target.value),
                          });
                        }}
                        placeholder="4242 4242 4242 4242"
                        aria-label="Card Number"
                        className="font-mono tracking-wider"
                      />
                    </div>

                    <div>
                      <label className="mb-1 block font-medium text-brown">Name on Card *</label>
                      <Input
                        value={selection.cardName}
                        onChange={(e) => {
                          setFormError('');
                          onSelectionChange({ cardName: e.target.value });
                        }}
                        placeholder="Cardholder Name"
                        aria-label="Name on Card"
                      />
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="mb-1 block font-medium text-brown">Expiry (MM/YY) *</label>
                        <Input
                          inputMode="numeric"
                          maxLength={5}
                          value={selection.cardExpiry}
                          onChange={(e) => {
                            setFormError('');
                            onSelectionChange({
                              cardExpiry: formatCardExpiryDisplay(e.target.value),
                            });
                          }}
                          placeholder="08/29"
                          aria-label="Card Expiry"
                          className="font-mono"
                        />
                      </div>
                      <div>
                        <label className="mb-1 block font-medium text-brown">CVV *</label>
                        <Input
                          type="password"
                          inputMode="numeric"
                          maxLength={4}
                          value={selection.cardCvv}
                          onChange={(e) => {
                            setFormError('');
                            onSelectionChange({
                              cardCvv: e.target.value.replace(/\D/g, '').slice(0, 4),
                            });
                          }}
                          placeholder="•••"
                          aria-label="Card CVV"
                          className="font-mono"
                        />
                      </div>
                    </div>

                    <p className="flex items-center gap-1.5 text-[11px] text-brown-muted">
                      <Lock className="h-3 w-3 shrink-0 text-sage" />
                      Clicking Pay opens Razorpay&apos;s PCI-DSS &amp; RBI 3D-Secure tokenized
                      card window to authorize OTP safely (raw card numbers and CVVs are never
                      saved on Story Art servers).
                    </p>
                  </div>
                )}

                <label className="flex items-center gap-2 text-[11px] text-brown-muted cursor-pointer">
                  <input
                    type="checkbox"
                    checked={selection.enterCardInPopup}
                    onChange={(e) => {
                      setFormError('');
                      onSelectionChange({ enterCardInPopup: e.target.checked });
                    }}
                  />
                  Enter card details directly inside Razorpay secure card modal instead
                </label>
              </div>
            )}

            {/* 3. NET BANKING */}
            {selection.paymentMethod === 'razorpay' &&
              selection.preferredChannel === 'netbanking' && (
                <div className="space-y-3.5 text-xs">
                  <div>
                    <h3 className="font-serif text-xl font-medium text-brown">
                      Select Your Bank for Net Banking
                    </h3>
                    <p className="mt-0.5 text-brown-muted">
                      Redirecting securely via Razorpay to your bank portal for{' '}
                      <strong className="text-brown">{formatINR(totalPayableInr)}</strong>.
                    </p>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    {POPULAR_BANKS.map((bank) => (
                      <button
                        key={bank.code}
                        type="button"
                        onClick={() => onSelectionChange({ bankCode: bank.code })}
                        className={`rounded-[3px] border px-3 py-2.5 text-left transition-colors ${
                          selection.bankCode === bank.code
                            ? 'border-brown bg-white font-semibold text-brown shadow-xs'
                            : 'border-border/80 bg-white/75 text-brown-muted hover:border-brown/40'
                        }`}
                      >
                        {bank.name}
                      </button>
                    ))}
                  </div>

                  <div>
                    <label className="mb-1 block font-medium text-brown">Or Choose Another Bank</label>
                    <GallerySelect
                      size="md"
                      value={selection.bankCode}
                      onChange={(val) => onSelectionChange({ bankCode: val })}
                      ariaLabel="Select Net Banking bank"
                      options={[
                        ...POPULAR_BANKS.map((b) => ({
                          value: b.code,
                          label: b.name,
                          group: 'Popular Banks',
                        })),
                        ...OTHER_BANKS.map((b) => ({
                          value: b.code,
                          label: b.name,
                          group: 'More Indian Banks',
                        })),
                      ]}
                    />
                  </div>
                </div>
              )}

            {/* 4. WALLETS */}
            {selection.paymentMethod === 'razorpay' && selection.preferredChannel === 'wallet' && (
              <div className="space-y-3.5 text-xs">
                <div>
                  <h3 className="font-serif text-xl font-medium text-brown">
                    Pay Using Digital Wallets
                  </h3>
                  <p className="mt-0.5 text-brown-muted">
                    Select a wallet below to authorize payment in one click via Razorpay.
                  </p>
                </div>

                <div className="grid gap-2 sm:grid-cols-2">
                  {WALLET_OPTIONS.map((w) => (
                    <button
                      key={w.code}
                      type="button"
                      onClick={() => onSelectionChange({ walletCode: w.code })}
                      className={`rounded-[3px] border px-3 py-2.5 text-left transition-colors ${
                        selection.walletCode === w.code
                          ? 'border-brown bg-white font-semibold text-brown shadow-xs'
                          : 'border-border/80 bg-white/75 text-brown-muted hover:border-brown/40'
                      }`}
                    >
                      <div className="text-brown">{w.label}</div>
                      <div className="text-[11px] text-brown-muted">{w.note}</div>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* 5. CASH ON DELIVERY */}
            {selection.paymentMethod === 'cod' && (
              <div className="space-y-3 text-xs">
                <h3 className="font-serif text-xl font-medium text-brown">
                  Cash or UPI at Your Doorstep
                </h3>
                <p className="leading-relaxed text-brown-muted">
                  Pay <strong className="text-brown">{formatINR(totalPayableInr)}</strong> by cash
                  or doorstep UPI when your gallery-wrapped canvas order arrives. Please ensure
                  someone is available at the delivery address to receive the insured parcel.
                </p>
              </div>
            )}
          </div>
        </div>

        <div className="mt-5 flex items-center gap-2 text-xs text-brown-muted">
          <Lock className="h-3.5 w-3.5 shrink-0 text-sage" />
          All totals, GST, and Razorpay signatures are cryptographically verified by the STORY ART
          backend before marking any order paid.
        </div>

        <div className="mt-5 flex flex-col gap-3 sm:flex-row">
          {!hasExistingOrder && (
            <Button
              variant="outline"
              onClick={onBack}
              disabled={placingOrder || verifyingPayment}
            >
              Back
            </Button>
          )}
          <Button
            onClick={handleSubmitPayment}
            disabled={placingOrder || verifyingPayment}
            size="lg"
            className="flex-1"
          >
            {ctaLabel}
          </Button>
        </div>
      </div>
    </div>
  );
}
