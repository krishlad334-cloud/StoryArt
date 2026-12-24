import crypto from 'crypto';
import Razorpay from 'razorpay';
import { env, integrationStatus } from '../config/env';
import { AppError } from '../utils/AppError';

let razorpayInstance: Razorpay | null = null;

export const getRazorpayClient = (): Razorpay | null => {
  if (!integrationStatus.razorpayConfigured) {
    return null;
  }
  if (!razorpayInstance) {
    razorpayInstance = new Razorpay({
      key_id: env.razorpayKeyId,
      key_secret: env.razorpayKeySecret,
    });
  }
  return razorpayInstance;
};

export const createGatewayOrder = async (params: {
  amountInr: number;
  receipt: string;
  notes?: Record<string, string>;
}): Promise<{
  configured: boolean;
  gatewayOrderId?: string;
  amountPaise: number;
  currency: string;
  keyId?: string;
  message?: string;
}> => {
  const amountPaise = Math.round(params.amountInr * 100);
  const client = getRazorpayClient();

  if (!client) {
    return {
      configured: false,
      amountPaise,
      currency: 'INR',
      message:
        'Razorpay credentials (RAZORPAY_KEY_ID, RAZORPAY_KEY_SECRET) are not configured. Configure Razorpay Test/Live keys in backend/.env to process online payments.',
    };
  }

  try {
    const order = await client.orders.create({
      amount: amountPaise,
      currency: 'INR',
      receipt: params.receipt,
      notes: params.notes,
    });

    return {
      configured: true,
      gatewayOrderId: order.id,
      amountPaise: Number(order.amount),
      currency: order.currency,
      keyId: env.razorpayKeyId,
    };
  } catch (err) {
    const sdkErr = err as {
      statusCode?: number;
      message?: string;
      error?: { description?: string; reason?: string; code?: string };
    };
    const description =
      sdkErr?.error?.description ||
      sdkErr?.error?.reason ||
      sdkErr?.message ||
      'Unable to initialize Razorpay payment order';
    const status =
      sdkErr?.statusCode && sdkErr.statusCode >= 400 && sdkErr.statusCode < 500 ? 400 : 502;
    throw new AppError(description, status, 'RAZORPAY_GATEWAY_ERROR');
  }
};

export const isRazorpayPaymentCaptured = async (
  params: {
    orderId: string;
    paymentId: string;
    amountPaise: number;
    currency: string;
  },
  clientOverride?: Razorpay | null
): Promise<boolean> => {
  const client = clientOverride === undefined ? getRazorpayClient() : clientOverride;
  if (!client) return false;

  const payment = await client.payments.fetch(params.paymentId);
  if (
    payment.order_id !== params.orderId ||
    Number(payment.amount) !== params.amountPaise ||
    payment.currency !== params.currency
  ) {
    return false;
  }

  if (payment.status === 'captured') {
    return true;
  }

  if (payment.status === 'authorized') {
    try {
      const captured = await client.payments.capture(
        params.paymentId,
        params.amountPaise,
        params.currency
      );
      return captured.status === 'captured';
    } catch {
      return false;
    }
  }

  return false;
};

export const getRazorpayPaymentMetadata = async (
  paymentId: string
): Promise<{
  method?: string;
  vpa?: string;
  rrn?: string;
  bank?: string;
  wallet?: string;
  cardId?: string;
  cardLast4?: string;
  cardNetwork?: string;
  cardType?: string;
} | null> => {
  const client = getRazorpayClient();
  if (!client) return null;
  try {
    const payment = (await client.payments.fetch(paymentId)) as unknown as {
      method?: string;
      vpa?: string;
      bank?: string;
      wallet?: string;
      card_id?: string;
      card?: {
        last4?: string;
        network?: string;
        type?: string;
      };
      acquirer_data?: {
        rrn?: string;
        upi_transaction_id?: string;
        bank_transaction_id?: string;
        auth_code?: string;
      };
    };
    const rrn =
      payment.acquirer_data?.rrn ||
      payment.acquirer_data?.upi_transaction_id ||
      payment.acquirer_data?.bank_transaction_id ||
      payment.acquirer_data?.auth_code;

    return {
      method: payment.method ? String(payment.method) : undefined,
      vpa: payment.vpa ? String(payment.vpa) : undefined,
      rrn: rrn ? String(rrn) : undefined,
      bank: payment.bank ? String(payment.bank) : undefined,
      wallet: payment.wallet ? String(payment.wallet) : undefined,
      cardId: payment.card_id ? String(payment.card_id) : undefined,
      cardLast4: payment.card?.last4 ? String(payment.card.last4) : undefined,
      cardNetwork: payment.card?.network ? String(payment.card.network) : undefined,
      cardType: payment.card?.type ? String(payment.card.type) : undefined,
    };
  } catch {
    return null;
  }
};

export const verifyRazorpayPaymentSignature = (
  razorpayOrderId: string,
  razorpayPaymentId: string,
  razorpaySignature: string,
  secretOverride?: string
): boolean => {
  const secret = secretOverride || env.razorpayKeySecret;
  if (!secret) return false;
  const expected = crypto
    .createHmac('sha256', secret)
    .update(`${razorpayOrderId}|${razorpayPaymentId}`)
    .digest('hex');

  if (expected.length !== razorpaySignature.length) return false;
  return crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(razorpaySignature));
};

export const verifyRazorpayWebhookSignature = (
  rawBody: string | Buffer,
  signatureHeader: string,
  secretOverride?: string
): boolean => {
  const secret = secretOverride || env.razorpayWebhookSecret;
  if (!secret || !signatureHeader) return false;
  const expected = crypto.createHmac('sha256', secret).update(rawBody).digest('hex');
  if (expected.length !== signatureHeader.length) return false;
  return crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(signatureHeader));
};

export const initiateRazorpayRefund = async (
  gatewayPaymentId: string,
  amountInr: number,
  notes?: Record<string, string>
): Promise<{ configured: boolean; refundId?: string; status: string; message?: string }> => {
  const client = getRazorpayClient();
  if (!client) {
    return {
      configured: false,
      status: 'pending_configuration',
      message: 'Razorpay credentials not configured. Refund recorded for manual reconciliation.',
    };
  }

  const refund = await client.payments.refund(gatewayPaymentId, {
    amount: Math.round(amountInr * 100),
    notes,
  });

  return {
    configured: true,
    refundId: refund.id,
    status: refund.status || 'processed',
  };
};
