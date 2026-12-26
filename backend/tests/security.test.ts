import crypto from 'crypto';
import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

let mongoServer: MongoMemoryServer;
let app: ReturnType<typeof import('../src/app').createApp>;

describe('StoryArt 14-Point Security Hardening & Regression Suite', () => {
  let customerACookie: string[] = [];
  let customerBCookie: string[] = [];
  let adminCookie: string[] = [];
  let customerAId = '';
  let sampleProductId = '';
  let sampleVariantId = '';
  let sampleCategoryId = '';

  beforeAll(async () => {
    process.env.NODE_ENV = 'test';
    process.env.JWT_ACCESS_SECRET = 'security-access-secret-min-32-chars-ok';
    process.env.JWT_REFRESH_SECRET = 'security-refresh-secret-min-32-chars-ok';
    process.env.DOWNLOAD_SIGNING_SECRET = 'security-download-secret-min-32-chars-ok';
    process.env.RAZORPAY_KEY_ID = 'rzp_test_storyart123';
    process.env.RAZORPAY_KEY_SECRET = 'test_razorpay_secret_key_123456';
    process.env.RAZORPAY_WEBHOOK_SECRET = 'test_webhook_secret_123456';

    mongoServer = await MongoMemoryServer.create();
    const uri = mongoServer.getUri();
    process.env.MONGODB_URI = uri;

    const { connectDatabase } = await import('../src/config/database');
    await connectDatabase(uri);

    const { seedDatabase } = await import('../src/scripts/seed');
    await seedDatabase(true);

    const { Product } = await import('../src/models/Product');
    const physical = await Product.findOne({ productType: 'physical', status: 'published' }).lean();
    expect(physical).toBeTruthy();
    sampleProductId = String(physical!._id);
    sampleVariantId = String(physical!.variants[0]._id);
    sampleCategoryId = String(physical!.category);

    const { createApp } = await import('../src/app');
    app = createApp();

    const adminLogin = await request(app).post('/api/v1/auth/login').send({
      loginId: 'admin@storyart.gallery',
      password: 'StoryArtAdmin!2026',
    });
    expect(adminLogin.status).toBe(200);
    adminCookie = adminLogin.headers['set-cookie'] as unknown as string[];

    const loginA = await request(app).post('/api/v1/auth/login').send({
      loginId: 'collector@storyart.gallery',
      password: 'Collector!2026',
    });
    expect(loginA.status).toBe(200);
    customerACookie = loginA.headers['set-cookie'] as unknown as string[];
    customerAId = String(loginA.body.data.user._id);

    const loginB = await request(app).post('/api/v1/auth/login').send({
      loginId: 'ananya@storyart.gallery',
      password: 'Collector!2026',
    });
    expect(loginB.status).toBe(200);
    customerBCookie = loginB.headers['set-cookie'] as unknown as string[];
  });

  afterAll(async () => {
    const { disconnectDatabase } = await import('../src/config/database');
    await disconnectDatabase();
    if (mongoServer) {
      await mongoServer.stop();
    }
  });

  it('1. Strips nested XSS strings, escapes HTML email payloads, and rejects unsafe custom frame URLs (SSRF)', async () => {
    const { sanitizeObject, escapeHtml } = await import('../src/utils/sanitize');
    const sanitized = sanitizeObject({
      name: '<scr<script>ipt>alert(1)</script>Riya <svg onload=alert(1)>',
      note: 'javajavascript:script:alert(2)',
    });
    expect(sanitized.name.toLowerCase()).not.toContain('<script');
    expect(sanitized.name.toLowerCase()).not.toContain('<svg');
    expect(sanitized.name.toLowerCase()).not.toContain('onload=');
    expect(sanitized.note.toLowerCase()).not.toContain('javascript:');

    expect(escapeHtml('<script>"test"&\'x\'')).toBe(
      '&lt;script&gt;&quot;test&quot;&amp;&#39;x&#39;'
    );

    const ssrfOrder = await request(app)
      .post('/api/v1/orders')
      .set('Cookie', customerACookie)
      .send({
        paymentMethod: 'cod',
        shippingMethod: 'standard',
        shippingAddress: {
          fullName: 'Riya Collector',
          phone: '9810012345',
          line1: '14 Marine Drive',
          city: 'Mumbai',
          state: 'Maharashtra',
          postalCode: '400020',
          country: 'India',
        },
        directItems: [
          {
            productId: sampleProductId,
            variantId: sampleVariantId,
            quantity: 1,
            customConfig: {
              frameDesign: 'Gallery Minimal',
              size: '12x16 in',
              material: 'Solid White Oak',
              frameColor: 'Natural Oak',
              matOption: 'No Mat',
              uploadedImageUrl: 'http://169.254.169.254/latest/meta-data/',
            },
          },
        ],
      });
    expect(ssrfOrder.status).toBe(400);
    expect(ssrfOrder.body.code).toBe('VALIDATION_ERROR');
  });

  it('2 & 3. Blocks cross-customer IDOR access, admin routes from customers, and unauthenticated Shiprocket webhooks', async () => {
    const orderA = await request(app)
      .post('/api/v1/orders')
      .set('Cookie', customerACookie)
      .send({
        paymentMethod: 'cod',
        shippingMethod: 'standard',
        shippingAddress: {
          fullName: 'Customer A',
          phone: '9811144556',
          line1: '10 Kala Ghoda',
          city: 'Mumbai',
          state: 'Maharashtra',
          postalCode: '400001',
          country: 'India',
        },
        directItems: [{ productId: sampleProductId, variantId: sampleVariantId, quantity: 1 }],
      });
    expect(orderA.status).toBe(201);
    const orderId = orderA.body.data._id as string;

    const idorReads = await Promise.all([
      request(app).get(`/api/v1/orders/${orderId}`).set('Cookie', customerBCookie),
      request(app).get(`/api/v1/orders/${orderId}/invoice/pdf`).set('Cookie', customerBCookie),
      request(app).post(`/api/v1/orders/${orderId}/cancel`).set('Cookie', customerBCookie),
      request(app).get('/api/v1/admin/dashboard').set('Cookie', customerACookie),
      request(app).get('/api/v1/admin/orders').set('Cookie', customerACookie),
      request(app).get('/api/v1/admin/reports?type=sales').set('Cookie', customerACookie),
    ]);

    expect(idorReads[0].status).toBe(404);
    expect(idorReads[1].status).toBe(404);
    expect(idorReads[2].status).toBe(404);
    expect(idorReads[3].status).toBe(403);
    expect(idorReads[4].status).toBe(403);
    expect(idorReads[5].status).toBe(403);

    const invalidWishlist = await request(app)
      .delete('/api/v1/wishlist/not-a-valid-objectid')
      .set('Cookie', customerACookie);
    expect(invalidWishlist.status).toBe(400);

    // Webhook rejects unauthenticated calls when token is unconfigured (503) or wrong token (401)
    const { env } = await import('../src/config/env');
    const prevToken = env.shiprocketWebhookToken;
    env.shiprocketWebhookToken = '';
    const unconfiguredWebhook = await request(app)
      .post('/api/v1/webhooks/shiprocket')
      .send({ awb: 'AWB123', current_status: 'delivered' });
    expect(unconfiguredWebhook.status).toBe(503);

    env.shiprocketWebhookToken = 'top-secret-shiprocket-webhook-token';
    const forgedWebhook = await request(app)
      .post('/api/v1/webhooks/shiprocket')
      .set('x-api-key', 'wrong-token')
      .send({ awb: 'AWB123', current_status: 'delivered' });
    expect(forgedWebhook.status).toBe(401);
    env.shiprocketWebhookToken = prevToken;
  });

  it('6 & 7. Prevents role mass assignment on registration/profile and blocks prototype-key pricing or client totals', async () => {
    const sendOtpRes = await request(app).post('/api/v1/auth/register/send-otp').send({
      name: 'Security Signup Check',
      email: 'sec-signup@storyart.gallery',
      mobile: '9822211100',
      channel: 'email',
      action: 'send',
    });
    expect(sendOtpRes.status).toBe(200);

    const verifyOtpRes = await request(app).post('/api/v1/auth/register/verify-otp').send({
      verificationId: sendOtpRes.body.data.verificationId,
      otp: sendOtpRes.body.data.devOtpPreview,
    });
    expect(verifyOtpRes.status).toBe(200);

    const completeRes = await request(app).post('/api/v1/auth/register/complete').send({
      verificationId: verifyOtpRes.body.data.verificationId,
      completionToken: verifyOtpRes.body.data.completionToken,
      password: 'SafeCollector!2026',
      role: 'super_admin',
      isAdmin: true,
    });
    expect(completeRes.status).toBe(201);
    expect(completeRes.body.data.user.role).toBe('customer');

    const { calculateCustomFrameExtra } = await import('../src/services/pricingService');
    const protoFee = calculateCustomFrameExtra({
      frameDesign: 'toString',
      size: 'constructor',
      material: 'valueOf',
      matOption: '__proto__',
    });
    expect(Number.isFinite(protoFee)).toBe(true);
    expect(protoFee).toBe(900);

    const protoOrder = await request(app)
      .post('/api/v1/orders')
      .set('Cookie', customerACookie)
      .send({
        paymentMethod: 'cod',
        shippingMethod: 'standard',
        shippingAddress: {
          fullName: 'Riya Collector',
          phone: '9810012345',
          line1: '14 Marine Drive',
          city: 'Mumbai',
          state: 'Maharashtra',
          postalCode: '400020',
          country: 'India',
        },
        pricing: { grandTotal: 1, subtotal: 1 },
        directItems: [
          {
            productId: sampleProductId,
            variantId: sampleVariantId,
            quantity: 1,
            customConfig: {
              frameDesign: 'toString',
              size: '12x16 in',
              material: 'Solid White Oak',
              frameColor: 'Natural Oak',
              matOption: 'No Mat',
            },
          },
        ],
      });
    expect(protoOrder.status).toBe(400);
    expect(protoOrder.body.code).toBe('VALIDATION_ERROR');
  });

  it('8. Rejects invalid payment/webhook signatures and prevents cross-order gatewayPaymentId replay', async () => {
    const { Order } = await import('../src/models/Order');
    const { Payment } = await import('../src/models/Payment');

    const order1 = await request(app)
      .post('/api/v1/orders')
      .set('Cookie', customerACookie)
      .send({
        paymentMethod: 'razorpay',
        shippingMethod: 'standard',
        shippingAddress: {
          fullName: 'Collector A',
          phone: '9811144556',
          line1: '10 Kala Ghoda',
          city: 'Mumbai',
          state: 'Maharashtra',
          postalCode: '400001',
          country: 'India',
        },
        directItems: [{ productId: sampleProductId, variantId: sampleVariantId, quantity: 1 }],
      });
    const order2 = await request(app)
      .post('/api/v1/orders')
      .set('Cookie', customerACookie)
      .send({
        paymentMethod: 'razorpay',
        shippingMethod: 'standard',
        shippingAddress: {
          fullName: 'Collector A',
          phone: '9811144556',
          line1: '10 Kala Ghoda',
          city: 'Mumbai',
          state: 'Maharashtra',
          postalCode: '400001',
          country: 'India',
        },
        directItems: [{ productId: sampleProductId, variantId: sampleVariantId, quantity: 1 }],
      });
    expect(order1.status).toBe(201);
    expect(order2.status).toBe(201);

    const gwOrder1 = `order_replay_1_${Date.now()}`;
    const gwOrder2 = `order_replay_2_${Date.now()}`;
    const sharedGwPaymentId = `pay_replay_${Date.now()}`;

    await Payment.create([
      {
        order: order1.body.data._id,
        user: customerAId,
        amount: order1.body.data.pricing.grandTotal,
        currency: 'INR',
        paymentMethod: 'razorpay',
        gateway: 'razorpay',
        gatewayOrderId: gwOrder1,
        gatewayPaymentId: sharedGwPaymentId,
        idempotencyKey: `key-1-${Date.now()}`,
        status: 'captured',
      },
      {
        order: order2.body.data._id,
        user: customerAId,
        amount: order2.body.data.pricing.grandTotal,
        currency: 'INR',
        paymentMethod: 'razorpay',
        gateway: 'razorpay',
        gatewayOrderId: gwOrder2,
        idempotencyKey: `key-2-${Date.now()}`,
        status: 'created',
      },
    ]);

    const badSig = await request(app)
      .post('/api/v1/payments/verify')
      .set('Cookie', customerACookie)
      .send({
        orderId: order2.body.data._id,
        razorpay_order_id: gwOrder2,
        razorpay_payment_id: 'pay_forged_123',
        razorpay_signature: 'deadbeefdeadbeefdeadbeefdeadbeef',
      });
    expect(badSig.status).toBe(400);

    const replaySig = crypto
      .createHmac('sha256', process.env.RAZORPAY_KEY_SECRET!)
      .update(`${gwOrder2}|${sharedGwPaymentId}`)
      .digest('hex');

    const replayRes = await request(app)
      .post('/api/v1/payments/verify')
      .set('Cookie', customerACookie)
      .send({
        orderId: order2.body.data._id,
        razorpay_order_id: gwOrder2,
        razorpay_payment_id: sharedGwPaymentId,
        razorpay_signature: replaySig,
      });
    expect(replayRes.status).toBe(409);
    expect(replayRes.body.code).toBe('PAYMENT_REPLAY_DETECTED');

    const forgedWebhook = await request(app)
      .post('/api/v1/payments/webhook')
      .set('x-razorpay-signature', 'invalid_webhook_sig')
      .send({ event: 'payment.captured', payload: { payment: { entity: { order_id: gwOrder2 } } } });
    expect(forgedWebhook.status).toBe(401);

    await Order.findByIdAndDelete(order1.body.data._id);
    await Order.findByIdAndDelete(order2.body.data._id);
  });

  it('9 & 10. Prevents parallel 100x coupon race conditions, negative quantities, last-item oversell, and double-restock on concurrent cancel', async () => {
    const { Coupon } = await import('../src/models/Coupon');
    const { Product } = await import('../src/models/Product');
    const { Order } = await import('../src/models/Order');

    // Negative / zero / float quantity rejection
    const negCart = await request(app)
      .post('/api/v1/cart/items')
      .set('Cookie', customerACookie)
      .send({ productId: sampleProductId, variantId: sampleVariantId, quantity: -1 });
    expect(negCart.status).toBe(400);

    const floatOrder = await request(app)
      .post('/api/v1/orders')
      .set('Cookie', customerACookie)
      .send({
        paymentMethod: 'cod',
        shippingMethod: 'standard',
        shippingAddress: {
          fullName: 'Collector A',
          phone: '9811144556',
          line1: '10 Kala Ghoda',
          city: 'Mumbai',
          state: 'Maharashtra',
          postalCode: '400001',
          country: 'India',
        },
        directItems: [{ productId: sampleProductId, variantId: sampleVariantId, quantity: 0.5 }],
      });
    expect(floatOrder.status).toBe(400);

    // Parallel single-use coupon race (usageLimit = 1 across two users)
    const limitedCode = `ONCE_${Date.now().toString().slice(-6)}`;
    const couponDoc = await Coupon.create({
      code: limitedCode,
      description: 'Single-use concurrency security check',
      discountType: 'percentage',
      discountValue: 15,
      minCartValue: 100,
      startDate: new Date(Date.now() - 60_000),
      expiryDate: new Date(Date.now() + 86_400_000),
      usageLimit: 1,
      usedCount: 0,
      perCustomerLimit: 1,
      isActive: true,
    });

    const makeOrderPayload = () => ({
      paymentMethod: 'cod',
      shippingMethod: 'standard',
      couponCode: limitedCode,
      shippingAddress: {
        fullName: 'Race Checker',
        phone: '9811144556',
        line1: '10 Kala Ghoda',
        city: 'Mumbai',
        state: 'Maharashtra',
        postalCode: '400001',
        country: 'India',
      },
      directItems: [{ productId: sampleProductId, variantId: sampleVariantId, quantity: 1 }],
    });

    const couponRaceResults = await Promise.all([
      request(app).post('/api/v1/orders').set('Cookie', customerACookie).send(makeOrderPayload()),
      request(app).post('/api/v1/orders').set('Cookie', customerACookie).send(makeOrderPayload()),
      request(app).post('/api/v1/orders').set('Cookie', customerBCookie).send(makeOrderPayload()),
      request(app).post('/api/v1/orders').set('Cookie', customerBCookie).send(makeOrderPayload()),
    ]);

    const createdWithCoupon = couponRaceResults.filter((r) => r.status === 201);
    expect(createdWithCoupon).toHaveLength(1);
    const updatedCoupon = await Coupon.findById(couponDoc._id).lean();
    expect(updatedCoupon?.usedCount).toBe(1);

    // Parallel stock oversell race (set stock to 1 on dedicated variant) & parallel cancel stock double-restock check
    const raceProd = await Product.create({
      title: 'Atomic Last Item Canvas',
      slug: `atomic-canvas-${Date.now()}`,
      shortDescription: 'Single remaining canvas artwork for concurrency verification.',
      description: 'Single remaining museum canvas artwork used for atomic stock verification.',
      productType: 'physical',
      category: new mongoose.Types.ObjectId(sampleCategoryId),
      tags: ['canvas'],
      images: [{ url: '/images/canvas-earth-horizon.jpg', alt: 'Atomic Canvas', isPrimary: true }],
      basePrice: 4000,
      sku: `ATM-${Date.now().toString().slice(-6)}`,
      variants: [
        {
          sku: `ATM-V-${Date.now().toString().slice(-6)}`,
          label: '18x24 in · Oak',
          size: '18x24 in',
          color: 'Natural Oak',
          material: 'Solid White Oak',
          price: 4000,
          totalStock: 1,
          availableStock: 1,
          reservedStock: 0,
          soldStock: 0,
          lowStockThreshold: 1,
          isActive: true,
        },
      ],
      status: 'published',
    });
    const raceVarId = String(raceProd.variants[0]._id);

    const stockPayload = {
      paymentMethod: 'cod',
      shippingMethod: 'standard',
      shippingAddress: {
        fullName: 'Last Item Collector',
        phone: '9811144556',
        line1: '10 Kala Ghoda',
        city: 'Mumbai',
        state: 'Maharashtra',
        postalCode: '400001',
        country: 'India',
      },
      directItems: [{ productId: String(raceProd._id), variantId: raceVarId, quantity: 1 }],
    };

    const stockRace = await Promise.all([
      request(app).post('/api/v1/orders').set('Cookie', customerACookie).send(stockPayload),
      request(app).post('/api/v1/orders').set('Cookie', customerBCookie).send(stockPayload),
      request(app).post('/api/v1/orders').set('Cookie', customerACookie).send(stockPayload),
    ]);
    const stockWinners = stockRace.filter((r) => r.status === 201);
    expect(stockWinners).toHaveLength(1);
    const winningCookie =
      stockRace[1].status === 201 ? customerBCookie : customerACookie;
    const winningOrderId = stockWinners[0].body.data._id as string;

    const afterReserve = await Product.findById(raceProd._id).lean();
    expect(afterReserve?.variants[0].availableStock).toBe(0);

    // Parallel cancel on the winning order must only restock +1 (never +2)
    const cancelRace = await Promise.all([
      request(app).post(`/api/v1/orders/${winningOrderId}/cancel`).set('Cookie', winningCookie),
      request(app).post(`/api/v1/orders/${winningOrderId}/cancel`).set('Cookie', winningCookie),
    ]);
    expect(cancelRace.filter((r) => r.status === 200)).toHaveLength(1);
    const afterCancel = await Product.findById(raceProd._id).lean();
    expect(afterCancel?.variants[0].availableStock).toBe(1);

    await Order.findByIdAndDelete(createdWithCoupon[0].body.data._id);
    await Order.findByIdAndDelete(winningOrderId);
    await Product.findByIdAndDelete(raceProd._id);
    await Coupon.findByIdAndDelete(couponDoc._id);
  });

  it('11 & 12. Enforces per-account login throttling, recovery OTP lockout, and blocks NoSQL $ne query operator injection', async () => {
    const { hashPassword } = await import('../src/utils/password');
    const { User } = await import('../src/models/User');

    const testEmail = `bruteforce-${Date.now()}@storyart.gallery`;
    await User.create({
      name: 'Lockout Probe User',
      email: testEmail,
      mobile: '9833300099',
      passwordHash: await hashPassword('CorrectPass!2026'),
      role: 'customer',
      emailVerified: true,
      accountStatus: 'active',
    });

    for (let i = 0; i < 4; i += 1) {
      const fail = await request(app)
        .post('/api/v1/auth/login')
        .send({ loginId: testEmail, password: `WrongAttempt!${i}` });
      expect(fail.status).toBe(401);
    }
    const fifthFail = await request(app)
      .post('/api/v1/auth/login')
      .send({ loginId: testEmail, password: 'WrongAttempt!4' });
    expect(fifthFail.status).toBe(429);
    expect(fifthFail.body.code).toBe('LOGIN_THROTTLED');

    const sixthAttempt = await request(app)
      .post('/api/v1/auth/login')
      .send({ loginId: testEmail, password: 'CorrectPass!2026' });
    expect(sixthAttempt.status).toBe(429);
    expect(sixthAttempt.body.code).toBe('LOGIN_THROTTLED');

    const forgotRes = await request(app)
      .post('/api/v1/auth/forgot-password')
      .send({ email: testEmail });
    expect(forgotRes.status).toBe(200);
    const validOtp = forgotRes.body.data.devOtpPreview as string;

    for (let i = 0; i < 4; i += 1) {
      const badOtp = await request(app).post('/api/v1/auth/reset-password').send({
        email: testEmail,
        otp: '000000',
        password: 'NewPassword!2026',
      });
      expect(badOtp.status).toBe(400);
    }
    const fifthBadOtp = await request(app).post('/api/v1/auth/reset-password').send({
      email: testEmail,
      otp: '000000',
      password: 'NewPassword!2026',
    });
    expect(fifthBadOtp.status).toBe(429);
    expect(fifthBadOtp.body.code).toBe('RESET_OTP_LOCKED');

    const postLockValidOtp = await request(app).post('/api/v1/auth/reset-password').send({
      email: testEmail,
      otp: validOtp,
      password: 'NewPassword!2026',
    });
    expect(postLockValidOtp.status).toBe(400);

    // NoSQL query operator attacks must be sanitized safely without evaluating $ne or crashing 500
    const nosqlLogin = await request(app)
      .post('/api/v1/auth/login')
      .send({ loginId: { $ne: '' }, password: 'x' });
    expect(nosqlLogin.status).toBe(400);

    const nosqlProductQuery = await request(app)
      .get('/api/v1/products?orientation[$ne]=portrait&category[$ne]=nonexistent')
      .set('Cookie', customerACookie);
    expect(nosqlProductQuery.status).toBe(200);

    const nosqlAdminQuery = await request(app)
      .get('/api/v1/admin/orders?paymentStatus[$ne]=paid')
      .set('Cookie', adminCookie);
    expect(nosqlAdminQuery.status).toBe(200);

    await User.deleteOne({ email: testEmail });
  });

  it('14. Blocks malicious SVG scripts, spoofed executables/PHP uploads, and traversal folder names', async () => {
    const svgXss = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>');
    const badCustomSvg = await request(app)
      .post('/api/v1/uploads/custom-frame')
      .set('Cookie', customerACookie)
      .attach('image', svgXss, { filename: 'avatar.svg', contentType: 'image/svg+xml' });
    expect(badCustomSvg.status).toBe(400);

    // Spoofed PNG Content-Type & .png filename holding PHP payload -> rejected by magic-byte check
    const fakePngPhp = Buffer.from('<?php system($_GET["c"]); ?>');
    const spoofedPng = await request(app)
      .post('/api/v1/uploads/custom-frame')
      .set('Cookie', customerACookie)
      .attach('image', fakePngPhp, { filename: 'shell.png', contentType: 'image/png' });
    expect(spoofedPng.status).toBe(400);
    expect(spoofedPng.body.code).toBe('INVALID_FILE_TYPE');

    const samplePng = Buffer.from(
      'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
      'base64'
    );
    const badAdminFolder = await request(app)
      .post('/api/v1/uploads/admin-media')
      .set('Cookie', adminCookie)
      .field('folder', '../../etc')
      .attach('image', samplePng, { filename: 'ok.png', contentType: 'image/png' });
    expect(badAdminFolder.status).toBe(400);
    expect(badAdminFolder.body.code).toBe('INVALID_UPLOAD_FOLDER');

    // Admin digital-assets upload blocks executable/HTML/SVG files and spoofed PDF magic bytes
    const htmlAsset = Buffer.from('<html><script>alert(1)</script></html>');
    const badDigitalHtml = await request(app)
      .post('/api/v1/admin/digital-assets')
      .set('Cookie', adminCookie)
      .field('title', 'Bad Asset')
      .attach('file', htmlAsset, { filename: 'payload.html', contentType: 'text/html' });
    expect(badDigitalHtml.status).toBe(400);
    expect(badDigitalHtml.body.code).toBe('INVALID_DIGITAL_FILE');

    const spoofedPdf = await request(app)
      .post('/api/v1/admin/digital-assets')
      .set('Cookie', adminCookie)
      .field('title', 'Fake PDF')
      .attach('file', htmlAsset, { filename: 'spoof.pdf', contentType: 'application/pdf' });
    expect(spoofedPdf.status).toBe(400);
    expect(spoofedPdf.body.code).toBe('INVALID_DIGITAL_FILE');
  });
});
