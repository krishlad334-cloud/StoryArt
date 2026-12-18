'use client';

import React from 'react';
import {
  formatDate,
  formatDateTime,
  formatINR,
  formatInrAmountInWords,
  formatStatusLabel,
} from '@/lib/utils';
import { OrderRecord } from '@/types';

export interface PrintablePaymentDetails {
  gatewayPaymentId?: string;
  gatewayOrderId?: string;
  paymentMethod?: string;
}

interface OrderTaxInvoiceProps {
  order: OrderRecord;
  paymentDetails?: PrintablePaymentDetails | null;
}

/**
 * Standard single-page Indian e-commerce Tax Invoice / Retail Bill layout
 * rendered exclusively during `window.print()` (hidden on interactive screens).
 */
export function OrderTaxInvoice({ order, paymentDetails }: OrderTaxInvoiceProps) {
  const shipping = order.shippingAddressSnapshot;
  const billing = order.billingAddressSnapshot || order.shippingAddressSnapshot;

  const resolvedMethod =
    paymentDetails?.paymentMethod && paymentDetails.paymentMethod !== 'razorpay'
      ? paymentDetails.paymentMethod
      : order.paymentRef?.paymentMethod && order.paymentRef.paymentMethod !== 'razorpay'
        ? order.paymentRef.paymentMethod
        : order.paymentMethod === 'cod'
          ? 'Cash on Delivery (COD)'
          : 'Razorpay Online';

  const transactionId =
    paymentDetails?.gatewayPaymentId ||
    order.paymentRef?.gatewayPaymentId ||
    paymentDetails?.gatewayOrderId ||
    order.paymentRef?.gatewayOrderId;

  const subtotal = Number(order.pricing?.subtotal || 0);
  const discount = Number(order.pricing?.discountTotal || 0);
  const taxableValue = Math.max(0, subtotal - discount);
  const taxRate = Number(order.pricing?.taxRatePercent || 0);
  const taxTotal = Number(order.pricing?.taxTotal || 0);
  const shippingFee = Number(order.pricing?.shippingFee || 0);
  const grandTotal = Number(order.pricing?.grandTotal || 0);

  const buyerEmail = billing?.email || order.guestEmail || order.user?.email;
  const buyerPhone = billing?.phone || order.guestPhone || order.user?.mobile;
  const buyerName = billing?.fullName || order.user?.name || 'Valued Collector';

  return (
    <article
      aria-label={`Tax Invoice for Order ${order.orderNumber}`}
      className="mx-auto w-full max-w-[195mm] bg-white p-0 text-[11px] leading-[1.45] text-[#111827]"
    >
      {/* Top Invoice Brand & Title Header */}
      <div className="flex items-start justify-between border-b-2 border-[#111827] pb-3.5">
        <div>
          <div className="flex items-center gap-2.5">
            <img
              src="/images/brand/storyart-mark.png"
              alt="STORY ART"
              className="h-9 w-9 object-contain"
            />
            <div>
              <p className="text-lg font-bold tracking-[0.14em] text-[#111827]">STORY ART</p>
              <p className="text-[10px] uppercase tracking-[0.18em] text-[#4B5563]">
                Canvas Art For Your Home · Every Frame Tells a Story
              </p>
            </div>
          </div>
          <p className="mt-2 text-[10px] text-[#374151]">
            STORY ART Atelier Studio · Kala Ghoda Art Precinct, Fort, Mumbai - 400001, Maharashtra,
            India
          </p>
          <p className="text-[10px] text-[#4B5563]">
            Support: atelier@storyart.gallery · Website: https://storyart-beta.vercel.app
          </p>
        </div>

        <div className="text-right">
          <p className="text-base font-bold uppercase tracking-[0.1em] text-[#111827]">
            Tax Invoice / Retail Bill
          </p>
          <p className="text-[10px] font-medium text-[#4B5563]">Original for Recipient</p>
          <div className="mt-2 inline-block border border-[#D1D5DB] text-left text-[10px]">
            <div className="grid grid-cols-[84px_185px] border-b border-[#E5E7EB]">
              <span className="bg-[#F3F4F6] px-2 py-1 font-semibold text-[#374151]">Invoice No.</span>
              <span className="whitespace-nowrap px-2 py-1 font-mono font-semibold text-[#111827]">
                INV-{order.orderNumber}
              </span>
            </div>
            <div className="grid grid-cols-[84px_185px] border-b border-[#E5E7EB]">
              <span className="bg-[#F3F4F6] px-2 py-1 font-semibold text-[#374151]">Order ID</span>
              <span className="whitespace-nowrap px-2 py-1 font-mono font-semibold text-[#111827]">
                {order.orderNumber}
              </span>
            </div>
            <div className="grid grid-cols-[84px_185px]">
              <span className="bg-[#F3F4F6] px-2 py-1 font-semibold text-[#374151]">Order Date</span>
              <span className="whitespace-nowrap px-2 py-1 text-[#111827]">
                {formatDateTime(order.createdAt)}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Sold By / Billing Address / Shipping Address 3-Column Grid */}
      <div className="mt-3.5 grid grid-cols-3 border border-[#D1D5DB]">
        <div className="border-r border-[#D1D5DB]">
          <div className="border-b border-[#D1D5DB] bg-[#F3F4F6] px-2.5 py-1.5 text-[10px] font-bold uppercase tracking-wider text-[#111827]">
            Sold By / Dispatch Studio
          </div>
          <div className="space-y-0.5 p-2.5 text-[10px] text-[#374151]">
            <p className="font-bold text-[#111827]">STORY ART Atelier Studio</p>
            <p>Plot 14, Kala Ghoda Heritage Precinct</p>
            <p>Fort, Mumbai, Maharashtra 400001</p>
            <p>India</p>
            <p className="pt-1 font-medium text-[#111827]">
              Dispatch Date: {formatDate(order.createdAt)}
            </p>
          </div>
        </div>

        <div className="border-r border-[#D1D5DB]">
          <div className="border-b border-[#D1D5DB] bg-[#F3F4F6] px-2.5 py-1.5 text-[10px] font-bold uppercase tracking-wider text-[#111827]">
            Billing Address
          </div>
          <div className="space-y-0.5 p-2.5 text-[10px] text-[#374151]">
            <p className="font-bold text-[#111827]">{buyerName}</p>
            {billing ? (
              <>
                <p>{billing.line1}</p>
                {billing.line2 && <p>{billing.line2}</p>}
                <p>
                  {billing.city}, {billing.state} - {billing.postalCode}
                </p>
                <p>{billing.country || 'India'}</p>
              </>
            ) : (
              <p>Digital License Purchaser</p>
            )}
            {buyerPhone && <p>Phone: {buyerPhone}</p>}
            {buyerEmail && <p className="break-all">Email: {buyerEmail}</p>}
          </div>
        </div>

        <div>
          <div className="border-b border-[#D1D5DB] bg-[#F3F4F6] px-2.5 py-1.5 text-[10px] font-bold uppercase tracking-wider text-[#111827]">
            Shipping Address
          </div>
          <div className="space-y-0.5 p-2.5 text-[10px] text-[#374151]">
            {order.orderType === 'digital' && !shipping ? (
              <>
                <p className="font-bold text-[#111827]">{buyerName}</p>
                <p>Electronic Digital Fulfillment</p>
                <p>Instant Portal Access After Verification</p>
              </>
            ) : shipping ? (
              <>
                <p className="font-bold text-[#111827]">{shipping.fullName}</p>
                <p>{shipping.line1}</p>
                {shipping.line2 && <p>{shipping.line2}</p>}
                <p>
                  {shipping.city}, {shipping.state} - {shipping.postalCode}
                </p>
                <p>{shipping.country || 'India'}</p>
                <p>Phone: {shipping.phone}</p>
              </>
            ) : (
              <p>Not applicable</p>
            )}
          </div>
        </div>
      </div>

      {/* Payment & Fulfillment Strip */}
      <div className="mt-3 grid grid-cols-4 border border-[#D1D5DB] bg-[#F9FAFB] text-[10px]">
        <div className="border-r border-[#D1D5DB] px-2.5 py-2">
          <p className="text-[9px] font-semibold uppercase tracking-wider text-[#6B7280]">
            Payment Method
          </p>
          <p className="mt-0.5 font-bold text-[#111827]">{resolvedMethod}</p>
        </div>
        <div className="border-r border-[#D1D5DB] px-2.5 py-2">
          <p className="text-[9px] font-semibold uppercase tracking-wider text-[#6B7280]">
            Payment Status
          </p>
          <p className="mt-0.5 font-bold uppercase text-[#111827]">{order.paymentStatus}</p>
        </div>
        <div className="border-r border-[#D1D5DB] px-2.5 py-2">
          <p className="text-[9px] font-semibold uppercase tracking-wider text-[#6B7280]">
            Transaction / Ref ID
          </p>
          <p className="mt-0.5 break-all font-mono font-semibold text-[#111827]">
            {transactionId ||
              (order.paymentMethod === 'cod'
                ? order.paymentStatus === 'paid'
                  ? 'Settled via COD'
                  : 'Payable on Delivery'
                : order.paymentStatus === 'paid'
                  ? 'Verified Online Settlement'
                  : 'Pending Verification')}
          </p>
        </div>
        <div className="px-2.5 py-2">
          <p className="text-[9px] font-semibold uppercase tracking-wider text-[#6B7280]">
            Shipping &amp; Courier
          </p>
          <p className="mt-0.5 font-bold text-[#111827]">
            {order.shipmentRef?.awbNumber
              ? `${order.shipmentRef.courierName} (${order.shipmentRef.awbNumber})`
              : order.orderType === 'digital'
                ? 'Digital Delivery'
                : `${formatStatusLabel(order.shippingMethod || 'standard')} Insured`}
          </p>
        </div>
      </div>

      {/* Itemized Products & Quantities Table */}
      <table className="mt-3.5 w-full border-collapse border border-[#D1D5DB] text-[10.5px]">
        <thead>
          <tr className="bg-[#F3F4F6] text-left text-[10px] font-bold uppercase tracking-wider text-[#111827]">
            <th className="w-8 border border-[#D1D5DB] px-2 py-2 text-center">Sl.</th>
            <th className="border border-[#D1D5DB] px-2.5 py-2">Description of Goods &amp; SKU</th>
            <th className="w-20 border border-[#D1D5DB] px-2 py-2 text-center">Category</th>
            <th className="w-12 border border-[#D1D5DB] px-2 py-2 text-center">Qty</th>
            <th className="w-24 border border-[#D1D5DB] px-2.5 py-2 text-right">Unit Price</th>
            <th className="w-24 border border-[#D1D5DB] px-2.5 py-2 text-right">Total (INR)</th>
          </tr>
        </thead>
        <tbody>
          {order.items.map((item, idx) => (
            <tr key={`${item.sku}-${idx}`} className="break-inside-avoid align-top">
              <td className="border border-[#D1D5DB] px-2 py-2 text-center font-medium text-[#374151]">
                {idx + 1}
              </td>
              <td className="border border-[#D1D5DB] px-2.5 py-2">
                <p className="font-bold text-[#111827]">{item.title}</p>
                <p className="mt-0.5 text-[9.5px] text-[#4B5563]">
                  SKU: {item.sku}
                  {item.variantLabel ? ` · Spec: ${item.variantLabel}` : ''}
                </p>
                {item.customConfig && (
                  <p className="mt-0.5 text-[9.5px] text-[#4B5563]">
                    Custom Spec: {item.customConfig.frameDesign} · {item.customConfig.material} ·{' '}
                    {item.customConfig.matOption}
                  </p>
                )}
              </td>
              <td className="border border-[#D1D5DB] px-2 py-2 text-center uppercase text-[9.5px] text-[#374151]">
                {item.productType}
              </td>
              <td className="border border-[#D1D5DB] px-2 py-2 text-center tabular-nums font-medium">
                {item.quantity}
              </td>
              <td className="border border-[#D1D5DB] px-2.5 py-2 text-right tabular-nums">
                {formatINR(item.effectiveUnitPrice)}
              </td>
              <td className="border border-[#D1D5DB] px-2.5 py-2 text-right tabular-nums font-semibold text-[#111827]">
                {formatINR(item.lineTotal)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      {/* Totals Breakdown & Amount in Words */}
      <div className="mt-3.5 grid grid-cols-12 border border-[#D1D5DB] break-inside-avoid">
        <div className="col-span-7 flex flex-col justify-between border-r border-[#D1D5DB] p-3 text-[10px]">
          <div>
            <p className="text-[9.5px] font-bold uppercase tracking-wider text-[#4B5563]">
              Total Invoice Value (In Words)
            </p>
            <p className="mt-1 font-bold text-[#111827]">{formatInrAmountInWords(grandTotal)}</p>
          </div>
          <div className="mt-4 border-t border-dashed border-[#D1D5DB] pt-2 text-[9.5px] text-[#4B5563]">
            <p className="font-semibold text-[#111827]">Terms &amp; Declaration</p>
            <p className="mt-0.5">
              1. Whether tax is payable under reverse charge: No. 2. Certified that all details on
              this retail bill are accurate. 3. Physical canvas artworks ship in reinforced moisture-safe
              gallery packaging.
            </p>
          </div>
        </div>

        <div className="col-span-5 text-[10.5px]">
          <div className="flex justify-between border-b border-[#E5E7EB] px-3 py-1.5">
            <span className="text-[#4B5563]">Items Subtotal</span>
            <span className="tabular-nums font-medium text-[#111827]">{formatINR(subtotal)}</span>
          </div>
          {discount > 0 && (
            <div className="flex justify-between border-b border-[#E5E7EB] px-3 py-1.5 text-[#166534]">
              <span>
                Coupon Discount
                {order.pricing?.couponCode ? ` (${order.pricing.couponCode})` : ''}
              </span>
              <span className="tabular-nums font-medium">-{formatINR(discount)}</span>
            </div>
          )}
          <div className="flex justify-between border-b border-[#E5E7EB] px-3 py-1.5">
            <span className="text-[#4B5563]">Taxable Value</span>
            <span className="tabular-nums font-medium text-[#111827]">{formatINR(taxableValue)}</span>
          </div>
          <div className="flex justify-between border-b border-[#E5E7EB] px-3 py-1.5">
            <span className="text-[#4B5563]">GST / Taxes ({taxRate}%)</span>
            <span className="tabular-nums font-medium text-[#111827]">{formatINR(taxTotal)}</span>
          </div>
          <div className="flex justify-between border-b border-[#D1D5DB] px-3 py-1.5">
            <span className="text-[#4B5563]">Shipping &amp; Packaging</span>
            <span className="tabular-nums font-medium text-[#111827]">
              {shippingFee === 0 ? 'FREE (₹0)' : formatINR(shippingFee)}
            </span>
          </div>
          <div className="flex items-center justify-between bg-[#F3F4F6] px-3 py-2 text-xs font-bold text-[#111827]">
            <span>GRAND TOTAL (INR)</span>
            <span className="tabular-nums text-sm">{formatINR(grandTotal)}</span>
          </div>
        </div>
      </div>

      {/* Authorized Signatory & Computer-Generated Disclaimer */}
      <div className="mt-4 flex items-end justify-between border-t border-[#D1D5DB] pt-3 text-[9.5px] text-[#4B5563] break-inside-avoid">
        <p>
          This is a computer-generated e-commerce invoice and does not require a physical signature.
        </p>
        <div className="text-right">
          <p className="font-semibold text-[#111827]">For STORY ART Atelier Studio</p>
          <p className="mt-5 border-t border-[#9CA3AF] pt-1 font-medium text-[#374151]">
            Authorized Signatory
          </p>
        </div>
      </div>
    </article>
  );
}
