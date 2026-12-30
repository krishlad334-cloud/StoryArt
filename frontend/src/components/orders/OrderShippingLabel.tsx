'use client';

import React from 'react';
import { BarcodeSvg } from '@/components/orders/BarcodeSvg';
import { formatOrderDateAndTime } from '@/lib/invoice';
import { BRAND_INFO } from '@/lib/siteConfig';
import { formatINR } from '@/lib/utils';
import { OrderRecord } from '@/types';

interface Props {
  order: OrderRecord;
}

/**
 * 4x6-inch courier-ready shipping & dispatch parcel label with Order ID barcode,
 * destination PIN highlight, prepaid/COD collection amount, and sender details.
 */
export function OrderShippingLabel({ order }: Props) {
  const shipping = order.shippingAddressSnapshot;
  const { dateLabel } = formatOrderDateAndTime(order.createdAt);
  const isCod = order.paymentMethod === 'cod';
  const physicalCount = order.items
    .filter((i) => i.productType !== 'digital')
    .reduce((sum, i) => sum + i.quantity, 0);

  return (
    <article
      aria-label={`Shipping Label for ${order.orderNumber}`}
      className="mx-auto w-full max-w-[105mm] border-2 border-[#111827] bg-white p-4 text-[11px] leading-[1.4] text-[#111827]"
    >
      <div className="flex items-center justify-between border-b-2 border-[#111827] pb-2.5">
        <div>
          <p className="text-sm font-extrabold tracking-[0.14em]">STORY ART DISPATCH</p>
          <p className="text-[9.5px] text-[#4B5563]">Insured Canvas Art Parcel</p>
        </div>
        <span className="border border-[#111827] px-2 py-0.5 text-[10px] font-bold uppercase">
          {isCod ? `COD · Collect ${formatINR(order.pricing.grandTotal)}` : 'PREPAID'}
        </span>
      </div>

      {/* Recipient Address */}
      <div className="border-b border-[#111827] py-3">
        <p className="text-[9px] font-bold uppercase tracking-widest text-[#4B5563]">
          Deliver To (Ship To)
        </p>
        <p className="mt-1 text-sm font-bold">{shipping?.fullName || order.user?.name || 'Patron'}</p>
        <p>{shipping?.line1 || 'Address on file'}</p>
        {shipping?.line2 && <p>{shipping.line2}</p>}
        <p className="font-semibold">
          {shipping?.city || ''}, {shipping?.state || ''} —{' '}
          <span className="text-sm font-extrabold underline">{shipping?.postalCode || ''}</span>
        </p>
        <p className="mt-1 font-medium">
          Phone: {shipping?.phone || order.guestPhone || order.user?.mobile || '—'}
        </p>
      </div>

      {/* Barcode & AWB Block */}
      <div className="flex flex-col items-center border-b border-[#111827] py-3 text-center">
        <div className="w-[74mm]">
          <BarcodeSvg value={order.orderNumber} />
        </div>
        <p className="mt-1 font-mono text-xs font-bold">{order.orderNumber}</p>
        {order.shipmentRef?.awbNumber && (
          <p className="mt-0.5 font-mono text-[10px]">
            Courier: {order.shipmentRef.courierName} · AWB: {order.shipmentRef.awbNumber}
          </p>
        )}
      </div>

      {/* Package Metadata */}
      <div className="grid grid-cols-2 gap-2 border-b border-[#111827] py-2.5 text-[10px]">
        <div>
          <span className="text-[#4B5563]">Pieces:</span>{' '}
          <strong>{Math.max(1, physicalCount)} item(s)</strong>
        </div>
        <div className="text-right">
          <span className="text-[#4B5563]">Order Date:</span> <strong>{dateLabel}</strong>
        </div>
        <div className="col-span-2 truncate">
          <span className="text-[#4B5563]">Contents:</span>{' '}
          {order.items.map((i) => `${i.title} ×${i.quantity}`).join(', ')}
        </div>
      </div>

      {/* Return / Ship From Address */}
      <div className="pt-2.5 text-[9.5px] text-[#374151]">
        <p className="font-bold uppercase tracking-wider text-[#111827]">Return / Origin Studio</p>
        <p>{BRAND_INFO.studioName} · {BRAND_INFO.fullAddress}</p>
        <p className="mt-0.5 font-semibold">HANDLE WITH CARE · DO NOT FOLD CANVAS PARCEL</p>
      </div>
    </article>
  );
}
