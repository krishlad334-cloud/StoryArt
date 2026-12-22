'use client';

import React from 'react';
import { MapPin } from 'lucide-react';
import { Button, Input } from '@/components/ui/primitives';
import { formatINR } from '@/lib/utils';
import { AddressRecord } from '@/types';
import { AddressFormState } from './types';

interface Props {
  hasPhysicalItems: boolean;
  subtotal: number;
  freeShippingThreshold?: number;
  defaultShippingFee?: number;
  savedAddresses: AddressRecord[];
  defaultEmail: string;
  shippingAddress: AddressFormState;
  onShippingAddressChange: (next: AddressFormState) => void;
  billingSame: boolean;
  onBillingSameChange: (same: boolean) => void;
  billingAddress: AddressFormState;
  onBillingAddressChange: (next: AddressFormState) => void;
  shippingMethod: 'standard' | 'express';
  onShippingMethodChange: (method: 'standard' | 'express') => void;
  onBack: () => void;
  onContinue: () => void;
}

export function CheckoutStepShipping({
  hasPhysicalItems,
  subtotal,
  freeShippingThreshold = 2999,
  defaultShippingFee = 199,
  savedAddresses,
  defaultEmail,
  shippingAddress,
  onShippingAddressChange,
  billingSame,
  onBillingSameChange,
  billingAddress,
  onBillingAddressChange,
  shippingMethod,
  onShippingMethodChange,
  onBack,
  onContinue,
}: Props) {
  const shippingIncomplete =
    hasPhysicalItems &&
    (!shippingAddress.fullName.trim() ||
      shippingAddress.phone.trim().length < 8 ||
      shippingAddress.line1.trim().length < 3 ||
      !shippingAddress.city.trim() ||
      !shippingAddress.state.trim() ||
      shippingAddress.postalCode.trim().length < 4);

  const billingIncomplete =
    hasPhysicalItems &&
    !billingSame &&
    (!billingAddress.fullName.trim() ||
      billingAddress.phone.trim().length < 8 ||
      billingAddress.line1.trim().length < 3 ||
      !billingAddress.city.trim() ||
      !billingAddress.state.trim() ||
      billingAddress.postalCode.trim().length < 4);

  return (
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
                  onShippingAddressChange({
                    fullName: addr.fullName,
                    phone: addr.phone,
                    email: defaultEmail,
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

      {hasPhysicalItems ? (
        <div className="mt-5 space-y-3">
          <div className="grid gap-3 sm:grid-cols-2">
            <Input
              required
              placeholder="Full Name *"
              value={shippingAddress.fullName}
              onChange={(e) =>
                onShippingAddressChange({ ...shippingAddress, fullName: e.target.value })
              }
            />
            <Input
              required
              placeholder="Phone Number *"
              value={shippingAddress.phone}
              onChange={(e) =>
                onShippingAddressChange({ ...shippingAddress, phone: e.target.value })
              }
            />
          </div>
          <Input
            required
            placeholder="Street / House / Gallery Address Line 1 *"
            value={shippingAddress.line1}
            onChange={(e) =>
              onShippingAddressChange({ ...shippingAddress, line1: e.target.value })
            }
          />
          <Input
            placeholder="Landmark / Apartment (Optional)"
            value={shippingAddress.line2}
            onChange={(e) =>
              onShippingAddressChange({ ...shippingAddress, line2: e.target.value })
            }
          />
          <div className="grid gap-3 sm:grid-cols-3">
            <Input
              required
              placeholder="City *"
              value={shippingAddress.city}
              onChange={(e) =>
                onShippingAddressChange({ ...shippingAddress, city: e.target.value })
              }
            />
            <Input
              required
              placeholder="State *"
              value={shippingAddress.state}
              onChange={(e) =>
                onShippingAddressChange({ ...shippingAddress, state: e.target.value })
              }
            />
            <Input
              required
              placeholder="PIN Code *"
              value={shippingAddress.postalCode}
              onChange={(e) =>
                onShippingAddressChange({ ...shippingAddress, postalCode: e.target.value })
              }
            />
          </div>

          <label className="flex items-center gap-2 pt-2 text-xs text-brown">
            <input
              type="checkbox"
              checked={billingSame}
              onChange={(e) => onBillingSameChange(e.target.checked)}
              className="accent-brown"
            />
            Billing address same as delivery address
          </label>

          {!billingSame && (
            <div className="mt-3 space-y-2 rounded-[3px] border border-border bg-ivory/60 p-4">
              <p className="text-xs font-semibold uppercase text-brown">Billing Address</p>
              <div className="grid gap-2 sm:grid-cols-2">
                <Input
                  placeholder="Billing Full Name *"
                  value={billingAddress.fullName}
                  onChange={(e) =>
                    onBillingAddressChange({ ...billingAddress, fullName: e.target.value })
                  }
                />
                <Input
                  placeholder="Billing Phone *"
                  value={billingAddress.phone}
                  onChange={(e) =>
                    onBillingAddressChange({ ...billingAddress, phone: e.target.value })
                  }
                />
              </div>
              <Input
                placeholder="Billing Address Line 1 *"
                value={billingAddress.line1}
                onChange={(e) =>
                  onBillingAddressChange({ ...billingAddress, line1: e.target.value })
                }
              />
              <div className="grid gap-2 sm:grid-cols-3">
                <Input
                  placeholder="City *"
                  value={billingAddress.city}
                  onChange={(e) =>
                    onBillingAddressChange({ ...billingAddress, city: e.target.value })
                  }
                />
                <Input
                  placeholder="State *"
                  value={billingAddress.state}
                  onChange={(e) =>
                    onBillingAddressChange({ ...billingAddress, state: e.target.value })
                  }
                />
                <Input
                  placeholder="PIN Code *"
                  value={billingAddress.postalCode}
                  onChange={(e) =>
                    onBillingAddressChange({ ...billingAddress, postalCode: e.target.value })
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
                onClick={() => onShippingMethodChange('standard')}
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
                  {subtotal >= freeShippingThreshold ? 'Free' : formatINR(defaultShippingFee)}
                </span>
              </button>
              <button
                type="button"
                onClick={() => onShippingMethodChange('express')}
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
      ) : (
        <div className="mt-4 rounded-[3px] bg-sage/20 p-4 text-xs text-brown">
          Your cart contains digital artworks only. No physical shipping is needed—files will be
          released securely after verified payment.
        </div>
      )}

      <div className="mt-6 flex gap-3">
        <Button variant="outline" onClick={onBack}>
          Back
        </Button>
        <Button onClick={onContinue} disabled={shippingIncomplete || billingIncomplete}>
          Continue to Payment
        </Button>
      </div>
    </div>
  );
}
