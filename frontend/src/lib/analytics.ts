import { getApiBaseUrl } from './api';

export const GA_MEASUREMENT_ID = (process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID || '').trim();

declare global {
  interface Window {
    dataLayer?: unknown[];
    gtag?: (...args: unknown[]) => void;
  }
}

export function trackAnalyticsEvent(eventName: string, params?: Record<string, unknown>): void {
  if (typeof window === 'undefined' || !GA_MEASUREMENT_ID) return;
  try {
    window.gtag?.('event', eventName, params || {});
  } catch {
    // Ignore analytics errors
  }
}

export function trackViewItem(params: {
  id: string;
  title: string;
  price: number;
  category?: string;
}): void {
  trackAnalyticsEvent('view_item', {
    currency: 'INR',
    value: params.price,
    items: [
      {
        item_id: params.id,
        item_name: params.title,
        item_category: params.category || 'Canvas Art',
        price: params.price,
      },
    ],
  });
}

export function trackAddToCart(params: {
  id: string;
  title: string;
  price: number;
  quantity: number;
  variant?: string;
}): void {
  trackAnalyticsEvent('add_to_cart', {
    currency: 'INR',
    value: params.price * params.quantity,
    items: [
      {
        item_id: params.id,
        item_name: params.title,
        item_variant: params.variant,
        price: params.price,
        quantity: params.quantity,
      },
    ],
  });
}

export function trackBeginCheckout(valueInr: number, itemCount: number): void {
  trackAnalyticsEvent('begin_checkout', {
    currency: 'INR',
    value: valueInr,
    item_count: itemCount,
  });
}

export function trackPurchase(params: {
  transactionId: string;
  valueInr: number;
  taxInr?: number;
  shippingInr?: number;
  coupon?: string;
}): void {
  trackAnalyticsEvent('purchase', {
    transaction_id: params.transactionId,
    currency: 'INR',
    value: params.valueInr,
    tax: params.taxInr ?? 0,
    shipping: params.shippingInr ?? 0,
    ...(params.coupon ? { coupon: params.coupon } : {}),
  });
}

export function reportClientError(payload: {
  message: string;
  digest?: string;
  source?: string;
}): void {
  if (typeof window === 'undefined') return;
  try {
    const endpoint = `${getApiBaseUrl()}/telemetry/client-error`;
    void fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      keepalive: true,
      body: JSON.stringify({
        message: String(payload.message || 'Unknown error').slice(0, 380),
        digest: payload.digest,
        path: window.location.pathname.slice(0, 220),
        source: payload.source || 'error_boundary',
      }),
    }).catch(() => undefined);
  } catch {
    // Telemetry must never crash recovery UI
  }
}
