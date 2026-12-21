import { getApiBaseUrl, getStoredAccessToken } from '@/lib/api';
import { OrderRecord } from '@/types';

export interface OrderPaymentDetailsInput {
  gatewayPaymentId?: string;
  gatewayOrderId?: string;
  upiVpa?: string;
  upiReferenceNumber?: string;
  paymentSubMethod?: string;
  paymentMethod?: string;
}

export interface OrderPaymentDisplay {
  modeLabel: string;
  fullStatusText: string;
  isUpi: boolean;
  transactionId?: string;
  gatewayOrderId?: string;
  upiVpa?: string;
  upiReferenceNumber?: string;
}

export function buildOrderPaymentDisplay(
  order: OrderRecord,
  paymentDetails?: OrderPaymentDetailsInput | null
): OrderPaymentDisplay {
  const ref = order.paymentRef;
  const rawMethod = String(
    paymentDetails?.paymentSubMethod ||
      paymentDetails?.paymentMethod ||
      ref?.paymentSubMethod ||
      ref?.paymentMethod ||
      order.paymentMethod ||
      'online'
  );
  const lower = rawMethod.toLowerCase();
  const upiVpa = paymentDetails?.upiVpa || ref?.upiVpa || undefined;
  const upiReferenceNumber =
    paymentDetails?.upiReferenceNumber || ref?.upiReferenceNumber || undefined;
  const transactionId =
    paymentDetails?.gatewayPaymentId ||
    ref?.gatewayPaymentId ||
    paymentDetails?.gatewayOrderId ||
    ref?.gatewayOrderId ||
    undefined;
  const gatewayOrderId =
    paymentDetails?.gatewayOrderId || ref?.gatewayOrderId || undefined;

  const isCod =
    order.paymentMethod === 'cod' ||
    lower === 'cod' ||
    lower.includes('cash on delivery');
  const isUpi =
    lower.includes('upi') ||
    lower.includes('gpay') ||
    lower.includes('google pay') ||
    Boolean(upiVpa) ||
    Boolean(upiReferenceNumber);

  let modeLabel = rawMethod;
  if (isCod) {
    modeLabel = 'Cash on Delivery (COD)';
  } else if (isUpi) {
    modeLabel = upiVpa
      ? `UPI / Google Pay (${upiVpa})`
      : rawMethod.toLowerCase() === 'upi'
        ? 'UPI / Google Pay'
        : rawMethod;
  } else if (lower === 'card') {
    modeLabel = 'Credit / Debit Card';
  } else if (lower === 'netbanking') {
    modeLabel = 'Net Banking';
  } else if (lower === 'wallet') {
    modeLabel = 'Digital Wallet';
  } else if (lower === 'razorpay') {
    modeLabel = 'Online Payment (Razorpay)';
  }

  let fullStatusText = 'Awaiting Payment Verification';
  if (isCod) {
    fullStatusText =
      order.paymentStatus === 'paid'
        ? 'Cash on Delivery (COD) — Settled & Paid Upon Delivery'
        : 'Cash on Delivery (COD) — Pay Upon Delivery';
  } else if (order.paymentStatus === 'paid') {
    fullStatusText = isUpi
      ? `Paid via ${modeLabel} — Payment Confirmed Online`
      : `Paid via ${modeLabel} — Payment Confirmed`;
  } else if (
    order.paymentStatus === 'refunded' ||
    order.paymentStatus === 'partially_refunded'
  ) {
    fullStatusText = `${modeLabel} — Refund Processed`;
  } else if (order.paymentStatus === 'failed') {
    fullStatusText = `${modeLabel} — Payment Attempt Failed`;
  } else {
    fullStatusText = `${modeLabel} — Awaiting Payment Confirmation`;
  }

  return {
    modeLabel,
    fullStatusText,
    isUpi,
    transactionId,
    gatewayOrderId,
    upiVpa,
    upiReferenceNumber,
  };
}

export function formatOrderDateAndTime(isoDate: string): {
  dateLabel: string;
  timeLabel: string;
  fullLabel: string;
} {
  const d = new Date(isoDate);
  const dateLabel = new Intl.DateTimeFormat('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    timeZone: 'Asia/Kolkata',
  }).format(d);
  const timeLabel = `${new Intl.DateTimeFormat('en-IN', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: true,
    timeZone: 'Asia/Kolkata',
  }).format(d)} IST`;

  return { dateLabel, timeLabel, fullLabel: `${dateLabel}, ${timeLabel}` };
}

export async function downloadOrderInvoicePdf(
  orderId: string,
  orderNumber: string,
  isAdmin = false
): Promise<void> {
  const token = getStoredAccessToken();
  const path = isAdmin
    ? `/admin/orders/${orderId}/invoice/pdf`
    : `/orders/${orderId}/invoice/pdf`;
  const res = await fetch(`${getApiBaseUrl()}${path}`, {
    method: 'GET',
    headers: token ? { Authorization: `Bearer ${token}` } : undefined,
    credentials: 'include',
  });

  if (!res.ok) {
    throw new Error('Unable to download invoice PDF right now.');
  }

  const blob = await res.blob();
  const url = window.URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = `STORYART-Invoice-${orderNumber}.pdf`;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.URL.revokeObjectURL(url);
}
