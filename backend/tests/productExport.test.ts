import fs from 'fs/promises';
import path from 'path';
import { PDFDocument } from 'pdf-lib';
import { MongoMemoryServer } from 'mongodb-memory-server';
import sharp from 'sharp';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import zlib from 'zlib';

let mongoServer: MongoMemoryServer;
let app: ReturnType<typeof import('../src/app').createApp>;

const binaryParser = (
  res: NodeJS.ReadableStream,
  callback: (err: Error | null, body: Buffer) => void
) => {
  const chunks: Buffer[] = [];
  res.on('data', (chunk: Buffer) => chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk)));
  res.on('end', () => callback(null, Buffer.concat(chunks)));
  res.on('error', (err: Error) => callback(err, Buffer.alloc(0)));
};

function readZipEntry(zipBuffer: Buffer, targetName: string): Buffer {
  // Locate End of Central Directory (PK\x05\x06)
  let eocdOffset = -1;
  for (let i = zipBuffer.length - 22; i >= Math.max(0, zipBuffer.length - 65558); i -= 1) {
    if (
      zipBuffer[i] === 0x50 &&
      zipBuffer[i + 1] === 0x4b &&
      zipBuffer[i + 2] === 0x05 &&
      zipBuffer[i + 3] === 0x06
    ) {
      eocdOffset = i;
      break;
    }
  }
  if (eocdOffset < 0) throw new Error('Invalid ZIP buffer: EOCD not found');

  const cdOffset = zipBuffer.readUInt32LE(eocdOffset + 16);
  const totalEntries = zipBuffer.readUInt16LE(eocdOffset + 10);
  let pos = cdOffset;

  for (let idx = 0; idx < totalEntries; idx += 1) {
    if (zipBuffer.readUInt32LE(pos) !== 0x02014b50) break;
    const method = zipBuffer.readUInt16LE(pos + 10);
    const compressedSize = zipBuffer.readUInt32LE(pos + 20);
    const nameLen = zipBuffer.readUInt16LE(pos + 28);
    const extraLen = zipBuffer.readUInt16LE(pos + 30);
    const commentLen = zipBuffer.readUInt16LE(pos + 32);
    const localHeaderOffset = zipBuffer.readUInt32LE(pos + 42);
    const name = zipBuffer.toString('utf8', pos + 46, pos + 46 + nameLen);

    if (name === targetName) {
      const localNameLen = zipBuffer.readUInt16LE(localHeaderOffset + 26);
      const localExtraLen = zipBuffer.readUInt16LE(localHeaderOffset + 28);
      const dataStart = localHeaderOffset + 30 + localNameLen + localExtraLen;
      const slice = zipBuffer.subarray(dataStart, dataStart + compressedSize);
      return method === 0 ? Buffer.from(slice) : zlib.inflateRawSync(slice);
    }

    pos += 46 + nameLen + extraLen + commentLen;
  }

  throw new Error(`Entry ${targetName} not found inside DOCX archive`);
}

describe('Admin Product Catalog Export (4-per-page PDF & Word .docx)', () => {
  beforeAll(async () => {
    mongoServer = await MongoMemoryServer.create();
    process.env.NODE_ENV = 'test';
    process.env.MONGODB_URI = mongoServer.getUri();
    process.env.JWT_ACCESS_SECRET = 'test-access-secret-min-32-chars-ok';
    process.env.JWT_REFRESH_SECRET = 'test-refresh-secret-min-32-chars-ok';

    const { connectDatabase } = await import('../src/config/database');
    await connectDatabase(process.env.MONGODB_URI);

    const { seedDatabase } = await import('../src/scripts/seed');
    await seedDatabase(true);

    const { createApp } = await import('../src/app');
    app = createApp();
  }, 60_000);

  afterAll(async () => {
    const { disconnectDatabase } = await import('../src/config/database');
    await disconnectDatabase();
    if (mongoServer) {
      await mongoServer.stop();
    }
  }, 30_000);

  it('enforces admin RBAC and exports strictly 4-per-page PDF and Word (.docx) honoring each image aspect ratio', async () => {
    const collectorLogin = await request(app).post('/api/v1/auth/login').send({
      loginId: 'collector@storyart.gallery',
      password: 'Collector!2026',
    });
    expect(collectorLogin.status).toBe(200);
    const collectorToken = collectorLogin.body.data.accessToken as string;

    const adminLogin = await request(app).post('/api/v1/auth/login').send({
      loginId: 'admin@storyart.gallery',
      password: 'StoryArtAdmin!2026',
    });
    expect(adminLogin.status).toBe(200);
    const adminToken = adminLogin.body.data.accessToken as string;

    // 1. Unauthenticated / customer RBAC enforcement
    const unauthRes = await request(app).get('/api/v1/admin/products/export?format=pdf');
    expect(unauthRes.status).toBe(401);

    const customerRes = await request(app)
      .get('/api/v1/admin/products/export?format=docx')
      .set('Authorization', `Bearer ${collectorToken}`);
    expect(customerRes.status).toBe(403);

    // 2. Upload 6 distinct mixed-orientation images (portrait, landscape, square, panoramic, webp)
    const specs: Array<{
      label: string;
      width: number;
      height: number;
      format: 'png' | 'jpeg' | 'webp';
      r: number;
      g: number;
      b: number;
      line: 'canvas' | 'roller_blind';
    }> = [
      { label: 'ExportTestBatch Portrait Blind', width: 300, height: 600, format: 'png', r: 40, g: 90, b: 75, line: 'roller_blind' },
      { label: 'ExportTestBatch Landscape Canvas', width: 600, height: 300, format: 'jpeg', r: 170, g: 110, b: 70, line: 'canvas' },
      { label: 'ExportTestBatch Square Canvas', width: 420, height: 420, format: 'png', r: 60, g: 115, b: 130, line: 'canvas' },
      { label: 'ExportTestBatch Panoramic Canvas', width: 840, height: 280, format: 'jpeg', r: 140, g: 85, b: 60, line: 'canvas' },
      { label: 'ExportTestBatch WebP Blind', width: 360, height: 480, format: 'webp', r: 50, g: 100, b: 95, line: 'roller_blind' },
      { label: 'ExportTestBatch PageTwo Item', width: 450, height: 550, format: 'png', r: 95, g: 80, b: 110, line: 'roller_blind' },
    ];

    const uploadedItems = [];
    const uploadedPaths: string[] = [];

    for (const spec of specs) {
      const img = sharp({
        create: {
          width: spec.width,
          height: spec.height,
          channels: 3,
          background: { r: spec.r, g: spec.g, b: spec.b },
        },
      });
      const buf =
        spec.format === 'png'
          ? await img.png().toBuffer()
          : spec.format === 'webp'
            ? await img.webp().toBuffer()
            : await img.jpeg().toBuffer();

      const ext = spec.format === 'jpeg' ? 'jpg' : spec.format;
      const upRes = await request(app)
        .post('/api/v1/uploads/admin-media')
        .set('Authorization', `Bearer ${adminToken}`)
        .field('folder', spec.line === 'roller_blind' ? 'story-art/products' : 'story-art/gallery')
        .attach('image', buf, `test-${ext}.${ext}`);

      expect(upRes.status).toBe(201);
      uploadedPaths.push(upRes.body.data.url as string);
      uploadedItems.push({
        title: spec.label,
        imageUrl: upRes.body.data.url as string,
        publicId: upRes.body.data.publicId as string,
        productLine: spec.line,
        basePrice: spec.line === 'roller_blind' ? 3590 : 5290,
        stock: 12,
        status: 'published',
      });
    }

    const importRes = await request(app)
      .post('/api/v1/admin/products/bulk-import')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        mode: 'individual_products',
        productLine: 'canvas',
        defaultStatus: 'published',
        defaultStock: 12,
        items: uploadedItems,
      });
    expect(importRes.status).toBe(201);
    expect(importRes.body.data.createdCount).toBe(6);

    // 3. Export PDF for the 6 matching products -> 2 pages (4 on page 1, 2 on page 2)
    const pdfRes = await request(app)
      .get('/api/v1/admin/products/export?format=pdf&search=ExportTestBatch')
      .set('Authorization', `Bearer ${adminToken}`)
      .buffer(true)
      .parse(binaryParser);

    expect(pdfRes.status).toBe(200);
    expect(pdfRes.headers['content-type']).toMatch(/application\/pdf/i);
    expect(pdfRes.headers['content-disposition']).toMatch(/\.pdf/i);

    const pdfBuf = pdfRes.body as Buffer;
    expect(pdfBuf.subarray(0, 5).toString('ascii')).toBe('%PDF-');
    const parsedPdf = await PDFDocument.load(pdfBuf);
    expect(parsedPdf.getPageCount()).toBe(2);

    // 4. Export Word (.docx) for the 6 matching products -> 2 page tables, proportional extents
    const docxRes = await request(app)
      .get('/api/v1/admin/products/export?format=docx&search=ExportTestBatch')
      .set('Authorization', `Bearer ${adminToken}`)
      .buffer(true)
      .parse(binaryParser);

    expect(docxRes.status).toBe(200);
    expect(docxRes.headers['content-type']).toMatch(
      /application\/vnd\.openxmlformats-officedocument\.wordprocessingml\.document/i
    );
    expect(docxRes.headers['content-disposition']).toMatch(/\.docx/i);

    const docxBuf = docxRes.body as Buffer;
    expect(docxBuf[0]).toBe(0x50);
    expect(docxBuf[1]).toBe(0x4b);

    const documentXml = readZipEntry(docxBuf, 'word/document.xml').toString('utf8');
    const tableMatches = documentXml.match(/<w:tbl>/g) || [];
    expect(tableMatches.length).toBe(2); // 4 items in Table 1 (Page 1), 2 items in Table 2 (Page 2)
    expect(documentXml).toContain('w:pageBreakBefore');

    // Note products are sorted newest-first (createdAt desc), so order in export is specs[5..0].
    const extents = [...documentXml.matchAll(/<wp:extent\s+cx="(\d+)"\s+cy="(\d+)"/g)].map(
      (m) => ({
        cx: Number(m[1]),
        cy: Number(m[2]),
      })
    );
    expect(extents.length).toBe(6);

    // Index 0 = specs[5] (450x550 Portrait) -> cx < cy
    expect(extents[0].cx).toBeLessThan(extents[0].cy);
    // Index 1 = specs[4] (360x480 WebP Portrait converted cleanly) -> cx < cy
    expect(extents[1].cx).toBeLessThan(extents[1].cy);
    // Index 2 = specs[3] (840x280 Panoramic 3:1) -> cx > cy
    expect(extents[2].cx).toBeGreaterThan(extents[2].cy * 2);
    // Index 3 = specs[2] (420x420 Square) -> cx approx == cy
    expect(Math.abs(extents[3].cx - extents[3].cy)).toBeLessThan(10_000);
    // Index 4 = specs[1] (600x300 Landscape 2:1) -> cx > cy
    expect(extents[4].cx).toBeGreaterThan(extents[4].cy * 1.8);
    // Index 5 = specs[0] (300x600 Portrait 1:2) -> cy > cx * 1.8
    expect(extents[5].cy).toBeGreaterThan(extents[5].cx * 1.8);

    // 5. Validation & empty-match guardrails
    const badFormat = await request(app)
      .get('/api/v1/admin/products/export?format=xlsx')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(badFormat.status).toBe(400);

    const noMatch = await request(app)
      .get('/api/v1/admin/products/export?format=pdf&search=DefinitelyMissingProductXYZ999')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(noMatch.status).toBe(404);

    // Cleanup local test upload files created during test
    for (const rel of uploadedPaths) {
      if (rel.startsWith('/uploads/')) {
        const localFile = path.resolve(process.cwd(), rel.replace(/^\/+/, ''));
        await fs.unlink(localFile).catch(() => undefined);
      }
    }
  }, 45_000);
});
