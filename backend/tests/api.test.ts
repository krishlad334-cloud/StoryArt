import crypto from 'crypto';
import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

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
  vi.restoreAllMocks();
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

  it('Enforces mandatory OTP verification during registration and authenticates via Email, Mobile, or Username', async () => {
    // 1. Direct /auth/register without OTP verification must be rejected
    const unverifiedAttempt = await request(app).post('/api/v1/auth/register').send({
      name: 'Riya Sharma',
      email: 'riya.test@storyart.gallery',
      mobile: '+91 98100 12345',
      password: 'Password!123',
    });
    expect(unverifiedAttempt.status).toBe(400);
    expect(unverifiedAttempt.body.code).toBe('OTP_VERIFICATION_REQUIRED');

    // 2. Channels capability & details uniqueness check
    const channelsRes = await request(app).get('/api/v1/auth/register/channels');
    expect(channelsRes.status).toBe(200);
    expect(typeof channelsRes.body.data.emailConfigured).toBe('boolean');
    expect(channelsRes.body.data.emailAvailable).toBe(true);
    expect(channelsRes.body.data.smsAvailable).toBe(true);

    const checkRes = await request(app).post('/api/v1/auth/register/check').send({
      name: 'Riya Sharma',
      email: 'riya.test@storyart.gallery',
      mobile: '9810012345',
    });
    expect(checkRes.status).toBe(200);
    expect(checkRes.body.data.available).toBe(true);

    // 3. Dispatch Email OTP & verify wrong-OTP protection + valid verification
    const sendOtpRes = await request(app).post('/api/v1/auth/register/send-otp').send({
      name: 'Riya Sharma',
      email: 'riya.test@storyart.gallery',
      mobile: '+91 98100 12345',
      channel: 'email',
    });
    expect(sendOtpRes.status).toBe(200);
    const { verificationId, devOtpPreview } = sendOtpRes.body.data;
    expect(verificationId).toBeTruthy();
    expect(devOtpPreview).toMatch(/^\d{6}$/);

    const badOtp = devOtpPreview === '000000' ? '111111' : '000000';
    const wrongVerifyRes = await request(app).post('/api/v1/auth/register/verify-otp').send({
      verificationId,
      otp: badOtp,
    });
    expect(wrongVerifyRes.status).toBe(400);
    expect(wrongVerifyRes.body.code).toBe('INVALID_OTP');

    const verifyRes = await request(app).post('/api/v1/auth/register/verify-otp').send({
      verificationId,
      otp: devOtpPreview,
    });
    expect(verifyRes.status).toBe(200);
    const { completionToken } = verifyRes.body.data;
    expect(completionToken).toBeTruthy();

    // 4. Complete password setup & verify single-use token replay fails
    const completeRes = await request(app).post('/api/v1/auth/register/complete').send({
      verificationId,
      completionToken,
      password: 'Password!123',
      confirmPassword: 'Password!123',
    });
    expect(completeRes.status).toBe(201);
    expect(completeRes.body.data.user.emailVerified).toBe(true);
    customerCookie = completeRes.headers['set-cookie'] as unknown as string[];

    const replayRes = await request(app).post('/api/v1/auth/register/complete').send({
      verificationId,
      completionToken,
      password: 'Password!123',
      confirmPassword: 'Password!123',
    });
    expect(replayRes.status).toBe(400);

    // 5. Authenticate via Mobile Number formats (10-digit, 0-prefix, +91 formatted)
    const login10Digit = await request(app).post('/api/v1/auth/login').send({
      loginId: '9810012345',
      password: 'Password!123',
    });
    expect(login10Digit.status).toBe(200);
    expect(login10Digit.body.data.user.email).toBe('riya.test@storyart.gallery');

    const loginFormatted = await request(app).post('/api/v1/auth/login').send({
      loginId: '+91 98100-12345',
      password: 'Password!123',
    });
    expect(loginFormatted.status).toBe(200);

    // 6. Second account can also verify via Mobile OTP channel and log in
    const smsOtpRes = await request(app).post('/api/v1/auth/register/send-otp').send({
      name: 'Kabir Verma',
      email: 'kabir.sms@storyart.gallery',
      mobile: '9820199887',
      channel: 'mobile',
    });
    expect(smsOtpRes.status).toBe(200);
    expect(smsOtpRes.body.data.channel).toBe('mobile');
    const smsVerifyRes = await request(app).post('/api/v1/auth/register/verify-otp').send({
      verificationId: smsOtpRes.body.data.verificationId,
      otp: smsOtpRes.body.data.devOtpPreview,
    });
    expect(smsVerifyRes.status).toBe(200);
    const smsCompleteRes = await request(app).post('/api/v1/auth/register/complete').send({
      verificationId: smsOtpRes.body.data.verificationId,
      completionToken: smsVerifyRes.body.data.completionToken,
      password: 'Password!123',
      confirmPassword: 'Password!123',
    });
    expect(smsCompleteRes.status).toBe(201);
    expect(smsCompleteRes.body.data.user.mobileVerified).toBe(true);

    const smsMobileLogin = await request(app).post('/api/v1/auth/login').send({
      loginId: '09820199887',
      password: 'Password!123',
    });
    expect(smsMobileLogin.status).toBe(200);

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

    const adminByUppercaseEmail = await request(app).post('/api/v1/auth/login').send({
      loginId: 'ADMIN@STORYART.GALLERY',
      password: 'StoryArtAdmin!2026',
    });
    expect(adminByUppercaseEmail.status).toBe(200);

    const admin = await request(app).post('/api/v1/auth/login').send({
      email: 'admin@storyart.gallery',
      password: 'StoryArtAdmin!2026',
    });
    expect(admin.status).toBe(200);
    adminCookie = admin.headers['set-cookie'] as unknown as string[];
    for (const cookieHeader of adminCookie) {
      if (cookieHeader.startsWith('accessToken=') || cookieHeader.startsWith('refreshToken=')) {
        expect(cookieHeader).not.toMatch(/\b(Max-Age|Expires)=/i);
      }
    }

    const refreshedAdmin = await request(app)
      .post('/api/v1/auth/refresh')
      .set('Cookie', adminCookie);
    expect(refreshedAdmin.status).toBe(200);
    expect(refreshedAdmin.body.data.user.role).toBe('super_admin');
    adminCookie = refreshedAdmin.headers['set-cookie'] as unknown as string[];
    const adminAfterRefresh = await request(app)
      .get('/api/v1/auth/me')
      .set('Cookie', adminCookie);
    expect(adminAfterRefresh.status).toBe(200);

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

  it('Allows public catalog, homepage & auction browse APIs while requiring authentication for cart, orders, bidding, uploads, payments, and contact', async () => {
    const publicRes = await Promise.all([
      request(app).get('/api/v1/health'),
      request(app).get('/api/v1/homepage'),
      request(app).get('/api/v1/settings'),
      request(app).get('/api/v1/products'),
      request(app).get('/api/v1/categories'),
      request(app).get('/api/v1/auctions'),
    ]);
    for (const res of publicRes) {
      expect(res.status).toBe(200);
    }

    const protectedRequests = await Promise.all([
      request(app).get('/api/v1/cart'),
      request(app).get('/api/v1/auctions/my-bids'),
      request(app).post('/api/v1/orders').send({}),
      request(app).post('/api/v1/orders/track-lookup').send({ orderNumber: 'SA-ANY', email: 'a@b.com' }),
      request(app).get('/api/v1/payments/config'),
      request(app).post('/api/v1/payments/create').send({}),
      request(app).post('/api/v1/payments/verify').send({}),
      request(app).post('/api/v1/uploads/custom-frame'),
      request(app).post('/api/v1/contact').send({
        name: 'Anon Visitor',
        email: 'anon@example.com',
        subject: 'Question',
        message: 'Testing unauthenticated contact guard.',
      }),
    ]);

    for (const res of protectedRequests) {
      expect(res.status).toBe(401);
    }
  });

  it('Verifies legacy bcrypt hashes seamlessly and upgrades them to fast scrypt on login', async () => {
    const bcrypt = await import('bcryptjs');
    const { User } = await import('../src/models/User');
    const legacyEmail = `legacy.bcrypt.${Date.now()}@storyart.gallery`;
    const legacyHash = await bcrypt.default.hash('LegacyPass!2026', 8);

    const created = await User.create({
      name: 'Legacy Collector',
      email: legacyEmail,
      mobile: '+91 98100 99881',
      passwordHash: legacyHash,
      role: 'customer',
      emailVerified: true,
      accountStatus: 'active',
    });

    const firstLogin = await request(app).post('/api/v1/auth/login').send({
      loginId: legacyEmail,
      password: 'LegacyPass!2026',
    });
    expect(firstLogin.status).toBe(200);
    expect(firstLogin.body.data.accessToken).toBeTruthy();

    const upgraded = await User.findById(created._id).select('passwordHash').lean();
    expect(upgraded?.passwordHash.startsWith('scrypt$8192$')).toBe(true);

    const secondLogin = await request(app).post('/api/v1/auth/login').send({
      loginId: legacyEmail,
      password: 'LegacyPass!2026',
    });
    expect(secondLogin.status).toBe(200);
    await User.deleteOne({ _id: created._id });

    // Legacy 3-part N=16384 scrypt hash should also upgrade automatically to scrypt$8192$
    const legacySalt = crypto.randomBytes(16).toString('hex');
    const legacy16kKey = await new Promise<Buffer>((resolve, reject) => {
      crypto.scrypt(
        'LegacyScrypt!2026',
        Buffer.from(legacySalt, 'hex'),
        64,
        { N: 16384, r: 8, p: 1, maxmem: 32 * 1024 * 1024 },
        (err, derived) => (err ? reject(err) : resolve(derived))
      );
    });
    const legacyScryptEmail = `legacy.scrypt.${Date.now()}@storyart.gallery`;
    const createdScrypt = await User.create({
      name: 'Legacy Scrypt Collector',
      email: legacyScryptEmail,
      mobile: '+91 98100 99882',
      passwordHash: `scrypt$${legacySalt}$${legacy16kKey.toString('hex')}`,
      role: 'customer',
      emailVerified: true,
      accountStatus: 'active',
    });

    const scryptLogin = await request(app).post('/api/v1/auth/login').send({
      loginId: legacyScryptEmail,
      password: 'LegacyScrypt!2026',
    });
    expect(scryptLogin.status).toBe(200);
    const upgradedScrypt = await User.findById(createdScrypt._id).select('passwordHash').lean();
    expect(upgradedScrypt?.passwordHash.startsWith('scrypt$8192$')).toBe(true);
    await User.deleteOne({ _id: createdScrypt._id });

    const corsPreflight = await request(app)
      .options('/api/v1/auth/login')
      .set('Origin', 'http://localhost:3000')
      .set('Access-Control-Request-Method', 'POST');
    expect(corsPreflight.status).toBe(204);
    expect(corsPreflight.headers['access-control-max-age']).toBe('86400');
  });

  it('Limits public product browsing to canvas artwork', async () => {
    const [
      productsRes,
      categoriesRes,
      homepageRes,
      digitalRes,
      adminProductsRes,
      adminCategoriesRes,
      inventoryRes,
    ] =
      await Promise.all([
        request(app).get('/api/v1/products?limit=48').set('Cookie', customerCookie),
        request(app).get('/api/v1/categories').set('Cookie', customerCookie),
        request(app).get('/api/v1/homepage').set('Cookie', customerCookie),
        request(app).get('/api/v1/products?category=digital-templates').set('Cookie', customerCookie),
        request(app)
          .get('/api/v1/admin/products?canvasOnly=true&limit=50')
          .set('Cookie', adminCookie),
        request(app)
          .get('/api/v1/admin/categories?canvasOnly=true')
          .set('Cookie', adminCookie),
        request(app).get('/api/v1/admin/inventory').set('Cookie', adminCookie),
      ]);

    expect(productsRes.status).toBe(200);
    expect(
      productsRes.body.data.every((product: { productType: string }) => product.productType === 'physical')
    ).toBe(true);
    expect(
      productsRes.body.data.every(
        (product: {
          materials: string[];
          tags: string[];
          category: { slug: string };
          subcategory?: { slug: string };
        }) =>
          product.materials.some((material) => /canvas/i.test(material)) ||
          product.tags.some((tag) => /canvas/i.test(tag)) ||
          product.category?.slug === 'canvas-art' ||
          product.subcategory?.slug === 'canvas-art'
      )
    ).toBe(true);
    expect(categoriesRes.body.data.every((category: { slug: string }) => !/frame|digital|template/i.test(category.slug))).toBe(
      true
    );
    expect(digitalRes.body.data).toHaveLength(0);
    expect(adminProductsRes.status).toBe(200);
    expect(adminProductsRes.body.data.length).toBeGreaterThan(0);
    expect(
      adminProductsRes.body.data.every(
        (product: { productType: string; materials: string[]; tags: string[] }) =>
          product.productType === 'physical' &&
          (product.materials.some((material) => /canvas/i.test(material)) ||
            product.tags.some((tag) => /canvas/i.test(tag)))
      )
    ).toBe(true);
    expect(adminCategoriesRes.status).toBe(200);
    expect(adminCategoriesRes.body.data.length).toBeGreaterThan(0);
    expect(
      adminCategoriesRes.body.data.every(
        (category: { slug: string }) => !/frame|digital|template/i.test(category.slug)
      )
    ).toBe(true);
    expect(inventoryRes.status).toBe(200);
    expect(inventoryRes.body.data.items.length).toBeGreaterThan(0);
    const canvasProductIds = new Set(
      adminProductsRes.body.data.map((product: { _id: string }) => String(product._id))
    );
    expect(
      inventoryRes.body.data.items.every((item: { productId: string }) =>
        canvasProductIds.has(String(item.productId))
      )
    ).toBe(true);
    expect(
      homepageRes.body.data.sections.every(
        (section: { sectionKey?: string; sectionType?: string; title?: string }) =>
          Boolean(section.sectionKey && section.sectionType && typeof section.title === 'string') &&
          !/Every Frame Tells a Story|Best-Selling Frames/i.test(section.title || '')
      )
    ).toBe(true);
    expect(
      [...homepageRes.body.data.featured, ...homepageRes.body.data.bestsellers].every(
        (product: { productType: string }) => product.productType === 'physical'
      )
    ).toBe(true);

    const { Product } = await import('../src/models/Product');
    const digitalProduct = await Product.findOne({ productType: 'digital' });
    const hiddenDigitalProduct = await request(app)
      .get(`/api/v1/products/${digitalProduct?.slug}`)
      .set('Cookie', customerCookie);
    expect(hiddenDigitalProduct.status).toBe(404);
  });

  it('Keeps edited canvas variant prices in sync with the customer catalog', async () => {
    const { Category } = await import('../src/models/Category');
    const canvasCategory = await Category.findOne({ slug: 'canvas-art' });
    expect(canvasCategory).toBeTruthy();

    const slug = `variant-sync-${Date.now()}`;
    const created = await request(app)
      .post('/api/v1/admin/products')
      .set('Cookie', adminCookie)
      .send({
        title: 'Variant Sync Canvas',
        slug,
        shortDescription: 'Canvas artwork used to verify variant price synchronization.',
        description: 'A focused integration test for admin product updates.',
        productType: 'physical',
        category: String(canvasCategory!._id),
        tags: ['canvas'],
        images: [{ url: '/images/canvas-earth-horizon.jpg', alt: 'Canvas test artwork' }],
        basePrice: 4000,
        sku: `SA-TEST-${Date.now()}`,
        variants: [
          {
            sku: `SA-TEST-${Date.now()}-V1`,
            label: '18x24 in',
            size: '18x24 in',
            color: 'Warm Ivory',
            material: 'Gallery-wrapped canvas',
            price: 4000,
            totalStock: 8,
            availableStock: 6,
          },
          {
            sku: `SA-TEST-${Date.now()}-V2`,
            label: '24x36 in',
            size: '24x36 in',
            color: 'Warm Ivory',
            material: 'Gallery-wrapped canvas',
            price: 6000,
            totalStock: 5,
            availableStock: 4,
          },
        ],
        availableSizes: ['18x24 in', '24x36 in'],
        materials: ['Gallery-wrapped canvas'],
        colors: ['Warm Ivory'],
      });

    expect(created.status).toBe(201);
    const product = created.body.data;
    const changedVariants = product.variants.map(
      (variant: { _id: string; price: number }, index: number) => ({
        ...variant,
        ...(index === 0 ? { price: 4500 } : {}),
      })
    );

    const updated = await request(app)
      .patch(`/api/v1/admin/products/${product._id}`)
      .set('Cookie', adminCookie)
      .send({ basePrice: 4500, variants: changedVariants });
    expect(updated.status).toBe(200);
    expect(updated.body.data.variants).toHaveLength(2);
    expect(updated.body.data.variants[0].price).toBe(4500);
    expect(updated.body.data.variants[0].availableStock).toBe(6);

    const customerCatalog = await request(app)
      .get(`/api/v1/products/${slug}`)
      .set('Cookie', customerCookie);
    expect(customerCatalog.status).toBe(200);
    expect(customerCatalog.body.data.product.variants[0].price).toBe(4500);

    const archived = await request(app)
      .delete(`/api/v1/admin/products/${product._id}`)
      .set('Cookie', adminCookie);
    expect(archived.status).toBe(200);
  });

  it('Returns the same order on checkout retry without reserving inventory twice', async () => {
    const products = await request(app)
      .get('/api/v1/products?limit=48')
      .set('Cookie', customerCookie);
    const product = products.body.data.find(
      (item: { variants: Array<{ availableStock: number }> }) =>
        item.variants.some((variant) => variant.availableStock > 1)
    );
    expect(product).toBeTruthy();

    const variant = product.variants.find(
      (item: { availableStock: number }) => item.availableStock > 1
    );
    const { Product } = await import('../src/models/Product');
    const idempotencyKey = crypto.randomUUID();
    const orderInput = {
      idempotencyKey,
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
      directItems: [{ productId: product._id, variantId: variant._id, quantity: 1 }],
    };

    const first = await request(app)
      .post('/api/v1/orders')
      .set('Cookie', customerCookie)
      .send(orderInput);
    expect(first.status).toBe(201);
    const stockAfterFirst = await Product.findById(product._id).lean();
    const remainingAfterFirst = stockAfterFirst!.variants.find(
      (item) => String(item._id) === String(variant._id)
    )!.availableStock;

    const retry = await request(app)
      .post('/api/v1/orders')
      .set('Cookie', customerCookie)
      .send(orderInput);
    expect(retry.status).toBe(200);
    expect(retry.body.data._id).toBe(first.body.data._id);

    const stockAfterRetry = await Product.findById(product._id).lean();
    const remainingAfterRetry = stockAfterRetry!.variants.find(
      (item) => String(item._id) === String(variant._id)
    )!.availableStock;
    expect(remainingAfterRetry).toBe(remainingAfterFirst);

    const cancelled = await request(app)
      .post(`/api/v1/orders/${first.body.data._id}/cancel`)
      .set('Cookie', customerCookie)
      .send({ reason: 'Idempotency integration test cleanup' });
    expect(cancelled.status).toBe(200);
  });

  it('Filters published products accurately from MongoDB', async () => {
    const res = await request(app)
      .get('/api/v1/products?category=canvas-art')
      .set('Cookie', customerCookie);
    expect(res.status).toBe(200);
    expect(res.body.data.length).toBeGreaterThan(0);
    expect(res.body.data.every((p: { productType: string }) => p.productType === 'physical')).toBe(true);
  });

  it('Requires login on cart endpoints, supports login merge, coupon calculation, and blocks COD on digital/mixed orders', async () => {
    const productsRes = await request(app)
      .get('/api/v1/products?limit=20')
      .set('Cookie', customerCookie);
    const physicalProd = productsRes.body.data.find(
      (p: { productType: string }) => p.productType === 'physical'
    );
    const { Product } = await import('../src/models/Product');
    const { Cart } = await import('../src/models/Cart');
    const digitalProd = await Product.findOne({ productType: 'digital' }).lean();
    expect(digitalProd).toBeTruthy();
    if (!digitalProd) throw new Error('Expected a digital product for this test');

    const guestId = 'guest-session-test-12345';
    const addGuestDenied = await request(app)
      .post('/api/v1/cart/items')
      .set('x-guest-session-id', guestId)
      .send({ productId: physicalProd._id, variantId: physicalProd.variants[0]._id, quantity: 1 });
    expect(addGuestDenied.status).toBe(401);

    await Cart.deleteMany({ guestSessionId: guestId });
    await Cart.create({
      guestSessionId: guestId,
      items: [
        {
          product: physicalProd._id,
          variantId: physicalProd.variants[0]._id,
          productType: physicalProd.productType,
          titleSnapshot: physicalProd.title,
          unitPriceSnapshot: physicalProd.variants[0].discountPrice || physicalProd.variants[0].price,
          quantity: 1,
        },
      ],
    });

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

    const razorpayService = await import('../src/services/razorpayService');
    const gatewayVerification = vi
      .spyOn(razorpayService, 'isRazorpayPaymentCaptured')
      .mockResolvedValue(false);

    const pendingVerify = await request(app)
      .post('/api/v1/payments/verify')
      .set('Cookie', customerCookie)
      .send({
        orderId: order._id,
        razorpay_order_id: gwOrderId,
        razorpay_payment_id: gwPayId,
        razorpay_signature: validSignature,
      });
    expect(pendingVerify.status).toBe(400);
    expect(pendingVerify.body.code).toBe('PAYMENT_NOT_CAPTURED');

    gatewayVerification.mockResolvedValueOnce(true);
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
    gatewayVerification.mockRestore();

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

  it('Clears authenticated cart only after captured payment is verified and enforces order ownership', async () => {
    const products = await request(app)
      .get('/api/v1/products?limit=48')
      .set('Cookie', secondCustomerCookie);
    const product = products.body.data.find(
      (item: { variants: Array<{ availableStock: number }> }) =>
        item.variants.some((variant) => variant.availableStock > 0)
    );
    expect(product).toBeTruthy();
    const variant = product.variants.find(
      (item: { availableStock: number }) => item.availableStock > 0
    );

    await request(app).delete('/api/v1/cart').set('Cookie', secondCustomerCookie);

    const cartAdded = await request(app)
      .post('/api/v1/cart/items')
      .set('Cookie', secondCustomerCookie)
      .send({ productId: product._id, variantId: variant._id, quantity: 1 });
    expect(cartAdded.status).toBe(201);
    expect(cartAdded.body.data.items).toHaveLength(1);

    const orderResponse = await request(app)
      .post('/api/v1/orders')
      .set('Cookie', secondCustomerCookie)
      .send({
        idempotencyKey: crypto.randomUUID(),
        paymentMethod: 'razorpay',
        shippingMethod: 'standard',
        shippingAddress: {
          fullName: 'Ananya Collector',
          phone: '9810012345',
          email: 'ananya@storyart.gallery',
          line1: '21 Marine Drive',
          city: 'Mumbai',
          state: 'Maharashtra',
          postalCode: '400020',
          country: 'India',
        },
      });
    expect(orderResponse.status).toBe(201);
    const order = orderResponse.body.data;

    const { Payment } = await import('../src/models/Payment');
    const gatewayOrderId = `order_auth_${Date.now()}`;
    const gatewayPaymentId = `pay_auth_${Date.now()}`;
    await Payment.create({
      order: order._id,
      user: order.user,
      amount: order.pricing.grandTotal,
      currency: 'INR',
      gateway: 'razorpay',
      gatewayOrderId,
      idempotencyKey: `pay-${order.orderNumber}`,
      status: 'created',
    });

    const validSignature = crypto
      .createHmac('sha256', process.env.RAZORPAY_KEY_SECRET!)
      .update(`${gatewayOrderId}|${gatewayPaymentId}`)
      .digest('hex');

    // Another customer cannot verify/hijack someone else's order payment
    const crossUserVerify = await request(app)
      .post('/api/v1/payments/verify')
      .set('Cookie', customerCookie)
      .send({
        orderId: order._id,
        razorpay_order_id: gatewayOrderId,
        razorpay_payment_id: gatewayPaymentId,
        razorpay_signature: validSignature,
      });
    expect(crossUserVerify.status).toBe(403);

    const razorpayService = await import('../src/services/razorpayService');
    const gatewayVerification = vi
      .spyOn(razorpayService, 'isRazorpayPaymentCaptured')
      .mockResolvedValue(true);

    const verified = await request(app)
      .post('/api/v1/payments/verify')
      .set('Cookie', secondCustomerCookie)
      .send({
        orderId: order._id,
        razorpay_order_id: gatewayOrderId,
        razorpay_payment_id: gatewayPaymentId,
        razorpay_signature: validSignature,
      });
    expect(verified.status).toBe(200);
    expect(verified.body.data.order.paymentStatus).toBe('paid');

    const cartAfterPayment = await request(app)
      .get('/api/v1/cart')
      .set('Cookie', secondCustomerCookie);
    expect(cartAfterPayment.status).toBe(200);
    expect(cartAfterPayment.body.data.items).toHaveLength(0);
    gatewayVerification.mockRestore();
  });

  it('Creates scheduled auctions from published canvas products with validated pricing and duration', async () => {
    const { Product } = await import('../src/models/Product');
    const { canvasProductFilter, getCanvasCategoryIds } = await import('../src/utils/canvasCatalog');
    const canvasProduct = await Product.findOne(
      canvasProductFilter(
        { status: 'published', productType: 'physical' },
        await getCanvasCategoryIds()
      )
    );
    expect(canvasProduct).toBeTruthy();
    expect(canvasProduct?.images.length).toBeGreaterThan(0);

    const startTime = new Date(Date.now() + 60 * 60 * 1000);
    const payload = {
      productId: String(canvasProduct!._id),
      title: 'Canvas Auction Integration Test',
      description: 'A scheduled auction linked to a published canvas product.',
      startingBid: 12500,
      minimumIncrement: 500,
      startTime: startTime.toISOString(),
      durationDays: 3,
      publishImmediately: true,
    };

    const options = await request(app)
      .get('/api/v1/admin/auctions/canvas-products')
      .set('Cookie', adminCookie);
    expect(options.status).toBe(200);
    expect(options.body.data.some((product: { _id: string }) => product._id === payload.productId))
      .toBe(true);

    const created = await request(app)
      .post('/api/v1/admin/auctions')
      .set('Cookie', adminCookie)
      .send(payload);
    expect(created.status).toBe(201);
    expect(String(created.body.data.product)).toBe(payload.productId);
    expect(created.body.data.mainImage).toBe(
      canvasProduct!.images.find((image) => image.isPrimary)?.url ||
        canvasProduct!.images[0].url
    );
    expect(created.body.data.durationDays).toBe(3);
    expect(new Date(created.body.data.endTime).getTime()).toBe(
      startTime.getTime() + 3 * 24 * 60 * 60 * 1000
    );
    expect(created.body.data.status).toBe('scheduled');

    const publicListing = await request(app)
      .get('/api/v1/auctions?status=scheduled')
      .set('Cookie', customerCookie);
    const publicAuction = publicListing.body.data.find(
      (auction: { _id: string }) => auction._id === created.body.data._id
    );
    expect(publicAuction?.product.title).toBe(canvasProduct!.title);

    const homepage = await request(app).get('/api/v1/homepage').set('Cookie', customerCookie);
    expect(homepage.status).toBe(200);
    const featuredAuction = homepage.body.data.liveAuctions.find(
      (auction: { _id: string }) => auction._id === created.body.data._id
    );
    expect(featuredAuction?.product.title).toBe(canvasProduct!.title);

    const invalidDuration = await request(app)
      .post('/api/v1/admin/auctions')
      .set('Cookie', adminCookie)
      .send({ ...payload, title: 'Invalid Duration Test', durationDays: 31 });
    expect(invalidDuration.status).toBe(400);

    const digitalProduct = await Product.findOne({
      status: 'published',
      productType: 'digital',
    });
    expect(digitalProduct).toBeTruthy();
    const invalidProduct = await request(app)
      .post('/api/v1/admin/auctions')
      .set('Cookie', adminCookie)
      .send({ ...payload, title: 'Non Canvas Auction Test', productId: String(digitalProduct!._id) });
    expect(invalidProduct.status).toBe(400);
    expect(invalidProduct.body.code).toBe('INVALID_AUCTION_PRODUCT');
  });

  it('Enforces Live Auction bidding rules, anti-sniping, simultaneous race safety, and automatic closure', async () => {
    const allBeforeClose = await request(app)
      .get('/api/v1/auctions')
      .set('Cookie', customerCookie);
    expect(allBeforeClose.status).toBe(200);
    const statusesBeforeClose = allBeforeClose.body.data.map(
      (auction: { status: string }) => auction.status
    );
    expect(statusesBeforeClose).toContain('live');
    const firstNonLiveIdx = statusesBeforeClose.findIndex((status: string) => status !== 'live');
    if (firstNonLiveIdx !== -1) {
      expect(statusesBeforeClose.lastIndexOf('live')).toBeLessThan(firstNonLiveIdx);
    }

    const auctionsRes = await request(app)
      .get('/api/v1/auctions?status=live')
      .set('Cookie', customerCookie);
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

  it('Emails the selected report to the configured report recipient', async () => {
    const emailService = await import('../src/services/emailService');
    const sendEmailSpy = vi
      .spyOn(emailService, 'sendEmail')
      .mockResolvedValue({ status: 'sent' });

    const res = await request(app)
      .post('/api/v1/admin/reports/email?type=payments&format=xlsx')
      .set('Cookie', adminCookie);

    expect(res.status).toBe(200);
    expect(res.body.data.recipient).toBe('admin@storyart.gallery');
    expect(sendEmailSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        to: 'admin@storyart.gallery',
        attachments: [
          expect.objectContaining({
            filename: 'story-art-payments-report.xlsx',
            contentType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
            content: expect.any(Buffer),
          }),
        ],
      })
    );

    // Inventory report export, email & Admin CMS/Settings storefront synchronization
    const inventoryReportRes = await request(app)
      .get('/api/v1/admin/reports?type=inventory')
      .set('Cookie', adminCookie);
    expect(inventoryReportRes.status).toBe(200);
    expect(inventoryReportRes.body.data.columns).toContain('StockStatus');
    expect(inventoryReportRes.body.data.rows.length).toBeGreaterThan(0);

    const emailInventoryRes = await request(app)
      .post('/api/v1/admin/reports/email?type=inventory&format=csv')
      .set('Cookie', adminCookie)
      .send({ recipientEmail: 'curator-ops@storyart.gallery' });
    expect(emailInventoryRes.status).toBe(200);
    expect(emailInventoryRes.body.data.recipient).toBe('curator-ops@storyart.gallery');
    sendEmailSpy.mockRestore();

    const adminHomepageRes = await request(app)
      .get('/api/v1/admin/homepage')
      .set('Cookie', adminCookie);
    const heroSection = (adminHomepageRes.body.data as Array<{ _id: string; sectionKey: string; title: string }>).find(
      (s) => s.sectionKey === 'hero'
    );
    expect(heroSection).toBeTruthy();
    const originalTitle = heroSection!.title;

    const patchHeroRes = await request(app)
      .patch(`/api/v1/admin/homepage/${heroSection!._id}`)
      .set('Cookie', adminCookie)
      .send({ title: 'Curated Studio Canvas Exhibition' });
    expect(patchHeroRes.status).toBe(200);

    const syncedHomepageRes = await request(app)
      .get('/api/v1/homepage')
      .set('Cookie', customerCookie);
    const publicHero = (syncedHomepageRes.body.data.sections as Array<{ sectionKey: string; title: string }>).find(
      (s) => s.sectionKey === 'hero'
    );
    expect(publicHero?.title).toBe('Curated Studio Canvas Exhibition');

    await request(app)
      .patch(`/api/v1/admin/homepage/${heroSection!._id}`)
      .set('Cookie', adminCookie)
      .send({ title: originalTitle });

    const patchTaxRes = await request(app)
      .patch('/api/v1/admin/settings')
      .set('Cookie', adminCookie)
      .send({
        settings: [{ key: 'tax_rate_percent', group: 'tax', value: 18 }],
      });
    expect(patchTaxRes.status).toBe(200);
    const syncedCartRes = await request(app)
      .get('/api/v1/cart')
      .set('Cookie', customerCookie);
    expect(syncedCartRes.status).toBe(200);
    expect(syncedCartRes.body.data.pricing.taxRatePercent).toBe(18);
    await request(app)
      .patch('/api/v1/admin/settings')
      .set('Cookie', adminCookie)
      .send({
        settings: [{ key: 'tax_rate_percent', group: 'tax', value: 12 }],
      });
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

    // Track lookup matches signed-in customer order & blocks unrelated users
    const { Order } = await import('../src/models/Order');
    const ananyaOrder = await Order.findOne({ orderType: 'auction' }).lean();
    expect(ananyaOrder).toBeTruthy();
    const deniedTrack = await request(app)
      .post('/api/v1/orders/track-lookup')
      .set('Cookie', customerCookie)
      .send({
        orderNumber: ananyaOrder!.orderNumber,
        email: 'ananya@storyart.gallery',
      });
    expect(deniedTrack.status).toBe(403);

    const trackRes = await request(app)
      .post('/api/v1/orders/track-lookup')
      .set('Cookie', secondCustomerCookie)
      .send({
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
      .set('Cookie', customerCookie)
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
      .set('Cookie', customerCookie)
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

  it('10. Supports body refresh token rotation, multi-variant canvas CRUD, and payment failure retry', async () => {
    // 1. Admin login returns refreshToken for cross-origin / refresh persistence
    const adminLoginRes = await request(app).post('/api/v1/auth/login').send({
      loginId: 'admin@storyart.gallery',
      password: 'StoryArtAdmin!2026',
    });
    expect(adminLoginRes.status).toBe(200);
    expect(adminLoginRes.body.data.accessToken).toBeTruthy();
    expect(adminLoginRes.body.data.refreshToken).toBeTruthy();

    // Refresh via JSON body without cookies
    const refreshRes = await request(app)
      .post('/api/v1/auth/refresh')
      .send({ refreshToken: adminLoginRes.body.data.refreshToken });
    expect(refreshRes.status).toBe(200);
    expect(refreshRes.body.data.accessToken).toBeTruthy();
    expect(refreshRes.body.data.refreshToken).toBeTruthy();

    const adminBearer = refreshRes.body.data.accessToken as string;

    // Customer cannot access Admin portal endpoints
    const custDenied = await request(app)
      .get('/api/v1/admin/dashboard')
      .set('Cookie', customerCookie);
    expect(custDenied.status).toBe(403);

    // 2. Admin multi-image + multi-variant canvas product creation & storefront sync
    const catRes = await request(app)
      .get('/api/v1/categories')
      .set('Cookie', customerCookie);
    const firstCat = catRes.body.data[0];
    expect(firstCat).toBeTruthy();

    const testSku = `SA-TEST-${Date.now().toString().slice(-5)}`;
    const createProd = await request(app)
      .post('/api/v1/admin/products')
      .set('Authorization', `Bearer ${adminBearer}`)
      .send({
        title: 'Test Studio Canvas Gallery Edition',
        shortDescription: 'Architectural gallery-wrapped canvas artwork for integration verification.',
        description:
          'A multi-variant test artwork printed on Belgian linen canvas for studio verification.',
        productType: 'physical',
        category: firstCat._id,
        sku: testSku,
        basePrice: 5200,
        discountPrice: 4800,
        orientation: 'portrait',
        tags: ['canvas'],
        images: [
          {
            url: '/images/canvas-art/coastal-horizon-canvas.jpg',
            alt: 'Primary Canvas View',
            isPrimary: true,
          },
          {
            url: '/images/canvas-art/seascape-bench-canvas.jpg',
            alt: 'Gallery Room View',
            isPrimary: false,
          },
        ],
        variants: [
          {
            sku: `${testSku}-1824`,
            label: '18×24 in · Gallery Wrap',
            size: '18x24 in',
            color: 'Cerulean',
            material: 'Belgian Linen Canvas',
            orientation: 'portrait',
            price: 5200,
            discountPrice: 4800,
            availableStock: 10,
            totalStock: 10,
            isActive: true,
          },
          {
            sku: `${testSku}-2436`,
            label: '24×36 in · Gallery Wrap',
            size: '24x36 in',
            color: 'Warm Ivory',
            material: 'Belgian Linen Canvas',
            orientation: 'portrait',
            price: 7800,
            availableStock: 6,
            totalStock: 6,
            isActive: true,
          },
        ],
        status: 'published',
      });
    expect(createProd.status).toBe(201);
    const createdProduct = createProd.body.data;
    expect(createdProduct.images.length).toBe(2);
    expect(createdProduct.variants.length).toBe(2);

    // Syncs directly to authenticated storefront product endpoint
    const pubDetail = await request(app)
      .get(`/api/v1/products/${createdProduct.slug}`)
      .set('Cookie', customerCookie);
    expect(pubDetail.status).toBe(200);
    expect(pubDetail.body.data.product.images.length).toBe(2);
    expect(pubDetail.body.data.product.variants.length).toBe(2);

    // Admin PATCH clears discountPrice cleanly
    const patchProd = await request(app)
      .patch(`/api/v1/admin/products/${createdProduct._id}`)
      .set('Authorization', `Bearer ${adminBearer}`)
      .send({ discountPrice: null });
    expect(patchProd.status).toBe(200);
    expect(patchProd.body.data.discountPrice).toBeUndefined();

    // Admin permanent delete removes un-ordered product
    const delProd = await request(app)
      .delete(`/api/v1/admin/products/${createdProduct._id}?permanent=true`)
      .set('Authorization', `Bearer ${adminBearer}`);
    expect(delProd.status).toBe(200);
    const afterDel = await request(app)
      .get(`/api/v1/products/${createdProduct.slug}`)
      .set('Cookie', customerCookie);
    expect(afterDel.status).toBe(404);

    // 3. Payment failure recording & clean retry with UPI/GPay channel intent
    const { Order } = await import('../src/models/Order');
    const { Payment } = await import('../src/models/Payment');
    const custMeRes = await request(app).get('/api/v1/auth/me').set('Cookie', customerCookie);
    expect(custMeRes.status).toBe(200);
    const sampleOrder = await Order.create({
      orderNumber: `SA-RETRY-${Date.now().toString().slice(-5)}`,
      user: custMeRes.body.data.user._id,
      orderType: 'physical',
      items: [
        {
          title: 'Coastal Horizon Tranquility Canvas',
          sku: 'SA-CAN-105-1824',
          productType: 'physical',
          quantity: 1,
          unitPrice: 4950,
          effectiveUnitPrice: 4950,
          lineTotal: 4950,
          weightGrams: 1650,
        },
      ],
      pricing: {
        subtotal: 4950,
        discountTotal: 0,
        shippingFee: 0,
        taxRatePercent: 12,
        taxTotal: 594,
        grandTotal: 5544,
        currency: 'INR',
      },
      shippingMethod: 'standard',
      paymentMethod: 'razorpay',
      paymentStatus: 'pending',
      fulfillmentStatus: 'order_placed',
    });

    await Payment.create({
      order: sampleOrder._id,
      amount: 5544,
      currency: 'INR',
      paymentMethod: 'upi',
      gateway: 'razorpay',
      gatewayOrderId: 'order_failed_attempt_1',
      idempotencyKey: `pay-${sampleOrder.orderNumber}`,
      status: 'created',
    });

    const failRes = await request(app)
      .post('/api/v1/payments/failure')
      .set('Cookie', customerCookie)
      .send({
      orderId: String(sampleOrder._id),
      gatewayOrderId: 'order_failed_attempt_1',
      reason: 'UPI collect timed out in Google Pay',
      code: 'BAD_REQUEST_ERROR',
    });
    expect(failRes.status).toBe(200);
    expect(failRes.body.data.paymentStatus).toBe('failed');
    expect(failRes.body.data.retryAvailable).toBe(true);

    // Next /payments/create attempt with failed existing payment handles retry cleanly
    const razorpayService = await import('../src/services/razorpayService');
    const createGwSpy = vi
      .spyOn(razorpayService, 'createGatewayOrder')
      .mockResolvedValue({
        configured: true,
        gatewayOrderId: 'order_retry_attempt_2',
        amountPaise: 554400,
        currency: 'INR',
        keyId: process.env.RAZORPAY_KEY_ID,
      });

    const retryRes = await request(app)
      .post('/api/v1/payments/create')
      .set('Cookie', customerCookie)
      .send({
      orderId: String(sampleOrder._id),
      preferredChannel: 'upi',
    });
    expect(retryRes.status).toBe(201);
    expect(retryRes.body.data.gatewayOrderId).toBe('order_retry_attempt_2');

    const refreshedOrder = await Order.findById(sampleOrder._id).lean();
    expect(refreshedOrder?.paymentStatus).toBe('pending');
    createGwSpy.mockRestore();

    await Payment.deleteMany({ order: sampleOrder._id });
    await Order.deleteOne({ _id: sampleOrder._id });

    // 4. Homepage feeds interleave Canvas Art and Roller Blinds in 1-to-1 sequence
    const homepageRes = await request(app).get('/api/v1/homepage').set('Cookie', customerCookie);
    expect(homepageRes.status).toBe(200);
    const { isRollerBlindItem } = await import('../src/utils/canvasCatalog');
    const newArrivalsSeq = homepageRes.body.data.newArrivals as Array<{ slug?: string; tags?: string[] }>;
    expect(newArrivalsSeq.length).toBeGreaterThanOrEqual(4);
    expect(isRollerBlindItem(newArrivalsSeq[0])).toBe(false);
    expect(isRollerBlindItem(newArrivalsSeq[1])).toBe(true);
    expect(isRollerBlindItem(newArrivalsSeq[2])).toBe(false);
    expect(isRollerBlindItem(newArrivalsSeq[3])).toBe(true);
  });

  it('11. Exposes /api/health, allows Vercel CORS preflight, and supports updating admin email & password', async () => {
    const healthAlias = await request(app).get('/api/health');
    expect(healthAlias.status).toBe(200);
    expect(healthAlias.body.data.status).toBe('ok');
    expect(healthAlias.body.data.database.connected).toBe(true);

    const preflightRes = await request(app)
      .options('/api/v1/auth/login')
      .set('Origin', 'https://storyart-beta.vercel.app')
      .set('Access-Control-Request-Method', 'POST')
      .set('Access-Control-Request-Headers', 'content-type,authorization,x-guest-session-id');
    expect([200, 204]).toContain(preflightRes.status);
    expect(preflightRes.headers['access-control-allow-origin']).toBe('https://storyart-beta.vercel.app');
    expect(preflightRes.headers['access-control-allow-credentials']).toBe('true');

    // Create a temporary admin staff account and test credential update flow
    const superAdminLogin = await request(app)
      .post('/api/v1/auth/login')
      .send({ loginId: 'admin@storyart.gallery', password: 'StoryArtAdmin!2026' });
    expect(superAdminLogin.status).toBe(200);
    const saToken = superAdminLogin.body.data.accessToken as string;

    const createStaffRes = await request(app)
      .post('/api/v1/admin/staff')
      .set('Authorization', `Bearer ${saToken}`)
      .send({
        name: 'Temp Manager',
        email: 'temp.manager@storyart.gallery',
        mobile: '+91 98100 99887',
        password: 'OldPassword!2026',
        role: 'order_manager',
      });
    expect(createStaffRes.status).toBe(201);

    const staffLogin = await request(app)
      .post('/api/v1/auth/login')
      .send({ loginId: 'temp.manager@storyart.gallery', password: 'OldPassword!2026' });
    expect(staffLogin.status).toBe(200);
    const staffToken = staffLogin.body.data.accessToken as string;

    // Customer cannot access admin credential update
    const custLogin = await request(app)
      .post('/api/v1/auth/login')
      .send({ loginId: 'collector@storyart.gallery', password: 'Collector!2026' });
    const custDenied = await request(app)
      .patch('/api/v1/admin/account/credentials')
      .set('Authorization', `Bearer ${custLogin.body.data.accessToken}`)
      .send({ currentPassword: 'Collector!2026', newPassword: 'HackerPass!2026' });
    expect(custDenied.status).toBe(403);

    // Wrong current password rejected
    const wrongCurrent = await request(app)
      .patch('/api/v1/admin/account/credentials')
      .set('Authorization', `Bearer ${staffToken}`)
      .send({ currentPassword: 'WrongPassword!', newPassword: 'NewPassword!2026' });
    expect(wrongCurrent.status).toBe(400);

    // Valid credential update changes email, username & password and rotates tokens
    const updateCreds = await request(app)
      .patch('/api/v1/admin/account/credentials')
      .set('Authorization', `Bearer ${staffToken}`)
      .send({
        currentPassword: 'OldPassword!2026',
        email: 'updated.manager@storyart.gallery',
        username: 'updated.mgr',
        newPassword: 'UpdatedPass!2026',
      });
    expect(updateCreds.status).toBe(200);
    expect(updateCreds.body.data.user.email).toBe('updated.manager@storyart.gallery');
    expect(updateCreds.body.data.user.username).toBe('updated.mgr');
    expect(updateCreds.body.data.accessToken).toBeTruthy();

    // Old password rejected, new username + new password accepted
    const oldLogin = await request(app)
      .post('/api/v1/auth/login')
      .send({ loginId: 'temp.manager@storyart.gallery', password: 'OldPassword!2026' });
    expect(oldLogin.status).toBe(401);

    const newLogin = await request(app)
      .post('/api/v1/auth/login')
      .send({ loginId: 'updated.mgr', password: 'UpdatedPass!2026' });
    expect(newLogin.status).toBe(200);
    expect(newLogin.body.data.user.email).toBe('updated.manager@storyart.gallery');

    const { User } = await import('../src/models/User');
    await User.deleteOne({ email: 'updated.manager@storyart.gallery' });
  });

  it('12. Handles concurrent cart item mutations without Mongoose VersionError', async () => {
    const custLogin = await request(app)
      .post('/api/v1/auth/login')
      .send({ loginId: 'collector@storyart.gallery', password: 'Collector!2026' });
    expect(custLogin.status).toBe(200);
    const custToken = custLogin.body.data.accessToken as string;

    const productsRes = await request(app)
      .get('/api/v1/products?limit=4')
      .set('Authorization', `Bearer ${custToken}`);
    expect(productsRes.status).toBe(200);
    const candidates = (productsRes.body.data as Array<{
      _id: string;
      variants: Array<{ _id: string; availableStock: number }>;
    }>).filter((p) => p.variants?.[0]?.availableStock >= 2);
    expect(candidates.length).toBeGreaterThanOrEqual(2);

    await request(app).delete('/api/v1/cart').set('Authorization', `Bearer ${custToken}`);

    const [firstAdd, secondAdd, thirdAdd] = await Promise.all([
      request(app)
        .post('/api/v1/cart/items')
        .set('Authorization', `Bearer ${custToken}`)
        .send({ productId: candidates[0]._id, variantId: candidates[0].variants[0]._id, quantity: 1 }),
      request(app)
        .post('/api/v1/cart/items')
        .set('Authorization', `Bearer ${custToken}`)
        .send({ productId: candidates[1]._id, variantId: candidates[1].variants[0]._id, quantity: 1 }),
      request(app)
        .post('/api/v1/cart/items')
        .set('Authorization', `Bearer ${custToken}`)
        .send({ productId: candidates[0]._id, variantId: candidates[0].variants[0]._id, quantity: 1 }),
    ]);

    expect(firstAdd.status).toBe(201);
    expect(secondAdd.status).toBe(201);
    expect(thirdAdd.status).toBe(201);

    const cartAfter = await request(app)
      .get('/api/v1/cart')
      .set('Authorization', `Bearer ${custToken}`);
    expect(cartAfter.status).toBe(200);
    const totalQty = (cartAfter.body.data.items as Array<{ quantity: number }>).reduce(
      (sum, item) => sum + item.quantity,
      0
    );
    expect(totalQty).toBe(3);

    await request(app).delete('/api/v1/cart').set('Authorization', `Bearer ${custToken}`);
  });

  it('13. Stores OTPs only as salted HMAC hashes, enforces unique OTP on resend, and purges expired/used OTPs from DB', async () => {
    const crypto = await import('crypto');
    const { RegistrationOtp } = await import('../src/models/RegistrationOtp');
    const { runScheduledMaintenanceTick } = await import('../src/jobs/queueService');

    const otpEmail = 'otp.security@storyart.gallery';
    const otpMobile = '+91 98333 44556';

    // 1. Send initial OTP -> verify 5-min default validity & salted HMAC storage
    const res1 = await request(app).post('/api/v1/auth/register/send-otp').send({
      name: 'OTP Security Test',
      email: otpEmail,
      mobile: otpMobile,
      channel: 'email',
    });
    expect(res1.status).toBe(200);
    expect(res1.body.data.expiresInSeconds).toBe(300);
    const otp1 = res1.body.data.devOtpPreview as string;
    const id1 = res1.body.data.verificationId as string;

    const dbDoc1 = await RegistrationOtp.findById(id1).lean();
    expect(dbDoc1).toBeTruthy();
    expect(dbDoc1!.otpSalt).toBeTruthy();
    expect(dbDoc1!.otpHash).toMatch(/^[a-f0-9]{64}$/);
    const unsaltedSha256 = crypto.createHash('sha256').update(otp1).digest('hex');
    expect(dbDoc1!.otpHash).not.toBe(otp1);
    expect(dbDoc1!.otpHash).not.toBe(unsaltedSha256);

    // 2. Repeating send without explicit Resend action returns active session without dispatching a duplicate OTP
    const duplicateSend = await request(app).post('/api/v1/auth/register/send-otp').send({
      name: 'OTP Security Test',
      email: otpEmail,
      mobile: otpMobile,
      channel: 'email',
      action: 'send',
    });
    expect(duplicateSend.status).toBe(200);
    expect(duplicateSend.body.data.alreadySent).toBe(true);
    expect(duplicateSend.body.data.verificationId).toBe(id1);
    expect(duplicateSend.body.data.devOtpPreview).toBeUndefined();

    // 3. Simulate past cooldown on active session & explicitly click Resend -> OTP must always be unique
    await RegistrationOtp.updateOne(
      { _id: id1 },
      { $set: { lastSentAt: new Date(Date.now() - 60_000) } }
    );
    const res2 = await request(app).post('/api/v1/auth/register/send-otp').send({
      name: 'OTP Security Test',
      email: otpEmail,
      mobile: otpMobile,
      channel: 'email',
      action: 'resend',
    });
    expect(res2.status).toBe(200);
    const otp2 = res2.body.data.devOtpPreview as string;
    const id2 = res2.body.data.verificationId as string;
    expect(otp2).not.toBe(otp1);
    expect(await RegistrationOtp.findById(id1)).toBeNull();

    // 3. Wrong OTP fails 5 times & purges DB record on 5th wrong attempt
    const wrongOtp = otp2 === '000000' ? '111111' : '000000';
    for (let attempt = 1; attempt <= 4; attempt += 1) {
      const failAttempt = await request(app).post('/api/v1/auth/register/verify-otp').send({
        verificationId: id2,
        otp: wrongOtp,
      });
      expect(failAttempt.status).toBe(400);
      expect(failAttempt.body.code).toBe('INVALID_OTP');
    }
    const fifthFail = await request(app).post('/api/v1/auth/register/verify-otp').send({
      verificationId: id2,
      otp: wrongOtp,
    });
    expect(fifthFail.status).toBe(429);
    expect(fifthFail.body.code).toBe('OTP_MAX_ATTEMPTS');
    expect(await RegistrationOtp.findById(id2)).toBeNull();

    // 4. Send fresh OTP after failure -> never repeats otp1 or otp2; verify expiry deletion
    const res3 = await request(app).post('/api/v1/auth/register/send-otp').send({
      name: 'OTP Security Test',
      email: otpEmail,
      mobile: otpMobile,
      channel: 'email',
    });
    expect(res3.status).toBe(200);
    const otp3 = res3.body.data.devOtpPreview as string;
    const id3 = res3.body.data.verificationId as string;
    expect(otp3).not.toBe(otp1);
    expect(otp3).not.toBe(otp2);

    // Expire id3 cleanly & verify verify-otp deletes it
    await RegistrationOtp.updateOne({ _id: id3 }, { $set: { expiresAt: new Date(Date.now() - 1000) } });
    const expiredRes = await request(app).post('/api/v1/auth/register/verify-otp').send({
      verificationId: id3,
      otp: otp3,
    });
    expect(expiredRes.status).toBe(400);
    expect(expiredRes.body.code).toBe('OTP_EXPIRED');
    expect(await RegistrationOtp.findById(id3)).toBeNull();

    // 5. Maintenance sweep removes any stale expired docs cleanly
    const res4 = await request(app).post('/api/v1/auth/register/send-otp').send({
      name: 'OTP Security Test',
      email: otpEmail,
      mobile: otpMobile,
      channel: 'email',
    });
    expect(res4.status).toBe(200);
    const otp4 = res4.body.data.devOtpPreview as string;
    const id4 = res4.body.data.verificationId as string;
    await RegistrationOtp.updateOne({ _id: id4 }, { $set: { expiresAt: new Date(Date.now() - 1000) } });
    await runScheduledMaintenanceTick();
    expect(await RegistrationOtp.findById(id4)).toBeNull();

    // 6. Valid OTP authentication wipes otpHash/otpSalt & completion removes DB document
    const res5 = await request(app).post('/api/v1/auth/register/send-otp').send({
      name: 'OTP Security Test',
      email: otpEmail,
      mobile: otpMobile,
      channel: 'email',
    });
    expect(res5.status).toBe(200);
    const otp5 = res5.body.data.devOtpPreview as string;
    const id5 = res5.body.data.verificationId as string;
    expect([otp1, otp2, otp3, otp4]).not.toContain(otp5);

    const verifyOk = await request(app).post('/api/v1/auth/register/verify-otp').send({
      verificationId: id5,
      otp: otp5,
    });
    expect(verifyOk.status).toBe(200);

    const postVerifyDoc = await RegistrationOtp.findById(id5).lean();
    expect(postVerifyDoc).toBeTruthy();
    expect(postVerifyDoc!.otpHash).toBeUndefined();
    expect(postVerifyDoc!.otpSalt).toBeUndefined();

    const completeOk = await request(app).post('/api/v1/auth/register/complete').send({
      verificationId: id5,
      completionToken: verifyOk.body.data.completionToken,
      password: 'SecurePassword!2026',
      confirmPassword: 'SecurePassword!2026',
    });
    expect(completeOk.status).toBe(201);
    expect(await RegistrationOtp.findById(id5)).toBeNull();
  });

  it('14. Exposes non-error /api/v1/auth/session check for guest refresh and falls back to valid cookie on /refresh', async () => {
    const guestSession = await request(app).get('/api/v1/auth/session');
    expect(guestSession.status).toBe(200);
    expect(guestSession.body.data.authenticated).toBe(false);
    expect(guestSession.body.data.user).toBeNull();

    const loginRes = await request(app).post('/api/v1/auth/login').send({
      loginId: 'collector@storyart.gallery',
      password: 'Collector!2026',
    });
    expect(loginRes.status).toBe(200);
    const cookies = loginRes.headers['set-cookie'] as unknown as string[];

    const authSession = await request(app)
      .get('/api/v1/auth/session')
      .set('Cookie', cookies);
    expect(authSession.status).toBe(200);
    expect(authSession.body.data.authenticated).toBe(true);
    expect(authSession.body.data.user.email).toBe('collector@storyart.gallery');

    // Stale body refreshToken still succeeds cleanly if HttpOnly cookie holds a valid refresh token
    const refreshFallback = await request(app)
      .post('/api/v1/auth/refresh')
      .set('Cookie', cookies)
      .send({ refreshToken: 'stale.body.token' });
    expect(refreshFallback.status).toBe(200);
    expect(refreshFallback.body.data.accessToken).toBeTruthy();
  });

  it('15. Sends confirmation email with PDF invoice, barcodes, product photos, full COD/UPI status & RRN refs', async () => {
    const emailService = await import('../src/services/emailService');
    const { generateCode128Png } = await import('../src/utils/barcode');
    const { confirmPaidOrder } = await import('../src/services/orderLifecycleService');
    const { Order } = await import('../src/models/Order');
    const { Payment } = await import('../src/models/Payment');

    // 1. Validate Code 128B PNG encoder output header
    const barcodePng = generateCode128Png('SA-20261221-BAR001');
    expect(barcodePng.subarray(0, 4).equals(Buffer.from([137, 80, 78, 71]))).toBe(true);

    const sendEmailSpy = vi
      .spyOn(emailService, 'sendEmail')
      .mockResolvedValue({ status: 'sent' });

    const custLogin = await request(app).post('/api/v1/auth/login').send({
      loginId: 'collector@storyart.gallery',
      password: 'Collector!2026',
    });
    expect(custLogin.status).toBe(200);
    const custToken = custLogin.body.data.accessToken as string;

    const prodRes = await request(app)
      .get('/api/v1/products?limit=2')
      .set('Authorization', `Bearer ${custToken}`);
    expect(prodRes.status).toBe(200);
    const sampleProd = prodRes.body.data[0];
    expect(sampleProd).toBeTruthy();

    // 2. COD order dispatches confirmation email + PDF invoice + COD full status + barcode
    const codOrderRes = await request(app)
      .post('/api/v1/orders')
      .set('Authorization', `Bearer ${custToken}`)
      .send({
        paymentMethod: 'cod',
        shippingMethod: 'standard',
        shippingAddress: {
          fullName: 'Aarav Test',
          phone: '+91 98111 22334',
          email: 'collector@storyart.gallery',
          line1: '18 Rope Walk Lane',
          city: 'Mumbai',
          state: 'Maharashtra',
          postalCode: '400001',
          country: 'India',
        },
        directItems: [
          {
            productId: sampleProd._id,
            variantId: sampleProd.variants[0]._id,
            quantity: 1,
          },
        ],
      });
    expect(codOrderRes.status).toBe(201);
    const codOrder = codOrderRes.body.data;

    expect(sendEmailSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        to: 'collector@storyart.gallery',
        subject: expect.stringContaining(codOrder.orderNumber),
        html: expect.stringMatching(/Cash on Delivery \(COD\).*Pay Upon Delivery/),
        attachments: expect.arrayContaining([
          expect.objectContaining({
            filename: `STORYART-Invoice-${codOrder.orderNumber}.pdf`,
            contentType: 'application/pdf',
          }),
        ]),
      })
    );

    const codCall = sendEmailSpy.mock.calls[0]?.[0];
    expect(codCall?.html).toContain(`Barcode ${codOrder.orderNumber}`);
    const codPdfAtt = codCall?.attachments?.find((a) => a.filename.endsWith('.pdf'));
    expect(codPdfAtt?.content.subarray(0, 5).toString('ascii')).toBe('%PDF-');

    // Downloadable PDF endpoint works for customer & admin
    const pdfDownload = await request(app)
      .get(`/api/v1/orders/${codOrder._id}/invoice/pdf`)
      .set('Authorization', `Bearer ${custToken}`);
    expect(pdfDownload.status).toBe(200);
    expect(pdfDownload.headers['content-type']).toContain('application/pdf');

    const jsonInvoice = await request(app)
      .get(`/api/v1/orders/${codOrder._id}/invoice`)
      .set('Authorization', `Bearer ${custToken}`);
    expect(jsonInvoice.status).toBe(200);
    expect(jsonInvoice.body.data.orderTime).toContain('IST');
    expect(jsonInvoice.body.data.paymentDetails.fullStatusText).toContain('Pay Upon Delivery');

    // 3. Verified UPI order sends confirmation email with UPI RRN, Transaction ID, PDF & barcode
    sendEmailSpy.mockClear();
    const upiOrder = await Order.create({
      orderNumber: `SA-UPI-${Date.now().toString().slice(-6)}`,
      orderType: 'physical',
      user: codOrder.user,
      guestEmail: 'collector@storyart.gallery',
      items: [
        {
          product: sampleProd._id,
          title: sampleProd.title,
          slug: sampleProd.slug,
          sku: sampleProd.variants[0].sku,
          image: sampleProd.images?.[0]?.url,
          productType: 'physical',
          variantLabel: sampleProd.variants[0].label,
          quantity: 1,
          unitPrice: 4500,
          effectiveUnitPrice: 4500,
          lineTotal: 4500,
          weightGrams: 1200,
        },
      ],
      pricing: {
        subtotal: 4500,
        discountTotal: 0,
        shippingFee: 0,
        taxRatePercent: 12,
        taxTotal: 540,
        grandTotal: 5040,
        currency: 'INR',
      },
      shippingAddressSnapshot: codOrder.shippingAddressSnapshot,
      billingAddressSnapshot: codOrder.billingAddressSnapshot,
      shippingMethod: 'standard',
      paymentMethod: 'razorpay',
      paymentStatus: 'pending',
      fulfillmentStatus: 'order_placed',
    });

    const upiPayment = await Payment.create({
      order: upiOrder._id,
      user: codOrder.user,
      amount: 5040,
      currency: 'INR',
      paymentMethod: 'upi (collector@okaxis)',
      paymentSubMethod: 'UPI / Google Pay (collector@okaxis)',
      upiVpa: 'collector@okaxis',
      upiReferenceNumber: '435612987654',
      gateway: 'razorpay',
      gatewayOrderId: 'order_upi_test_99',
      gatewayPaymentId: 'pay_upi_ref_test_01',
      idempotencyKey: `upi-bill-${upiOrder.orderNumber}`,
      status: 'captured',
    });

    await confirmPaidOrder({
      orderId: upiOrder._id,
      paymentId: upiPayment._id as mongoose.Types.ObjectId,
      gatewayPaymentId: 'pay_upi_ref_test_01',
    });

    expect(sendEmailSpy).toHaveBeenCalledTimes(1);
    const upiEmail = sendEmailSpy.mock.calls[0]?.[0];
    expect(upiEmail?.html).toContain('Paid via UPI / Google Pay (collector@okaxis)');
    expect(upiEmail?.html).toContain('pay_upi_ref_test_01');
    expect(upiEmail?.html).toContain('435612987654');
    expect(upiEmail?.html).toContain('IST');
    expect(upiEmail?.attachments?.some((a) => a.filename === `STORYART-Invoice-${upiOrder.orderNumber}.pdf`)).toBe(true);

    // Confirming again does not send a duplicate bill email
    await confirmPaidOrder({
      orderId: upiOrder._id,
      paymentId: upiPayment._id as mongoose.Types.ObjectId,
      gatewayPaymentId: 'pay_upi_ref_test_01',
    });
    expect(sendEmailSpy).toHaveBeenCalledTimes(1);

    sendEmailSpy.mockRestore();
  });

  it('Rejects orders and saved addresses without a valid 6-digit Indian PIN code', async () => {
    const products = await request(app)
      .get('/api/v1/products?limit=48')
      .set('Cookie', customerCookie);
    const product = products.body.data.find(
      (item: { productType?: string; variants: Array<{ availableStock: number }> }) =>
        item.productType === 'physical' &&
        item.variants.some((v) => v.availableStock > 0)
    );
    expect(product).toBeTruthy();
    const variant = product.variants.find(
      (item: { availableStock: number }) => item.availableStock > 0
    );

    const invalidOrderRes = await request(app)
      .post('/api/v1/orders')
      .set('Cookie', customerCookie)
      .send({
        paymentMethod: 'cod',
        shippingMethod: 'standard',
        shippingAddress: {
          fullName: 'Aarav Patel',
          phone: '9825011223',
          line1: '101 CG Road',
          state: 'Gujarat',
          city: 'Ahmedabad',
          postalCode: '3800',
          country: 'India',
        },
        directItems: [{ productId: product._id, variantId: variant._id, quantity: 1 }],
      });
    expect(invalidOrderRes.status).toBe(400);

    const leadingZeroPinAddressRes = await request(app)
      .post('/api/v1/addresses')
      .set('Cookie', customerCookie)
      .send({
        label: 'Studio',
        fullName: 'Aarav Patel',
        phone: '9825011223',
        line1: '101 CG Road',
        state: 'Gujarat',
        city: 'Ahmedabad',
        postalCode: '080001',
        country: 'India',
      });
    expect(leadingZeroPinAddressRes.status).toBe(400);

    const validAddressRes = await request(app)
      .post('/api/v1/addresses')
      .set('Cookie', customerCookie)
      .send({
        label: 'Studio',
        fullName: 'Aarav Patel',
        phone: '9825011223',
        line1: '101 CG Road',
        state: 'Gujarat',
        city: 'Ahmedabad',
        postalCode: '380009',
        country: 'India',
      });
    expect(validAddressRes.status).toBe(201);

    const paymentConfigRes = await request(app)
      .get('/api/v1/payments/config')
      .set('Cookie', customerCookie);
    expect(paymentConfigRes.status).toBe(200);
    expect(paymentConfigRes.body.data).toHaveProperty('configured');
    expect(['live', 'test', 'unconfigured']).toContain(paymentConfigRes.body.data.mode);
  });

  it('Records landing collector email inquiry in database and notifies active admin email(s)', async () => {
    const emailService = await import('../src/services/emailService');
    const { User } = await import('../src/models/User');
    const { ContactInquiry } = await import('../src/models/Engagement');
    const sendEmailSpy = vi
      .spyOn(emailService, 'sendEmail')
      .mockResolvedValue({ status: 'sent' });

    try {
      const admins = await User.find({ role: 'super_admin', accountStatus: 'active' })
        .select('email')
        .lean();
      expect(admins.length).toBeGreaterThan(0);

      const visitorEmail = `collector.inquiry.${Date.now()}@example.com`;
      const res = await request(app)
        .post('/api/v1/newsletter')
        .set('Cookie', customerCookie)
        .send({
          email: visitorEmail,
          name: 'Meera Nair',
        });
      expect(res.status).toBe(201);

      const recordedInquiry = await ContactInquiry.findOne({ email: visitorEmail }).lean();
      expect(recordedInquiry).toBeTruthy();
      expect(recordedInquiry?.subject).toBe('Private Collector List Inquiry');

      for (const admin of admins) {
        expect(sendEmailSpy).toHaveBeenCalledWith(
          expect.objectContaining({
            to: admin.email.toLowerCase(),
            subject: expect.stringContaining(visitorEmail),
          })
        );
      }

      expect(sendEmailSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          to: visitorEmail,
          subject: expect.stringContaining('Private Collector List'),
        })
      );
    } finally {
      sendEmailSpy.mockRestore();
    }
  });

  it('Supports end-to-end forgot-password recovery via 6-digit OTP and reset token link', async () => {
    const resetTargetEmail = 'collector@storyart.gallery';

    // 1. Request reset OTP & token, and reject mismatched confirmPassword or wrong OTP
    const forgotRes = await request(app).post('/api/v1/auth/forgot-password').send({
      email: resetTargetEmail,
    });
    expect(forgotRes.status).toBe(200);
    const { devOtpPreview, devResetTokenPreview } = forgotRes.body.data || {};
    expect(devOtpPreview).toMatch(/^\d{6}$/);
    expect(devResetTokenPreview).toBeTruthy();

    const mismatchRes = await request(app).post('/api/v1/auth/reset-password').send({
      email: resetTargetEmail,
      otp: devOtpPreview,
      password: 'NewPassword!2026',
      confirmPassword: 'DifferentPassword!2026',
    });
    expect(mismatchRes.status).toBe(400);

    const wrongOtp = devOtpPreview === '111111' ? '222222' : '111111';
    const wrongOtpRes = await request(app).post('/api/v1/auth/reset-password').send({
      email: resetTargetEmail,
      otp: wrongOtp,
      password: 'NewPassword!2026',
      confirmPassword: 'NewPassword!2026',
    });
    expect(wrongOtpRes.status).toBe(400);
    expect(wrongOtpRes.body.code).toBe('INVALID_RESET_OTP');

    // 2. Valid 6-digit OTP resets password and allows sign-in with the new password
    const otpResetRes = await request(app).post('/api/v1/auth/reset-password').send({
      email: resetTargetEmail,
      otp: devOtpPreview,
      password: 'NewPassword!2026',
      confirmPassword: 'NewPassword!2026',
    });
    expect(otpResetRes.status).toBe(200);

    const newLoginRes = await request(app).post('/api/v1/auth/login').send({
      loginId: resetTargetEmail,
      password: 'NewPassword!2026',
    });
    expect(newLoginRes.status).toBe(200);

    // 3. Request another recovery and reset back via token link to restore Collector!2026
    const forgotSecondRes = await request(app).post('/api/v1/auth/forgot-password').send({
      email: resetTargetEmail,
    });
    expect(forgotSecondRes.status).toBe(200);
    const secondToken = forgotSecondRes.body.data?.devResetTokenPreview;
    expect(secondToken).toBeTruthy();

    const tokenResetRes = await request(app).post('/api/v1/auth/reset-password').send({
      token: secondToken,
      password: 'Collector!2026',
      confirmPassword: 'Collector!2026',
    });
    expect(tokenResetRes.status).toBe(200);

    const restoredLoginRes = await request(app).post('/api/v1/auth/login').send({
      loginId: resetTargetEmail,
      password: 'Collector!2026',
    });
    expect(restoredLoginRes.status).toBe(200);
  });

  it('Populates product images in Admin Orders list and omits payment method/status/UPI summary from invoice PDF', async () => {
    const zlib = await import('zlib');
    const { Order } = await import('../src/models/Order');
    const { Product } = await import('../src/models/Product');
    const { Payment } = await import('../src/models/Payment');

    const adminLoginRes = await request(app).post('/api/v1/auth/login').send({
      loginId: 'admin@storyart.gallery',
      password: 'StoryArtAdmin!2026',
    });
    expect(adminLoginRes.status).toBe(200);
    const adminToken = adminLoginRes.body.data.accessToken as string;

    const sampleProduct = await Product.findOne({ 'images.0': { $exists: true } }).lean();
    expect(sampleProduct).toBeTruthy();

    // Order intentionally omits item.image & item.slug to verify fallback hydration for Admin Orders Image column
    const imgTestOrder = await Order.create({
      orderNumber: `SA-IMG-${Date.now().toString().slice(-6)}`,
      orderType: 'physical',
      guestEmail: 'admin.img.test@storyart.gallery',
      items: [
        {
          product: sampleProduct!._id,
          title: sampleProduct!.title,
          sku: sampleProduct!.variants[0]?.sku || 'SA-SKU-001',
          productType: 'physical',
          variantLabel: sampleProduct!.variants[0]?.label,
          quantity: 1,
          unitPrice: 4500,
          effectiveUnitPrice: 4500,
          lineTotal: 4500,
          weightGrams: 1200,
        },
        {
          title: 'Majestic Mountain Peak Canvas',
          sku: 'SA-LEGACY-MOUNT',
          image: '/uploads/story-art/deleted-majestic-mountain-preview.jpg',
          productType: 'physical',
          variantLabel: '24x36 in',
          quantity: 1,
          unitPrice: 5600,
          effectiveUnitPrice: 5600,
          lineTotal: 5600,
          weightGrams: 1500,
        },
      ],
      pricing: {
        subtotal: 4500,
        discountTotal: 0,
        shippingFee: 0,
        taxRatePercent: 12,
        taxTotal: 540,
        grandTotal: 5040,
        currency: 'INR',
      },
      shippingMethod: 'standard',
      paymentMethod: 'razorpay',
      paymentStatus: 'paid',
      fulfillmentStatus: 'processing',
    });

    await Payment.create({
      order: imgTestOrder._id,
      amount: 5040,
      currency: 'INR',
      paymentMethod: 'upi',
      paymentSubMethod: 'UPI / Google Pay (test@okaxis)',
      upiVpa: 'test@okaxis',
      upiReferenceNumber: '998877665544',
      gateway: 'razorpay',
      gatewayOrderId: 'order_pdf_hide_test',
      gatewayPaymentId: 'pay_pdf_hide_test',
      idempotencyKey: `img-pdf-${imgTestOrder.orderNumber}`,
      status: 'captured',
    });

    const ordersRes = await request(app)
      .get(`/api/v1/admin/orders?search=${imgTestOrder.orderNumber}`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(ordersRes.status).toBe(200);
    const listed = (ordersRes.body.data as Array<{
      _id: string;
      items: Array<{ image?: string; slug?: string }>;
    }>).find((o) => String(o._id) === String(imgTestOrder._id));
    expect(listed).toBeTruthy();
    expect(listed!.items[0].image).toBe(sampleProduct!.images[0].url);
    expect(listed!.items[0].slug).toBe(sampleProduct!.slug);
    expect(listed!.items[1].image).toMatch(/^\/images\/.+\.(jpg|jpeg)$/i);
    expect(listed!.items[1].image).not.toContain('deleted-majestic-mountain');

    const pdfRes = await request(app)
      .get(`/api/v1/admin/orders/${imgTestOrder._id}/invoice/pdf`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(pdfRes.status).toBe(200);
    expect(pdfRes.headers['content-type']).toContain('application/pdf');

    const pdfBuf = Buffer.isBuffer(pdfRes.body) ? pdfRes.body : Buffer.from(pdfRes.text || '');
    const decodedChunks: string[] = [];
    let cursor = 0;
    while (cursor < pdfBuf.length) {
      const startMarker = pdfBuf.indexOf('stream', cursor);
      if (startMarker === -1) break;
      let streamStart = startMarker + 6;
      if (pdfBuf[streamStart] === 0x0d && pdfBuf[streamStart + 1] === 0x0a) streamStart += 2;
      else if (pdfBuf[streamStart] === 0x0a) streamStart += 1;
      const streamEnd = pdfBuf.indexOf('endstream', streamStart);
      if (streamEnd === -1) break;
      const slice = pdfBuf.subarray(streamStart, streamEnd);
      try {
        decodedChunks.push(zlib.inflateSync(slice).toString('latin1'));
      } catch {
        // non-flate stream
      }
      cursor = streamEnd + 9;
    }
    const extractedPdfOps = decodedChunks.join('\n');
    const decodedPdfText = (extractedPdfOps.match(/<[0-9a-fA-F]+>/g) || [])
      .map((token) => Buffer.from(token.slice(1, -1), 'hex').toString('latin1'))
      .join('');
    expect(decodedPdfText).toContain('DISPATCH & SHIPPING DETAILS');
    expect(decodedPdfText).not.toContain('PAYMENT & TRANSACTION SUMMARY');
    expect(decodedPdfText).not.toContain('Payment Method:');
    expect(decodedPdfText).not.toContain('UPI Ref No.');

    await Payment.deleteMany({ order: imgTestOrder._id });
    await Order.deleteOne({ _id: imgTestOrder._id });
  });

  it('Excludes guest payments and hydrates product images on Admin Payments list', async () => {
    const { Order } = await import('../src/models/Order');
    const { Payment } = await import('../src/models/Payment');
    const { Product } = await import('../src/models/Product');
    const { User } = await import('../src/models/User');

    const adminLoginRes = await request(app).post('/api/v1/auth/login').send({
      loginId: 'admin@storyart.gallery',
      password: 'StoryArtAdmin!2026',
    });
    expect(adminLoginRes.status).toBe(200);
    const adminToken = adminLoginRes.body.data.accessToken as string;

    const collector = await User.findOne({ email: 'collector@storyart.gallery' }).lean();
    const product = await Product.findOne({ 'images.0': { $exists: true } }).lean();
    expect(collector).toBeTruthy();
    expect(product).toBeTruthy();

    const regOrder = await Order.create({
      orderNumber: `SA-PAYREG-${Date.now().toString().slice(-5)}`,
      orderType: 'physical',
      user: collector!._id,
      items: [
        {
          product: product!._id,
          title: product!.title,
          sku: product!.variants[0]?.sku || 'SA-PAY-01',
          productType: 'physical',
          quantity: 1,
          unitPrice: 4200,
          effectiveUnitPrice: 4200,
          lineTotal: 4200,
          weightGrams: 1100,
        },
      ],
      pricing: {
        subtotal: 4200,
        discountTotal: 0,
        shippingFee: 0,
        taxRatePercent: 12,
        taxTotal: 504,
        grandTotal: 4704,
        currency: 'INR',
      },
      shippingMethod: 'standard',
      paymentMethod: 'razorpay',
      paymentStatus: 'paid',
      fulfillmentStatus: 'processing',
    });

    const guestOrder = await Order.create({
      orderNumber: `SA-PAYGST-${Date.now().toString().slice(-5)}`,
      orderType: 'physical',
      guestEmail: 'guest.hide@example.com',
      items: [
        {
          product: product!._id,
          title: product!.title,
          sku: product!.variants[0]?.sku || 'SA-PAY-02',
          productType: 'physical',
          quantity: 1,
          unitPrice: 4200,
          effectiveUnitPrice: 4200,
          lineTotal: 4200,
          weightGrams: 1100,
        },
      ],
      pricing: {
        subtotal: 4200,
        discountTotal: 0,
        shippingFee: 0,
        taxRatePercent: 12,
        taxTotal: 504,
        grandTotal: 4704,
        currency: 'INR',
      },
      shippingMethod: 'standard',
      paymentMethod: 'razorpay',
      paymentStatus: 'pending',
      fulfillmentStatus: 'order_placed',
    });

    const regPayment = await Payment.create({
      order: regOrder._id,
      user: collector!._id,
      amount: 4704,
      currency: 'INR',
      paymentMethod: 'upi',
      gateway: 'razorpay',
      gatewayOrderId: 'order_reg_vis',
      gatewayPaymentId: 'pay_reg_vis',
      idempotencyKey: `reg-pay-${regOrder.orderNumber}`,
      status: 'captured',
    });

    const guestPayment = await Payment.create({
      order: guestOrder._id,
      user: null,
      amount: 4704,
      currency: 'INR',
      paymentMethod: 'upi',
      gateway: 'razorpay',
      gatewayOrderId: 'order_guest_hide',
      idempotencyKey: `guest-pay-${guestOrder.orderNumber}`,
      status: 'failed',
    });

    const payRes = await request(app)
      .get('/api/v1/admin/payments')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(payRes.status).toBe(200);

    const rows = payRes.body.data as Array<{
      _id: string;
      user?: { email?: string } | null;
      order?: { orderNumber?: string; items?: Array<{ image?: string; slug?: string }> } | null;
    }>;

    expect(rows.some((r) => String(r._id) === String(guestPayment._id))).toBe(false);
    expect(rows.every((r) => Boolean(r.user?.email))).toBe(true);

    const foundReg = rows.find((r) => String(r._id) === String(regPayment._id));
    expect(foundReg).toBeTruthy();
    expect(foundReg!.order?.orderNumber).toBe(regOrder.orderNumber);
    expect(foundReg!.order?.items?.[0]?.image).toBe(product!.images[0].url);
    expect(foundReg!.order?.items?.[0]?.slug).toBe(product!.slug);

    await Payment.deleteMany({ _id: { $in: [regPayment._id, guestPayment._id] } });
    await Order.deleteMany({ _id: { $in: [regOrder._id, guestOrder._id] } });
  });

  it('Enforces valid Studio GSTIN on invoice, COD max cap, paid cancel refund state, and telemetry headers', async () => {
    const adminLogin = await request(app).post('/api/v1/auth/login').send({
      email: 'admin@storyart.gallery',
      password: process.env.ADMIN_PASSWORD || 'StoryArtAdmin!2026',
    });
    const adminToken = adminLogin.body.data.accessToken as string;

    const meRes = await request(app).get('/api/v1/auth/me').set('Cookie', customerCookie);
    expect(meRes.status).toBe(200);
    const activeCustomerId = meRes.body.data.user._id as string;

    const { Product } = await import('../src/models/Product');
    const { Order } = await import('../src/models/Order');
    const { Payment } = await import('../src/models/Payment');
    const product = await Product.findOne({ productType: 'physical', status: 'published' }).lean();
    expect(activeCustomerId).toBeTruthy();
    expect(product).toBeTruthy();

    // Reject invalid GSTIN
    const badGstinRes = await request(app)
      .patch('/api/v1/admin/settings')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        settings: [{ key: 'studio_gstin', group: 'tax', value: '27INVALIDGSTIN' }],
      });
    expect(badGstinRes.status).toBe(400);

    // Save valid Gujarat GSTIN + HSN + tight COD cap
    const goodSettingsRes = await request(app)
      .patch('/api/v1/admin/settings')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        settings: [
          { key: 'studio_legal_name', group: 'general', value: 'Story Art Studio Surat' },
          { key: 'studio_gstin', group: 'tax', value: '24AABCS1429B1Z5' },
          { key: 'studio_hsn_code', group: 'tax', value: '9701' },
          { key: 'cod_max_order_amount', group: 'shipping', value: 100 },
        ],
      });
    expect(goodSettingsRes.status).toBe(200);

    // Paid Razorpay order -> cancel marks refund review & checks invoice GSTIN
    const paidOrder = await Order.create({
      orderNumber: `SA-REFUND-${Date.now().toString().slice(-5)}`,
      user: activeCustomerId,
      orderType: 'physical',
      items: [
        {
          product: product!._id,
          title: product!.title,
          sku: product!.variants[0]?.sku || 'SA-REF-01',
          productType: 'physical',
          quantity: 1,
          unitPrice: 3500,
          effectiveUnitPrice: 3500,
          lineTotal: 3500,
          weightGrams: 1000,
        },
      ],
      pricing: {
        subtotal: 3500,
        discountTotal: 0,
        shippingFee: 0,
        taxRatePercent: 12,
        taxTotal: 420,
        grandTotal: 3920,
        currency: 'INR',
      },
      shippingAddressSnapshot: {
        fullName: 'Collector Test',
        phone: '+91 98000 11111',
        line1: '10 Gallery Street',
        city: 'Surat',
        state: 'Gujarat',
        postalCode: '394210',
        country: 'India',
      },
      shippingMethod: 'standard',
      paymentMethod: 'razorpay',
      paymentStatus: 'paid',
      fulfillmentStatus: 'payment_confirmed',
    });

    const capturedPay = await Payment.create({
      order: paidOrder._id,
      user: activeCustomerId,
      amount: 3920,
      currency: 'INR',
      paymentMethod: 'upi',
      gateway: 'razorpay',
      gatewayOrderId: `order_ref_${Date.now()}`,
      gatewayPaymentId: `pay_ref_${Date.now()}`,
      idempotencyKey: `ref-pay-${paidOrder.orderNumber}`,
      status: 'captured',
    });
    paidOrder.paymentRef = capturedPay._id as typeof paidOrder.paymentRef;
    await paidOrder.save();

    const invoiceRes = await request(app)
      .get(`/api/v1/orders/${paidOrder._id}/invoice`)
      .set('Cookie', customerCookie);
    expect(invoiceRes.status).toBe(200);
    expect(invoiceRes.body.data.seller.gstin).toBe('24AABCS1429B1Z5');
    expect(invoiceRes.body.data.seller.hsnCode).toBe('9701');
    expect(invoiceRes.headers['x-request-id']).toBeTruthy();

    // Paid cancel triggers pending refund record when Razorpay key isn't active in test
    const cancelRes = await request(app)
      .post(`/api/v1/orders/${paidOrder._id}/cancel`)
      .set('Cookie', customerCookie)
      .send({ reason: 'Changed mind' });
    expect(cancelRes.status).toBe(200);
    expect(cancelRes.body.data.fulfillmentStatus).toBe('cancelled');
    const updatedPay = await Payment.findById(capturedPay._id).lean();
    expect(updatedPay?.refundDetails?.status).toBe('pending_manual_review');

    // Enforce COD cap
    const codDenied = await request(app)
      .post('/api/v1/orders')
      .set('Cookie', customerCookie)
      .send({
        directItems: [{ productId: String(product!._id), variantId: String(product!.variants[0]._id), quantity: 1 }],
        shippingAddress: {
          fullName: 'Collector Test',
          phone: '+91 98000 11111',
          line1: '10 Gallery Street',
          city: 'Surat',
          state: 'Gujarat',
          postalCode: '394210',
          country: 'India',
        },
        shippingMethod: 'standard',
        paymentMethod: 'cod',
      });
    expect(codDenied.status).toBe(400);
    expect(codDenied.body.code).toBe('COD_LIMIT_EXCEEDED');

    // Client telemetry endpoint accepts sanitized crash payload
    const telRes = await request(app)
      .post('/api/v1/telemetry/client-error')
      .send({ message: 'Sample WebGL test error', path: '/' });
    expect(telRes.status).toBe(200);

    // Reset COD cap & test GSTIN
    await request(app)
      .patch('/api/v1/admin/settings')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        settings: [
          { key: 'studio_gstin', group: 'tax', value: '' },
          { key: 'cod_max_order_amount', group: 'shipping', value: 0 },
        ],
      });
    await Payment.deleteMany({ _id: capturedPay._id });
    await Order.deleteMany({ _id: paidOrder._id });
  });

  it('Manages 3D Luxury Gallery curation via Admin API and hydrates selected bays on GET /homepage', async () => {
    const adminLogin = await request(app).post('/api/v1/auth/login').send({
      email: 'admin@storyart.gallery',
      password: process.env.ADMIN_PASSWORD || 'StoryArtAdmin!2026',
    });
    const adminToken = adminLogin.body.data.accessToken as string;

    // Customer cannot read/write Admin Gallery Curation
    const custDenied = await request(app)
      .get('/api/v1/admin/gallery-curation')
      .set('Cookie', customerCookie);
    expect(custDenied.status).toBe(403);

    const getRes = await request(app)
      .get('/api/v1/admin/gallery-curation')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(getRes.status).toBe(200);
    const catalog = getRes.body.data.catalogProducts as Array<{ _id: string; title: string; slug: string }>;
    expect(catalog.length).toBeGreaterThan(2);

    const chosenLiving = catalog[0];
    const chosenCenter = catalog[1];

    // Rejects invalid URLs (SSRF guard) & invalid crop dimensions
    const badUrlRes = await request(app)
      .put('/api/v1/admin/gallery-curation')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        livingRoomProductId: chosenLiving._id,
        bays: [{ bayIndex: 7, customImageUrl: 'http://169.254.169.254/latest/meta-data' }],
      });
    expect(badUrlRes.status).toBe(400);

    // Save curated living room + Center Wall bay 7 override (normalizes internal origin upload URLs)
    const saveRes = await request(app)
      .put('/api/v1/admin/gallery-curation')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        livingRoomProductId: chosenLiving._id,
        bays: [
          {
            bayIndex: 7,
            productId: chosenCenter._id,
            customImageUrl: 'https://api.storyart.studio/uploads/story-art/gallery/custom-test.jpg',
            customTitle: 'Curated Centerpiece Override',
            customPrice: 6490,
            cropRect: [0.18, 0.22, 0.824, 0.65],
          },
        ],
      });
    expect(saveRes.status).toBe(200);
    expect(saveRes.body.data.livingRoomProductId).toBe(chosenLiving._id);
    expect(saveRes.body.data.bays).toHaveLength(1);
    expect(saveRes.body.data.bays[0].customImageUrl).toBe('/uploads/story-art/gallery/custom-test.jpg');

    const hpRes = await request(app).get('/api/v1/homepage');
    expect(hpRes.status).toBe(200);
    expect(hpRes.headers['cache-control']).toContain('no-store');
    expect(hpRes.body.data.galleryCuration.livingRoomProductId).toBe(chosenLiving._id);
    expect(hpRes.body.data.galleryCuration.bays[0].customTitle).toBe('Curated Centerpiece Override');
    expect(hpRes.body.data.galleryCuration.bays[0].customImageUrl).toBe(
      '/uploads/story-art/gallery/custom-test.jpg'
    );
    const hpCanvasIds = (hpRes.body.data.canvasCollection as Array<{ _id: string }>).map((p) =>
      String(p._id)
    );
    const adminCatalogIds = catalog.map((p) => String(p._id));
    expect(hpCanvasIds).toEqual(adminCatalogIds);
    expect(
      (hpRes.body.data.curatedGalleryProducts as Array<{ _id: string }>).some(
        (p) => String(p._id) === String(chosenCenter._id)
      )
    ).toBe(true);

    // Restore empty curation after test
    const resetRes = await request(app)
      .put('/api/v1/admin/gallery-curation')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ livingRoomProductId: null, bays: [] });
    expect(resetRes.status).toBe(200);
  });

  it('Redacts internal DB/admin fields from public settings and deduplicates repeated newsletter inquiries', async () => {
    const settingsRes = await request(app).get('/api/v1/settings');
    expect(settingsRes.status).toBe(200);
    const settingsList = settingsRes.body.data.settings as Array<Record<string, unknown>>;
    expect(Array.isArray(settingsList)).toBe(true);
    expect(settingsList.every((s) => !('updatedBy' in s) && !('_id' in s))).toBe(true);

    const uniqueEmail = `dedupe-${Date.now()}@example.com`;
    const first = await request(app).post('/api/v1/newsletter').send({ email: uniqueEmail });
    expect(first.status).toBe(201);
    const second = await request(app).post('/api/v1/newsletter').send({ email: uniqueEmail });
    expect(second.status).toBe(200);

    const { ContactInquiry } = await import('../src/models/Engagement');
    const inquiryCount = await ContactInquiry.countDocuments({
      email: uniqueEmail,
      subject: 'Private Collector List Inquiry',
    });
    expect(inquiryCount).toBe(1);
  });
});
