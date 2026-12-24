import crypto from 'crypto';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import * as razorpayService from '../src/services/razorpayService';

describe('Razorpay Service & Verification Helpers', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('verifies valid Razorpay checkout and webhook HMAC SHA-256 signatures', () => {
    const orderId = 'order_test_12345';
    const paymentId = 'pay_test_67890';
    const keySecret = 'rzp_test_secret_unit';

    const validCheckoutSig = crypto
      .createHmac('sha256', keySecret)
      .update(`${orderId}|${paymentId}`)
      .digest('hex');

    expect(
      razorpayService.verifyRazorpayPaymentSignature(orderId, paymentId, validCheckoutSig, keySecret)
    ).toBe(true);
    expect(
      razorpayService.verifyRazorpayPaymentSignature(orderId, paymentId, '0'.repeat(64), keySecret)
    ).toBe(false);

    const rawBody = JSON.stringify({ event: 'payment.captured' });
    const webhookSecret = 'whsec_test_secret';
    const validWebhookSig = crypto
      .createHmac('sha256', webhookSecret)
      .update(rawBody)
      .digest('hex');

    expect(
      razorpayService.verifyRazorpayWebhookSignature(rawBody, validWebhookSig, webhookSecret)
    ).toBe(true);
    expect(
      razorpayService.verifyRazorpayWebhookSignature(rawBody, 'invalid', webhookSecret)
    ).toBe(false);
  });

  it('automatically captures authorized Razorpay payments matching expected order amount', async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      order_id: 'order_auth_1',
      amount: 549000,
      currency: 'INR',
      status: 'authorized',
    });
    const captureMock = vi.fn().mockResolvedValue({
      id: 'pay_auth_1',
      status: 'captured',
    });

    const mockClient = {
      payments: {
        fetch: fetchMock,
        capture: captureMock,
      },
    } as never;

    const ok = await razorpayService.isRazorpayPaymentCaptured(
      {
        orderId: 'order_auth_1',
        paymentId: 'pay_auth_1',
        amountPaise: 549000,
        currency: 'INR',
      },
      mockClient
    );

    expect(ok).toBe(true);
    expect(captureMock).toHaveBeenCalledWith('pay_auth_1', 549000, 'INR');
  });
});
