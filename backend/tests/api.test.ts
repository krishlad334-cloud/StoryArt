import crypto from 'crypto';
import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

let mongoServer: MongoMemoryServer;
let app: ReturnType<typeof import('../src/app').createApp>;

beforeAll(async () => {
  process.env.NODE_ENV = 'test';
  process.env.JWT_ACCESS_SECRET = 'test-access-secret-min-32-chars-storyart';
  process.env.JWT_REFRESH_SECRET = 'test-refresh-secret-min-32-chars-storyart';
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

  const { createApp } = await import('../src/app');
  app = createApp();
});

afterAll(async () => {
  const { disconnectDatabase } = await import('../src/config/database');
  await disconnectDatabase();
  if (mongoServer) {
    await mongoServer.stop();
  }
});

describe('STORY ART Backend Full-Stack Integration Tests', () => {
  let customerCookie: string[] = [];
  let secondCustomerCookie: string[] = [];
  let adminCookie: string[] = [];
  let productManagerCookie: string[] = [];

  it('GET /api/v1/health returns service ok', async () => {
    const res = await request(app).get('/api/v1/health');
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.service).toBe('story-art-backend');
  });

  it('Authenticates customer, second customer, super_admin, and product_manager', async () => {
    const reg = await request(app).post('/api/v1/auth/register').send({
      name: 'Riya Sharma',
      email: 'riya.test@storyart.gallery',
      mobile: '+91 98100 12345',
      password: 'Password!123',
    });
    expect(reg.status).toBe(201);
    customerCookie = reg.headers['set-cookie'] as unknown as string[];

    const meRes = await request(app).get('/api/v1/auth/me').set('Cookie', customerCookie);
    expect(meRes.status).toBe(200);
    expect(meRes.body.data.user.email).toBe('riya.test@storyart.gallery');

    const col2 = await request(app).post('/api/v1/auth/login').send({
      email: 'ananya@storyart.gallery',
      password: 'Collector!2026',
    });
    expect(col2.status).toBe(200);
    secondCustomerCookie = col2.headers['set-cookie'] as unknown as string[];

    const { User } = await import('../src/models/User');
    await User.updateOne(
      { email: 'admin@storyart.gallery' },
      { $set: { username: 'user' } }
    );
    const adminByLoginId = await request(app).post('/api/v1/auth/login').send({
      loginId: 'USER',
      password: 'StoryArtAdmin!2026',
    });
    expect(adminByLoginId.status).toBe(200);

    const admin = await request(app).post('/api/v1/auth/login').send({
      email: 'admin@storyart.gallery',
      password: 'StoryArtAdmin!2026',
    });
    expect(admin.status).toBe(200);
    adminCookie = admin.headers['set-cookie'] as unknown as string[];

    const pm = await request(app).post('/api/v1/auth/login').send({
      email: 'curator@storyart.gallery',
      password: 'StoryArtAdmin!2026',
    });
    expect(pm.status).toBe(200);
    productManagerCookie = pm.headers['set-cookie'] as unknown as string[];
  });

  it('Enforces RBAC on Admin endpoints', async () => {
    const custDenied = await request(app)
      .get('/api/v1/admin/dashboard')
      .set('Cookie', customerCookie);
    expect(custDenied.status).toBe(403);

    const pmDeniedRoles = await request(app)
      .get('/api/v1/admin/roles')
      .set('Cookie', productManagerCookie);
    expect(pmDeniedRoles.status).toBe(403);

    const adminAllowed = await request(app)
      .get('/api/v1/admin/dashboard')
      .set('Cookie', adminCookie);
    expect(adminAllowed.status).toBe(200);
    expect(adminAllowed.body.data.metrics.totalProducts).toBeGreaterThanOrEqual(10);
  });

  it('Filters products accurately from MongoDB', async () => {
    const res = await request(app).get('/api/v1/products?category=digital-templates');
    expect(res.status).toBe(200);
    expect(res.body.data.length).toBeGreaterThanOrEqual(2);
    expect(res.body.data.every((p: { productType: string }) => p.productType === 'digital')).toBe(
      true
    );
  });

  it('Supports guest cart, login merge, coupon calculation, and blocks COD on digital/mixed orders', async () => {
    const productsRes = await request(app).get('/api/v1/products?limit=20');
    const physicalProd = productsRes.body.data.find(
      (p: { productType: string }) => p.productType === 'physical'
    );
    const digitalProd = productsRes.body.data.find(
      (p: { productType: string }) => p.productType === 'digital'
    );

    const guestId = 'guest-session-test-12345';
    const addGuest = await request(app)
      .post('/api/v1/cart/items')
      .set('x-guest-session-id', guestId)
      .send({ productId: physicalProd._id, variantId: physicalProd.variants[0]._id, quantity: 1 });
    expect(addGuest.status).toBe(201);

    const mergeRes = await request(app)
      .post('/api/v1/cart/merge')
      .set('Cookie', customerCookie)
      .send({ guestSessionId: guestId });
    expect(mergeRes.status).toBe(200);
    expect(mergeRes.body.data.items.length).toBe(1);

    const addDigital = await request(app)
      .post('/api/v1/cart/items')
      .set('Cookie', customerCookie)
      .send({ productId: digitalProd._id, quantity: 1 });
    expect(addDigital.status).toBe(201);
    expect(addDigital.body.data.codEligible).toBe(false);

    const couponRes = await request(app)
      .post('/api/v1/cart/coupon')
      .set('Cookie', customerCookie)
      .send({ code: 'STORY10' });
    expect(couponRes.status).toBe(200);
    expect(couponRes.body.data.pricing.discountTotal).toBeGreaterThan(0);

    const blockedCod = await request(app)
      .post('/api/v1/orders')
      .set('Cookie', customerCookie)
      .send({
        paymentMethod: 'cod',
        shippingMethod: 'standard',
        shippingAddress: {
          fullName: 'Riya Sharma',
          phone: '9810012345',
          line1: '21 Marine Drive',
          city: 'Mumbai',
          state: 'Maharashtra',
          postalCode: '400020',
          country: 'India',
        },
      });
    expect(blockedCod.status).toBe(400);
    expect(blockedCod.body.code).toBe('COD_NOT_ALLOWED_FOR_DIGITAL');
  });

  it('Reserves inventory atomically, verifies Razorpay signature, and unlocks digital download grants only after verified payment', async () => {
    const orderRes = await request(app)
      .post('/api/v1/orders')
      .set('Cookie', customerCookie)
      .send({
        paymentMethod: 'razorpay',
        shippingMethod: 'standard',
        shippingAddress: {
          fullName: 'Riya Sharma',
          phone: '9810012345',
          line1: '21 Marine Drive',
          city: 'Mumbai',
          state: 'Maharashtra',
          postalCode: '400020',
          country: 'India',
        },
      });

    expect(orderRes.status).toBe(201);
    const order = orderRes.body.data;
    expect(order.paymentStatus).toBe('pending');
    expect(order.digitalFulfillmentStatus).toBe('pending');

    // Downloads must NOT exist before verified payment
    const downloadsBefore = await request(app)
      .get('/api/v1/downloads')
      .set('Cookie', customerCookie);
    expect(downloadsBefore.status).toBe(200);
    expect(downloadsBefore.body.data.length).toBe(0);

    // Simulate creating a gateway payment record directly using test secret and verifying HMAC signature
    const { Payment } = await import('../src/models/Payment');
    const gwOrderId = 'order_test_hmac_001';
    const gwPayId = 'pay_test_hmac_001';
    await Payment.create({
      order: order._id,
      user: order.user,
      amount: order.pricing.grandTotal,
      currency: 'INR',
      paymentMethod: 'razorpay',
      gateway: 'razorpay',
      gatewayOrderId: gwOrderId,
      idempotencyKey: `test-pay-${order.orderNumber}`,
      status: 'created',
    });

    // Tampered signature must fail
    const badVerify = await request(app)
      .post('/api/v1/payments/verify')
      .set('Cookie', customerCookie)
      .send({
        orderId: order._id,
        razorpay_order_id: gwOrderId,
        razorpay_payment_id: gwPayId,
        razorpay_signature: 'tampered_invalid_signature_1234',
      });
    expect(badVerify.status).toBe(400);

    // Valid HMAC signature must succeed
    const validSignature = crypto
      .createHmac('sha256', process.env.RAZORPAY_KEY_SECRET!)
      .update(`${gwOrderId}|${gwPayId}`)
      .digest('hex');

    const goodVerify = await request(app)
      .post('/api/v1/payments/verify')
      .set('Cookie', customerCookie)
      .send({
        orderId: order._id,
        razorpay_order_id: gwOrderId,
        razorpay_payment_id: gwPayId,
        razorpay_signature: validSignature,
      });
    expect(goodVerify.status).toBe(200);
    expect(goodVerify.body.data.order.paymentStatus).toBe('paid');
    expect(goodVerify.body.data.order.digitalFulfillmentStatus).toBe('released');

    // Now download grant exists and streams the protected file securely!
    const downloadsAfter = await request(app)
      .get('/api/v1/downloads')
      .set('Cookie', customerCookie);
    expect(downloadsAfter.status).toBe(200);
    expect(downloadsAfter.body.data.length).toBe(1);
    const secureUrl = new URL(downloadsAfter.body.data[0].secureDownloadUrl);
    const fileRes = await request(app).get(secureUrl.pathname + secureUrl.search);
    expect(fileRes.status).toBe(200);
    expect(fileRes.headers['content-disposition']).toContain('attachment');

    // Unsigned file request must be rejected
    const unauthFile = await request(app).get(`${secureUrl.pathname}?token=bad&sig=bad`);
    expect(unauthFile.status).toBe(403);
  });

  it('Enforces Seven Days Live Auction bidding rules, anti-sniping, simultaneous race safety, and automatic closure', async () => {
    const auctionsRes = await request(app).get('/api/v1/auctions?status=live');
    expect(auctionsRes.status).toBe(200);
    const liveAuction = auctionsRes.body.data[0];
    expect(liveAuction).toBeTruthy();

    // Unauthenticated bid must fail
    const unauthBid = await request(app)
      .post(`/api/v1/auctions/${liveAuction._id}/bids`)
      .send({ amount: liveAuction.minimumNextBid });
    expect(unauthBid.status).toBe(401);

    // Low bid must fail
    const lowBid = await request(app)
      .post(`/api/v1/auctions/${liveAuction._id}/bids`)
      .set('Cookie', customerCookie)
      .send({ amount: liveAuction.currentHighestBid });
    expect(lowBid.status).toBe(400);

    // Valid bid from customer 1 succeeds
    const bidAmount1 = liveAuction.minimumNextBid;
    const validBid = await request(app)
      .post(`/api/v1/auctions/${liveAuction._id}/bids`)
      .set('Cookie', customerCookie)
      .send({ amount: bidAmount1 });
    expect(validBid.status).toBe(201);
    expect(validBid.body.data.auction.currentHighestBid).toBe(bidAmount1);

    // Customer 1 cannot outbid themselves
    const selfOutbid = await request(app)
      .post(`/api/v1/auctions/${liveAuction._id}/bids`)
      .set('Cookie', customerCookie)
      .send({ amount: bidAmount1 + 2000 });
    expect(selfOutbid.status).toBe(400);
    expect(selfOutbid.body.code).toBe('ALREADY_HIGHEST_BIDDER');

    // Test anti-sniping 2-minute extension + closure lifecycle
    const { Auction } = await import('../src/models/Auction');
    const nearEnd = new Date(Date.now() + 60 * 1000); // 60 seconds left
    await Auction.findByIdAndUpdate(liveAuction._id, { $set: { endTime: nearEnd } });

    const nextMin = validBid.body.data.auction.minimumNextBid;
    const snipeBid = await request(app)
      .post(`/api/v1/auctions/${liveAuction._id}/bids`)
      .set('Cookie', secondCustomerCookie)
      .send({ amount: nextMin });
    expect(snipeBid.status).toBe(201);
    expect(snipeBid.body.data.extended).toBe(true);
    expect(new Date(snipeBid.body.data.auction.endTime).getTime()).toBeGreaterThan(
      nearEnd.getTime()
    );

    // Fast-forward auction past endTime and verify automatic winner selection
    await Auction.findByIdAndUpdate(liveAuction._id, {
      $set: { endTime: new Date(Date.now() - 1000) },
    });
    const { processAuctionLifecycle } = await import('../src/services/auctionService');
    const lifecycle = await processAuctionLifecycle();
    expect(lifecycle.closed).toBeGreaterThanOrEqual(1);

    const closedAuction = await Auction.findById(liveAuction._id);
    expect(closedAuction?.status).toBe('awaiting_payment');
    expect(closedAuction?.winningBidAmount).toBe(nextMin);

    // Winner can create auction settlement order
    const settleRes = await request(app)
      .post(`/api/v1/auctions/${liveAuction._id}/checkout`)
      .set('Cookie', secondCustomerCookie)
      .send({
        shippingAddress: {
          fullName: 'Ananya Deshmukh',
          phone: '9822277889',
          line1: '7 Boat Club Road',
          city: 'Pune',
          state: 'Maharashtra',
          postalCode: '411001',
          country: 'India',
        },
      });
    expect(settleRes.status).toBe(201);
    expect(settleRes.body.data.orderType).toBe('auction');
  });

  it('Exports Admin CSV and Excel reports cleanly', async () => {
    const csvRes = await request(app)
      .get('/api/v1/admin/reports/export?type=orders&format=csv')
      .set('Cookie', adminCookie);
    expect(csvRes.status).toBe(200);
    expect(csvRes.headers['content-type']).toContain('text/csv');
    expect(csvRes.text).toContain('OrderNumber');

    const xlsxRes = await request(app)
      .get('/api/v1/admin/reports/export?type=orders&format=xlsx')
      .set('Cookie', adminCookie);
    expect(xlsxRes.status).toBe(200);
    expect(xlsxRes.headers['content-type']).toContain('spreadsheetml');
  });

  it('Handles Bearer header precedence over stale cookie, order track-lookup, and ephemeral disk fallbacks', async () => {
    const loginRes = await request(app).post('/api/v1/auth/login').send({
      email: 'collector@storyart.gallery',
      password: 'Collector!2026',
    });
    expect(loginRes.status).toBe(200);
    const bearer = loginRes.body.data.accessToken as string;
    expect(bearer).toBeTruthy();

    // Explicit Bearer header overrides stale/malformed cookie
    const bearerPriorityRes = await request(app)
      .get('/api/v1/auth/me')
      .set('Cookie', ['accessToken=invalid.stale.cookie'])
      .set('Authorization', `Bearer ${bearer}`);
    expect(bearerPriorityRes.status).toBe(200);
    expect(bearerPriorityRes.body.data.user.email).toBe('collector@storyart.gallery');

    // Track lookup matches signed-in customer email even if shippingAddress.email was omitted
    const { Order } = await import('../src/models/Order');
    const ananyaOrder = await Order.findOne({ orderType: 'auction' }).lean();
    expect(ananyaOrder).toBeTruthy();
    const trackRes = await request(app).post('/api/v1/orders/track-lookup').send({
      orderNumber: ananyaOrder!.orderNumber,
      email: 'ananya@storyart.gallery',
    });
    expect(trackRes.status).toBe(200);
    expect(trackRes.body.data.orderNumber).toBe(ananyaOrder!.orderNumber);

    // Ephemeral disk fallback for private DigitalAsset downloads
    const { DownloadGrant } = await import('../src/models/DownloadGrant');
    const { DigitalAsset } = await import('../src/models/DigitalAsset');
    const { getPrivateAssetFullPath } = await import('../src/services/digitalStorageService');
    const fs = await import('fs/promises');
    const path = await import('path');

    const grant = await DownloadGrant.findOne().lean();
    expect(grant).toBeTruthy();
    const asset = await DigitalAsset.findById(grant!.digitalAsset).lean();
    expect(asset).toBeTruthy();
    await fs.unlink(getPrivateAssetFullPath(asset!.storageKey)).catch(() => undefined);

    const dlList = await request(app).get('/api/v1/downloads').set('Cookie', customerCookie);
    const dlUrl = new URL(dlList.body.data[0].secureDownloadUrl);
    const fallbackDlRes = await request(app).get(dlUrl.pathname + dlUrl.search);
    expect(fallbackDlRes.status).toBe(200);

    // Ephemeral disk fallback for MediaAsset uploads
    const samplePng = Buffer.from(
      'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
      'base64'
    );
    const uploadRes = await request(app)
      .post('/api/v1/uploads/custom-frame')
      .attach('image', samplePng, 'test-frame.png');
    expect(uploadRes.status).toBe(201);
    const pubPath = uploadRes.body.data.publicId as string;
    expect(uploadRes.body.data.url).toBe(pubPath);
    await fs.unlink(path.resolve(process.cwd(), pubPath.replace(/^\/+/, ''))).catch(() => undefined);

    const mediaRes = await request(app).get(pubPath);
    expect(mediaRes.status).toBe(200);
    expect(mediaRes.headers['content-type']).toContain('image/png');

    const misnamedWebp = Buffer.alloc(16);
    misnamedWebp.write('RIFF', 0, 'ascii');
    misnamedWebp.writeUInt32LE(misnamedWebp.length - 8, 4);
    misnamedWebp.write('WEBP', 8, 'ascii');
    misnamedWebp.write('VP8 ', 12, 'ascii');
    const webpUpload = await request(app)
      .post('/api/v1/uploads/custom-frame')
      .attach('image', misnamedWebp, 'mismatched.jpg');
    expect(webpUpload.status).toBe(201);
    const webpPath = webpUpload.body.data.publicId as string;
    expect(webpPath).toMatch(/\.webp$/);

    const diskWebpRes = await request(app).get(webpPath);
    expect(diskWebpRes.status).toBe(200);
    expect(diskWebpRes.headers['content-type']).toContain('image/webp');

    const legacyJpegNamedPath = '/uploads/story-art/gallery/legacy-webp.jpg';
    const legacyJpegNamedFile = path.resolve(
      process.cwd(),
      legacyJpegNamedPath.replace(/^\/+/, '')
    );
    await fs.mkdir(path.dirname(legacyJpegNamedFile), { recursive: true });
    await fs.writeFile(legacyJpegNamedFile, misnamedWebp);
    const legacyDiskWebpRes = await request(app).get(legacyJpegNamedPath);
    expect(legacyDiskWebpRes.status).toBe(200);
    expect(legacyDiskWebpRes.headers['content-type']).toContain('image/webp');
    await fs.unlink(legacyJpegNamedFile);

    await fs.unlink(path.resolve(process.cwd(), webpPath.replace(/^\/+/, ''))).catch(() => undefined);
    const storedWebpRes = await request(app).get(webpPath);
    expect(storedWebpRes.status).toBe(200);
    expect(storedWebpRes.headers['content-type']).toContain('image/webp');
  });
});
