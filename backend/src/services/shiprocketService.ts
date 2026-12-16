import { env, integrationStatus } from '../config/env';
import { IOrder } from '../models/Order';

interface ShiprocketAuthCache {
  token: string;
  expiresAt: number;
}

let authCache: ShiprocketAuthCache | null = null;

const getShiprocketToken = async (): Promise<string | null> => {
  if (!integrationStatus.shiprocketConfigured) {
    return null;
  }

  if (authCache && authCache.expiresAt > Date.now() + 60_000) {
    return authCache.token;
  }

  const response = await fetch('https://apiv2.shiprocket.in/v1/external/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      email: env.shiprocketEmail,
      password: env.shiprocketPassword,
    }),
  });

  if (!response.ok) {
    const errText = await response.text();
    throw new Error(`Shiprocket auth failed (${response.status}): ${errText}`);
  }

  const json = (await response.json()) as { token?: string };
  if (!json.token) {
    throw new Error('Shiprocket token missing from auth response');
  }

  authCache = {
    token: json.token,
    expiresAt: Date.now() + 8 * 24 * 60 * 60 * 1000,
  };
  return json.token;
};

export const createShiprocketOrder = async (order: IOrder): Promise<{
  configured: boolean;
  shiprocketOrderId?: string;
  shiprocketShipmentId?: string;
  awbNumber?: string;
  courierName?: string;
  labelUrl?: string;
  message?: string;
}> => {
  const token = await getShiprocketToken();
  if (!token) {
    return {
      configured: false,
      message:
        'Shiprocket credentials (SHIPROCKET_EMAIL, SHIPROCKET_PASSWORD) are not configured. Shipment record created for manual courier assignment and tracking.',
    };
  }

  const addr = order.shippingAddressSnapshot;
  const physicalItems = order.items.filter((item) => item.productType !== 'digital');
  const totalWeightKg = Math.max(
    0.5,
    physicalItems.reduce((sum, i) => sum + (i.weightGrams || 800) * i.quantity, 0) / 1000
  );

  const payload = {
    order_id: order.orderNumber,
    order_date: order.createdAt.toISOString().slice(0, 16).replace('T', ' '),
    pickup_location: env.shiprocketPickupLocation,
    billing_customer_name: addr?.fullName || 'Customer',
    billing_last_name: '',
    billing_address: addr?.line1 || '',
    billing_address_2: addr?.line2 || '',
    billing_city: addr?.city || '',
    billing_pincode: addr?.postalCode || '',
    billing_state: addr?.state || '',
    billing_country: addr?.country || 'India',
    billing_email: addr?.email || order.guestEmail || 'customer@storyart.gallery',
    billing_phone: addr?.phone || order.guestPhone || '9999999999',
    shipping_is_billing: true,
    order_items: physicalItems.map((item) => ({
      name: item.title,
      sku: item.sku,
      units: item.quantity,
      selling_price: item.effectiveUnitPrice,
    })),
    payment_method: order.paymentMethod === 'cod' ? 'COD' : 'Prepaid',
    sub_total: order.pricing.grandTotal,
    length: 50,
    breadth: 40,
    height: 8,
    weight: Number(totalWeightKg.toFixed(2)),
  };

  const res = await fetch('https://apiv2.shiprocket.in/v1/external/orders/create/adhoc', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(payload),
  });

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Shiprocket create order failed (${res.status}): ${errText}`);
  }

  const data = (await res.json()) as {
    order_id?: number;
    shipment_id?: number;
    awb_code?: string;
    courier_name?: string;
  };

  return {
    configured: true,
    shiprocketOrderId: data.order_id ? String(data.order_id) : undefined,
    shiprocketShipmentId: data.shipment_id ? String(data.shipment_id) : undefined,
    awbNumber: data.awb_code || undefined,
    courierName: data.courier_name || 'Shiprocket Courier',
  };
};

export const fetchShiprocketTracking = async (awbNumber: string): Promise<{
  configured: boolean;
  trackingData?: unknown;
}> => {
  const token = await getShiprocketToken();
  if (!token) {
    return { configured: false };
  }

  const res = await fetch(
    `https://apiv2.shiprocket.in/v1/external/courier/track/awb/${encodeURIComponent(awbNumber)}`,
    {
      headers: { Authorization: `Bearer ${token}` },
    }
  );

  if (!res.ok) {
    return { configured: true, trackingData: null };
  }

  return {
    configured: true,
    trackingData: await res.json(),
  };
};
