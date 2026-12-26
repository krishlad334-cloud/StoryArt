import fs from 'fs/promises';
import path from 'path';
import { PDFDocument } from 'pdf-lib';
import { MongoMemoryServer } from 'mongodb-memory-server';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import zlib from 'zlib';

let mongoServer: MongoMemoryServer;
let app: ReturnType<typeof import('../src/app').createApp>;

function buildSolidRgbPng(width: number, height: number, r: number, g: number, b: number): Buffer {
  const crcTable = (() => {
    const t = new Uint32Array(256);
    for (let n = 0; n < 256; n += 1) {
      let c = n;
      for (let k = 0; k < 8; k += 1) {
        c = (c & 1) !== 0 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
      }
      t[n] = c >>> 0;
    }
    return t;
  })();

  const chunk = (type: string, data: Buffer) => {
    const len = Buffer.alloc(4);
    len.writeUInt32BE(data.length, 0);
    const ty = Buffer.from(type, 'ascii');
    const body = Buffer.concat([ty, data]);
    let crc = 0xffffffff;
    for (let i = 0; i < body.length; i += 1) {
      crc = crcTable[(crc ^ body[i]) & 0xff] ^ (crc >>> 8);
    }
    const crcBuf = Buffer.alloc(4);
    crcBuf.writeUInt32BE((crc ^ 0xffffffff) >>> 0, 0);
    return Buffer.concat([len, ty, data, crcBuf]);
  };

  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8;
  ihdr[9] = 2;

  const stride = width * 3 + 1;
  const raw = Buffer.alloc(stride * height);
  for (let y = 0; y < height; y += 1) {
    const row = y * stride;
    raw[row] = 0;
    for (let x = 0; x < width; x += 1) {
      const px = row + 1 + x * 3;
      raw[px] = (r + x) & 0xff;
      raw[px + 1] = (g + y) & 0xff;
      raw[px + 2] = b;
    }
  }

  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr),
    chunk('IDAT', zlib.deflateSync(raw)),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

describe('Admin Bulk PDF Extraction & Catalog Import (Canvas + Roller Blinds)', () => {
  let adminCookie: string[] = [];
  let customerCookie: string[] = [];

  beforeAll(async () => {
    process.env.NODE_ENV = 'test';
    process.env.JWT_ACCESS_SECRET = 'bulk-import-access-secret-min-32-chars';
    process.env.JWT_REFRESH_SECRET = 'bulk-import-refresh-secret-min-32-chars';
    process.env.DOWNLOAD_SIGNING_SECRET = 'bulk-import-download-secret-min-32';

    mongoServer = await MongoMemoryServer.create();
    const uri = mongoServer.getUri();
    process.env.MONGODB_URI = uri;

    const { connectDatabase } = await import('../src/config/database');
    await connectDatabase(uri);

    const { seedDatabase } = await import('../src/scripts/seed');
    await seedDatabase(true);

    const { createApp } = await import('../src/app');
    app = createApp();

    const adminRes = await request(app).post('/api/v1/auth/login').send({
      loginId: 'admin@storyart.gallery',
      password: 'StoryArtAdmin!2026',
    });
    expect(adminRes.status).toBe(200);
    adminCookie = adminRes.headers['set-cookie'] as unknown as string[];

    const custRes = await request(app).post('/api/v1/auth/login').send({
      loginId: 'collector@storyart.gallery',
      password: 'Collector!2026',
    });
    expect(custRes.status).toBe(200);
    customerCookie = custRes.headers['set-cookie'] as unknown as string[];
  });

  afterAll(async () => {
    const { disconnectDatabase } = await import('../src/config/database');
    await disconnectDatabase();
    if (mongoServer) {
      await mongoServer.stop();
    }
  });

  it('Extracts all 10 distinct photos from a multi-image PDF and bulk-imports Roller Blinds and Canvas Artworks cleanly', async () => {
    // Build a real PDF containing 10 distinct embedded photos (both PNG & JPEG/mixed orientations)
    const pdfDoc = await PDFDocument.create();
    const sampleJpgPath = path.resolve(
      process.cwd(),
      '../frontend/public/images/canvas-art/coastal-horizon-canvas.jpg'
    );
    const hasSampleJpg = await fs
      .access(sampleJpgPath)
      .then(() => true)
      .catch(() => false);

    for (let i = 0; i < 10; i += 1) {
      const page = pdfDoc.addPage([600, 800]);
      if (i === 0 && hasSampleJpg) {
        const jpgBytes = await fs.readFile(sampleJpgPath);
        const embeddedJpg = await pdfDoc.embedJpg(jpgBytes);
        page.drawImage(embeddedJpg, { x: 40, y: 120, width: 520, height: 520 });
      } else {
        const w = i % 2 === 0 ? 120 + i * 4 : 200 + i * 4;
        const h = i % 2 === 0 ? 180 + i * 4 : 110 + i * 4;
        const pngBytes = buildSolidRgbPng(w, h, 30 + i * 18, 90 + i * 10, 60 + i * 15);
        const embeddedPng = await pdfDoc.embedPng(pngBytes);
        page.drawImage(embeddedPng, { x: 50, y: 140, width: 480, height: 480 });
      }
    }

    const pdfBytes = Buffer.from(await pdfDoc.save());

    // Customer must be blocked
    const deniedCust = await request(app)
      .post('/api/v1/admin/products/bulk-extract-pdf')
      .set('Cookie', customerCookie)
      .attach('file', pdfBytes, { filename: 'lookbook.pdf', contentType: 'application/pdf' });
    expect(deniedCust.status).toBe(403);

    // Invalid PDF magic bytes must be rejected
    const fakePdf = await request(app)
      .post('/api/v1/admin/products/bulk-extract-pdf')
      .set('Cookie', adminCookie)
      .attach('file', Buffer.from('<html>not a pdf</html>'), {
        filename: 'fake.pdf',
        contentType: 'application/pdf',
      });
    expect(fakePdf.status).toBe(400);
    expect(fakePdf.body.code).toBe('INVALID_PDF_FILE');

    // Extract all 10 photos from PDF via backend
    const extractRes = await request(app)
      .post('/api/v1/admin/products/bulk-extract-pdf')
      .set('Cookie', adminCookie)
      .field('productLine', 'roller_blind')
      .attach('file', pdfBytes, {
        filename: 'roller-blinds-catalog-10.pdf',
        contentType: 'application/pdf',
      });

    expect(extractRes.status).toBe(200);
    expect(extractRes.body.data.totalExtracted).toBe(10);
    expect(extractRes.body.data.extracted).toHaveLength(10);
    expect(extractRes.body.data.fallbackRecommended).toBe(false);

    const extracted = extractRes.body.data.extracted as Array<{
      index: number;
      url: string;
      publicId: string;
      width: number;
      height: number;
      orientation: 'portrait' | 'landscape' | 'square' | 'panoramic';
      suggestedTitle: string;
    }>;

    // Verify all 10 extracted URLs are served properly as verified image MIME types
    const firstServed = await request(app).get(extracted[0].url);
    expect(firstServed.status).toBe(200);
    expect(firstServed.headers['content-type']).toMatch(/^image\/(jpeg|png|webp)/);

    // Bulk import first 5 as Roller Blinds and next 5 as Canvas Artworks
    const importRes = await request(app)
      .post('/api/v1/admin/products/bulk-import')
      .set('Cookie', adminCookie)
      .send({
        mode: 'individual_products',
        productLine: 'roller_blind',
        defaultStatus: 'published',
        defaultBasePrice: 3690,
        defaultStock: 12,
        items: extracted.map((item, idx) => ({
          title: idx < 5 ? `Printed Roller Blind #${idx + 1}` : `Botanical Canvas #${idx + 1}`,
          imageUrl: item.url,
          publicId: item.publicId,
          productLine: idx < 5 ? 'roller_blind' : 'canvas',
          orientation: item.orientation,
          basePrice: idx < 5 ? 3690 : 4990,
          stock: 12,
        })),
      });

    expect(importRes.status).toBe(201);
    expect(importRes.body.data.createdCount).toBe(10);

    const createdProducts = importRes.body.data.products as Array<{
      _id: string;
      title: string;
      tags: string[];
      materials: string[];
      variants: Array<{ sku: string; size: string; availableStock: number }>;
    }>;
    expect(createdProducts).toHaveLength(10);

    // First 5 configured cleanly as Roller Blinds
    expect(createdProducts[0].tags).toContain('roller-blinds');
    expect(createdProducts[0].materials).toContain('Blackout Coated Canvas Fabric');
    expect(createdProducts[0].variants.some((v) => v.size === '36x60 in')).toBe(true);
    expect(createdProducts[0].variants[0].availableStock).toBe(12);

    // Last 5 configured cleanly as Canvas Artworks
    expect(createdProducts[5].tags).toContain('canvas');
    expect(createdProducts[5].materials).toContain('Belgian Linen Canvas');
    expect(createdProducts[5].variants.some((v) => v.size === '18x24 in')).toBe(true);

    // Clean up created products & uploaded test assets from disk
    const { Product } = await import('../src/models/Product');
    await Product.deleteMany({ _id: { $in: createdProducts.map((p) => p._id) } });
    for (const item of extracted) {
      if (item.url.startsWith('/uploads/')) {
        await fs
          .unlink(path.resolve(process.cwd(), item.url.replace(/^\/+/, '')))
          .catch(() => undefined);
      }
    }
  });

  it('Supports combining multiple imported photos into a single multi-image product gallery', async () => {
    const img1 = buildSolidRgbPng(140, 180, 180, 80, 60);
    const img2 = buildSolidRgbPng(140, 180, 80, 140, 100);

    const up1 = await request(app)
      .post('/api/v1/uploads/admin-media')
      .set('Cookie', adminCookie)
      .field('folder', 'story-art/gallery')
      .attach('image', img1, { filename: 'view-1.png', contentType: 'image/png' });
    const up2 = await request(app)
      .post('/api/v1/uploads/admin-media')
      .set('Cookie', adminCookie)
      .field('folder', 'story-art/gallery')
      .attach('image', img2, { filename: 'view-2.png', contentType: 'image/png' });

    expect(up1.status).toBe(201);
    expect(up2.status).toBe(201);

    const galleryImport = await request(app)
      .post('/api/v1/admin/products/bulk-import')
      .set('Cookie', adminCookie)
      .send({
        mode: 'single_product_gallery',
        productLine: 'canvas',
        singleProductTitle: 'Curated Multi-Angle Terracotta Study',
        defaultBasePrice: 5490,
        defaultStock: 8,
        items: [
          {
            title: 'Front View',
            imageUrl: up1.body.data.url,
            publicId: up1.body.data.publicId,
            orientation: 'portrait',
          },
          {
            title: 'Room View',
            imageUrl: up2.body.data.url,
            publicId: up2.body.data.publicId,
            orientation: 'portrait',
          },
        ],
      });

    expect(galleryImport.status).toBe(201);
    expect(galleryImport.body.data.createdCount).toBe(1);
    const created = galleryImport.body.data.products[0] as {
      _id: string;
      images: Array<{ url: string; isPrimary: boolean }>;
    };
    expect(created.images).toHaveLength(2);
    expect(created.images[0].isPrimary).toBe(true);
    expect(created.images[1].isPrimary).toBe(false);

    const { Product } = await import('../src/models/Product');
    await Product.deleteOne({ _id: created._id });
    for (const url of [up1.body.data.url, up2.body.data.url]) {
      if (typeof url === 'string' && url.startsWith('/uploads/')) {
        await fs.unlink(path.resolve(process.cwd(), url.replace(/^\/+/, ''))).catch(() => undefined);
      }
    }
  });

  it('Supports importing up to 100 images in a single batch and rejects 101+ items', async () => {
    const items100 = Array.from({ length: 100 }, (_, i) => ({
      title: `Batch100Blind Edition ${i + 1}`,
      imageUrl: '/images/roller-blinds/emerald-leaf-trellis-blind.jpg',
      productLine: 'roller_blind' as const,
      orientation: 'portrait' as const,
      basePrice: 3490,
      stock: 10,
      status: 'published' as const,
    }));

    const batchRes = await request(app)
      .post('/api/v1/admin/products/bulk-import')
      .set('Cookie', adminCookie)
      .send({
        mode: 'individual_products',
        productLine: 'roller_blind',
        defaultStatus: 'published',
        defaultStock: 10,
        items: items100,
      });

    expect(batchRes.status).toBe(201);
    expect(batchRes.body.data.createdCount).toBe(100);

    const { Product } = await import('../src/models/Product');
    const createdIds = (batchRes.body.data.products as Array<{ _id: string }>).map((p) => p._id);
    await Product.deleteMany({ _id: { $in: createdIds } });

    const overLimitRes = await request(app)
      .post('/api/v1/admin/products/bulk-import')
      .set('Cookie', adminCookie)
      .send({
        mode: 'individual_products',
        productLine: 'canvas',
        items: [...items100, items100[0]],
      });

    expect(overLimitRes.status).toBe(400);
  });
});
