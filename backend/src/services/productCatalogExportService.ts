import fs from 'fs';
import path from 'path';
import {
  AlignmentType,
  BorderStyle,
  Document,
  HeightRule,
  ImageRun,
  Packer,
  Paragraph,
  Table,
  TableCell,
  TableLayoutType,
  TableRow,
  TextRun,
  VerticalAlign,
  WidthType,
} from 'docx';
import PDFDocument from 'pdfkit';
import sharp from 'sharp';
import { MediaAsset } from '../models/MediaAsset';
import {
  detectImageMimeType,
  fitImageInBox,
  readRasterImageDimensions,
} from '../utils/imageMime';
import { isSafeOrderImageUrl } from './pricingService';

export interface ExportCatalogProduct {
  _id: string;
  title: string;
  sku: string;
  basePrice: number;
  discountPrice?: number | null;
  status: string;
  orientation?: 'portrait' | 'landscape' | 'square' | 'panoramic' | string;
  tags?: string[];
  availableSizes?: string[];
  materials?: string[];
  category?: { name?: string; slug?: string } | string | null;
  images?: Array<{ url: string; alt?: string; isPrimary?: boolean }>;
  variants?: Array<{ availableStock?: number; size?: string; isActive?: boolean }>;
}

export interface ProductCatalogExportResult {
  buffer: Buffer;
  mimeType: string;
  extension: 'pdf' | 'docx';
  filename: string;
}

interface NormalizedExportImage {
  buffer: Buffer;
  docType: 'jpg' | 'png';
  width: number;
  height: number;
}

interface PreparedCatalogCard {
  title: string;
  sku: string;
  categoryLabel: string;
  orientationLabel: string;
  statusLabel: string;
  sizesLabel: string;
  priceText: string;
  compareAtText?: string;
  stockText: string;
  inStock: boolean;
  dimensionsLabel: string;
  image: NormalizedExportImage | null;
}

const KNOWN_UPLOAD_URL_RE =
  /^https?:\/\/[^/]+(\/uploads\/[^?#]+)/i;

const formatInrAscii = (amount: number): string =>
  `Rs. ${Number(amount || 0).toLocaleString('en-IN')}`;

const formatExportDateIst = (date: Date): string =>
  new Intl.DateTimeFormat('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    timeZone: 'Asia/Kolkata',
  }).format(date);

const truncateText = (text: string, maxChars: number): string => {
  const cleaned = (text || '').replace(/\s+/g, ' ').trim();
  if (cleaned.length <= maxChars) return cleaned;
  return `${cleaned.slice(0, Math.max(1, maxChars - 1)).trimEnd()}…`;
};

const chunkArray = <T>(items: T[], size: number): T[][] => {
  const pages: T[][] = [];
  for (let i = 0; i < items.length; i += size) {
    pages.push(items.slice(i, i + size));
  }
  return pages;
};

const resolveLocalFileCandidate = (rawUrl: string): string | null => {
  const cleanPath = rawUrl.split('?')[0].replace(/\\/g, '/').replace(/^\/+/, '');
  if (!cleanPath || cleanPath.includes('..')) return null;

  const candidates = [
    path.resolve(process.cwd(), '../frontend/public', cleanPath),
    path.resolve(process.cwd(), 'frontend/public', cleanPath),
    path.resolve(process.cwd(), cleanPath),
    path.resolve(process.cwd(), 'uploads', cleanPath.replace(/^uploads\//, '')),
  ];

  for (const candidate of candidates) {
    try {
      if (fs.existsSync(candidate) && fs.statSync(candidate).isFile()) {
        return candidate;
      }
    } catch {
      // continue checking remaining roots
    }
  }
  return null;
};

const loadRawImageBuffer = async (rawUrl?: string): Promise<Buffer | null> => {
  if (!rawUrl || typeof rawUrl !== 'string') return null;
  const trimmed = rawUrl.trim();
  if (!trimmed) return null;

  // 1. Inline data URI
  const dataMatch = trimmed.match(/^data:image\/(?:png|jpeg|jpg|webp);base64,([A-Za-z0-9+/=]+)$/i);
  if (dataMatch?.[1]) {
    try {
      return Buffer.from(dataMatch[1], 'base64');
    } catch {
      return null;
    }
  }

  // 2. Local file on disk (frontend/public/images or backend/uploads)
  const localPath = resolveLocalFileCandidate(trimmed);
  if (localPath) {
    try {
      return await fs.promises.readFile(localPath);
    } catch {
      // fall through
    }
  }

  // 3. MongoDB Atlas persisted MediaAsset (/uploads/...)
  const uploadPathMatch =
    trimmed.startsWith('/uploads/') || trimmed.startsWith('uploads/')
      ? `/${trimmed.replace(/^\/+/, '')}`
      : trimmed.match(KNOWN_UPLOAD_URL_RE)?.[1];

  if (uploadPathMatch) {
    const cleanRelative = uploadPathMatch.split('?')[0].replace(/\\/g, '/');
    const localUpload = resolveLocalFileCandidate(cleanRelative);
    if (localUpload) {
      try {
        return await fs.promises.readFile(localUpload);
      } catch {
        // try Atlas
      }
    }
    try {
      const asset = await MediaAsset.findOne({ relativePath: cleanRelative })
        .select('+data')
        .lean();
      if (asset?.data) {
        const rawData = asset.data as unknown;
        return Buffer.isBuffer(rawData)
          ? rawData
          : Buffer.from(
              (rawData as { buffer?: Uint8Array })?.buffer ?? (rawData as Uint8Array)
            );
      }
    } catch {
      // continue to remote fetch if applicable
    }
  }

  // 4. Remote HTTPS asset (Cloudinary / GCS / allowlisted URLs)
  if (/^https?:\/\//i.test(trimmed) && isSafeOrderImageUrl(trimmed)) {
    const fetchUrl =
      trimmed.includes('res.cloudinary.com') && /\.webp(\?|$)/i.test(trimmed)
        ? trimmed.replace('/upload/', '/upload/f_jpg/')
        : trimmed;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 5000);
    try {
      const res = await fetch(fetchUrl, { signal: controller.signal });
      if (res.ok) {
        return Buffer.from(await res.arrayBuffer());
      }
    } catch {
      return null;
    } finally {
      clearTimeout(timer);
    }
  }

  return null;
};

const normalizeExportImage = async (rawBuffer: Buffer): Promise<NormalizedExportImage | null> => {
  if (!rawBuffer || rawBuffer.length === 0) return null;

  try {
    const pipeline = sharp(rawBuffer).rotate();
    const metadata = await pipeline.metadata();
    const resized = pipeline.resize({
      width: 1100,
      height: 1100,
      fit: 'inside',
      withoutEnlargement: true,
    });

    const isTransparentPng = metadata.format === 'png' && metadata.hasAlpha;
    if (isTransparentPng || metadata.format === 'png') {
      const out = await resized.png({ compressionLevel: 8 }).toBuffer({ resolveWithObject: true });
      return {
        buffer: out.data,
        docType: 'png',
        width: out.info.width,
        height: out.info.height,
      };
    }

    const out = await resized.jpeg({ quality: 86 }).toBuffer({ resolveWithObject: true });
    return {
      buffer: out.data,
      docType: 'jpg',
      width: out.info.width,
      height: out.info.height,
    };
  } catch {
    const mime = detectImageMimeType(rawBuffer);
    if (mime !== 'image/jpeg' && mime !== 'image/png') {
      return null;
    }
    const dims = readRasterImageDimensions(rawBuffer);
    return {
      buffer: rawBuffer,
      docType: mime === 'image/png' ? 'png' : 'jpg',
      width: dims?.width || 800,
      height: dims?.height || 800,
    };
  }
};

const resolveFallbackImageForProduct = (product: ExportCatalogProduct): string => {
  const isRollerBlind =
    product.tags?.some((t) => /roller-blind|blinds/i.test(t)) ||
    (typeof product.category === 'object' &&
      product.category !== null &&
      /roller-blind/i.test(product.category.slug || ''));

  return isRollerBlind
    ? '/images/roller-blinds/emerald-leaf-trellis-blind.jpg'
    : '/images/canvas-art/coastal-horizon-canvas.jpg';
};

const prepareCatalogCard = async (product: ExportCatalogProduct): Promise<PreparedCatalogCard> => {
  const primaryImage =
    product.images?.find((img) => img.isPrimary)?.url ||
    product.images?.[0]?.url ||
    resolveFallbackImageForProduct(product);

  let rawBuffer = await loadRawImageBuffer(primaryImage);
  if (!rawBuffer) {
    rawBuffer = await loadRawImageBuffer(resolveFallbackImageForProduct(product));
  }

  const image = rawBuffer ? await normalizeExportImage(rawBuffer) : null;

  const categoryName =
    typeof product.category === 'object' && product.category !== null && product.category.name
      ? product.category.name
      : product.tags?.includes('roller-blinds')
        ? 'Roller Blinds'
        : 'Canvas Art';

  const activeVariants = (product.variants || []).filter((v) => v.isActive !== false);
  const totalStock = activeVariants.reduce(
    (sum, v) => sum + Math.max(0, Number(v.availableStock || 0)),
    0
  );

  const effectivePrice =
    typeof product.discountPrice === 'number' &&
    product.discountPrice > 0 &&
    product.discountPrice < product.basePrice
      ? product.discountPrice
      : product.basePrice;

  const compareAtText =
    typeof product.discountPrice === 'number' &&
    product.discountPrice > 0 &&
    product.discountPrice < product.basePrice
      ? formatInrAscii(product.basePrice)
      : undefined;

  const sizesList =
    Array.isArray(product.availableSizes) && product.availableSizes.length > 0
      ? product.availableSizes.slice(0, 3).join(', ')
      : activeVariants
          .map((v) => v.size)
          .filter(Boolean)
          .slice(0, 3)
          .join(', ') || 'Standard Gallery Size';

  const orientationRaw = String(product.orientation || 'portrait');
  const orientationLabel =
    orientationRaw.charAt(0).toUpperCase() + orientationRaw.slice(1).toLowerCase();

  const statusRaw = String(product.status || 'published');
  const statusLabel = statusRaw.charAt(0).toUpperCase() + statusRaw.slice(1).toLowerCase();

  return {
    title: truncateText(product.title || 'Untitled Artwork', 56),
    sku: truncateText(product.sku || 'N/A', 24),
    categoryLabel: truncateText(categoryName, 24),
    orientationLabel,
    statusLabel,
    sizesLabel: truncateText(sizesList, 36),
    priceText: formatInrAscii(effectivePrice),
    compareAtText,
    stockText: totalStock > 0 ? `${totalStock} in stock` : 'Out of stock',
    inStock: totalStock > 0,
    dimensionsLabel: image ? `${image.width}x${image.height}px` : orientationLabel,
    image,
  };
};

const renderFourPerPagePdf = async (
  cards: PreparedCatalogCard[],
  filterSummary: string
): Promise<Buffer> => {
  const pages = chunkArray(cards, 4);
  const generatedLabel = formatExportDateIst(new Date());

  return new Promise<Buffer>((resolve, reject) => {
    const doc = new PDFDocument({
      size: 'A4',
      margin: 28,
      info: {
        Title: 'STORY ART Product Catalog',
        Author: 'STORY ART Admin',
      },
    });
    const chunks: Buffer[] = [];
    doc.on('data', (chunk: Buffer) => chunks.push(chunk));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);

    const pageLeft = 28;
    const contentWidth = 539.28; // 595.28 - 56
    const gridTop = 76;
    const colGap = 14;
    const rowGap = 14;
    const cardW = (contentWidth - colGap) / 2; // 262.64 pt
    const cardH = 356; // 2*356 + 14 + 76 = 802 <= 813.89

    pages.forEach((pageCards, pageIdx) => {
      if (pageIdx > 0) {
        doc.addPage();
      }

      // Page Header
      doc
        .font('Helvetica-Bold')
        .fontSize(12.5)
        .fillColor('#183D34')
        .text('STORY ART — Product Catalog Lookbook', pageLeft, 26, { width: 340 });

      doc
        .font('Helvetica')
        .fontSize(8.5)
        .fillColor('#5F6E67')
        .text(`${filterSummary}  ·  ${cards.length} products`, pageLeft, 44, { width: 340 });

      doc
        .font('Helvetica')
        .fontSize(8.5)
        .fillColor('#5F6E67')
        .text(
          `Page ${pageIdx + 1} of ${pages.length}  ·  ${generatedLabel}`,
          pageLeft + 340,
          34,
          { width: contentWidth - 340, align: 'right' }
        );

      doc
        .moveTo(pageLeft, 64)
        .lineTo(pageLeft + contentWidth, 64)
        .strokeColor('#DBD2C1')
        .lineWidth(0.75)
        .stroke();

      pageCards.forEach((card, slotIdx) => {
        const col = slotIdx % 2;
        const row = Math.floor(slotIdx / 2);
        const cardX = pageLeft + col * (cardW + colGap);
        const cardY = gridTop + row * (cardH + rowGap);

        // Card Outer Frame
        doc
          .roundedRect(cardX, cardY, cardW, cardH, 3)
          .fillAndStroke('#FFFFFF', '#DBD2C1');

        // Image Display Frame
        const framePad = 10;
        const frameX = cardX + framePad;
        const frameY = cardY + framePad;
        const frameW = cardW - framePad * 2; // 242.64 pt
        const frameH = 232;

        doc
          .roundedRect(frameX, frameY, frameW, frameH, 2)
          .fillAndStroke('#FBF9F4', '#EAE3D4');

        if (card.image) {
          const innerPad = 6;
          const fitted = fitImageInBox(
            card.image.width,
            card.image.height,
            frameW - innerPad * 2,
            frameH - innerPad * 2
          );
          try {
            doc.image(
              card.image.buffer,
              frameX + innerPad + fitted.offsetX,
              frameY + innerPad + fitted.offsetY,
              {
                width: fitted.width,
                height: fitted.height,
              }
            );
          } catch {
            doc
              .font('Helvetica')
              .fontSize(8)
              .fillColor('#8B8376')
              .text('Image Preview Unavailable', frameX, frameY + frameH / 2 - 5, {
                width: frameW,
                align: 'center',
              });
          }
        }

        // Details Region
        const textX = frameX;
        const textW = frameW;
        let textY = frameY + frameH + 10;

        doc
          .font('Helvetica-Bold')
          .fontSize(7.5)
          .fillColor('#28594B')
          .text(
            `${card.categoryLabel.toUpperCase()}  ·  ${card.orientationLabel.toUpperCase()}  ·  ${card.statusLabel.toUpperCase()}`,
            textX,
            textY,
            { width: textW, lineBreak: false, ellipsis: true }
          );

        textY += 13;
        doc
          .font('Helvetica-Bold')
          .fontSize(10.5)
          .fillColor('#183D34')
          .text(card.title, textX, textY, {
            width: textW,
            height: 28,
            ellipsis: true,
          });

        textY += 30;
        doc
          .font('Helvetica')
          .fontSize(8)
          .fillColor('#5F6E67')
          .text(`SKU: ${card.sku}  ·  ${card.dimensionsLabel}`, textX, textY, {
            width: textW,
            lineBreak: false,
            ellipsis: true,
          });

        textY += 12;
        doc
          .font('Helvetica')
          .fontSize(8)
          .fillColor('#5F6E67')
          .text(`Sizes: ${card.sizesLabel}`, textX, textY, {
            width: textW,
            lineBreak: false,
            ellipsis: true,
          });

        // Bottom Price + Stock Row
        const priceY = cardY + cardH - 25;
        doc
          .moveTo(textX, priceY - 6)
          .lineTo(textX + textW, priceY - 6)
          .strokeColor('#EAE3D4')
          .lineWidth(0.5)
          .stroke();

        doc
          .font('Helvetica-Bold')
          .fontSize(10.5)
          .fillColor('#183D34')
          .text(card.priceText, textX, priceY, { width: 120, lineBreak: false });

        if (card.compareAtText) {
          doc
            .font('Helvetica')
            .fontSize(8)
            .fillColor('#8B8376')
            .text(`MRP ${card.compareAtText}`, textX + 76, priceY + 2, {
              width: 85,
              lineBreak: false,
            });
        }

        doc
          .font('Helvetica-Bold')
          .fontSize(8)
          .fillColor(card.inStock ? '#28594B' : '#9E4747')
          .text(card.stockText, textX + textW - 95, priceY + 2, {
            width: 95,
            align: 'right',
            lineBreak: false,
          });
      });
    });

    doc.end();
  });
};

const CELL_BORDER = {
  style: BorderStyle.SINGLE,
  size: 6,
  color: 'DBD2C1',
};

const NO_BORDER = {
  style: BorderStyle.NONE,
  size: 0,
  color: 'FFFFFF',
};

const buildWordProductCell = (card: PreparedCatalogCard | undefined): TableCell => {
  if (!card) {
    return new TableCell({
      width: { size: 5240, type: WidthType.DXA },
      borders: { top: NO_BORDER, bottom: NO_BORDER, left: NO_BORDER, right: NO_BORDER },
      children: [new Paragraph({ children: [] })],
    });
  }

  // Max image frame inside a 5240-twip cell (~349px wide): 316px wide x 244px tall
  const maxBoxW = 316;
  const maxBoxH = 244;
  const imageChildren: ImageRun[] = [];
  if (card.image) {
    const fitted = fitImageInBox(card.image.width, card.image.height, maxBoxW, maxBoxH);
    imageChildren.push(
      new ImageRun({
        type: card.image.docType,
        data: card.image.buffer,
        transformation: {
          width: Math.max(36, Math.round(fitted.width)),
          height: Math.max(36, Math.round(fitted.height)),
        },
        altText: {
          title: card.title,
          description: `${card.categoryLabel} — ${card.title}`,
          name: card.sku,
        },
      })
    );
  }

  return new TableCell({
    width: { size: 5240, type: WidthType.DXA },
    verticalAlign: VerticalAlign.BOTTOM,
    margins: { top: 140, bottom: 140, left: 160, right: 160 },
    borders: {
      top: CELL_BORDER,
      bottom: CELL_BORDER,
      left: CELL_BORDER,
      right: CELL_BORDER,
    },
    children: [
      new Paragraph({
        alignment: AlignmentType.CENTER,
        spacing: { before: 40, after: 110 },
        children:
          imageChildren.length > 0
            ? imageChildren
            : [
                new TextRun({
                  text: '[Image Unavailable]',
                  size: 16,
                  color: '8B8376',
                }),
              ],
      }),
      new Paragraph({
        spacing: { before: 0, after: 40 },
        children: [
          new TextRun({
            text: `${card.categoryLabel.toUpperCase()}  ·  ${card.orientationLabel.toUpperCase()}  ·  ${card.statusLabel.toUpperCase()}`,
            bold: true,
            size: 14,
            color: '28594B',
          }),
        ],
      }),
      new Paragraph({
        spacing: { before: 0, after: 40 },
        children: [
          new TextRun({
            text: card.title,
            bold: true,
            size: 20,
            color: '183D34',
          }),
        ],
      }),
      new Paragraph({
        spacing: { before: 0, after: 30 },
        children: [
          new TextRun({
            text: `SKU: ${card.sku}  ·  ${card.dimensionsLabel}  ·  ${card.sizesLabel}`,
            size: 15,
            color: '5F6E67',
          }),
        ],
      }),
      new Paragraph({
        spacing: { before: 30, after: 0 },
        children: [
          new TextRun({
            text: card.priceText,
            bold: true,
            size: 20,
            color: '183D34',
          }),
          ...(card.compareAtText
            ? [
                new TextRun({
                  text: `  (MRP ${card.compareAtText})`,
                  size: 15,
                  color: '8B8376',
                }),
              ]
            : []),
          new TextRun({
            text: `   ·   ${card.stockText}`,
            bold: true,
            size: 16,
            color: card.inStock ? '28594B' : '9E4747',
          }),
        ],
      }),
    ],
  });
};

const renderFourPerPageDocx = async (
  cards: PreparedCatalogCard[],
  filterSummary: string
): Promise<Buffer> => {
  const pages = chunkArray(cards, 4);
  const generatedLabel = formatExportDateIst(new Date());

  const children: Array<Paragraph | Table> = [];

  pages.forEach((pageCards, pageIdx) => {
    children.push(
      new Paragraph({
        pageBreakBefore: pageIdx > 0,
        spacing: { before: 0, after: 140 },
        border: {
          bottom: { style: BorderStyle.SINGLE, size: 6, color: 'DBD2C1' },
        },
        children: [
          new TextRun({
            text: 'STORY ART — Product Catalog Lookbook   ',
            bold: true,
            size: 22,
            color: '183D34',
          }),
          new TextRun({
            text: `(${filterSummary} · ${cards.length} products · Page ${pageIdx + 1} of ${pages.length} · ${generatedLabel})`,
            size: 16,
            color: '5F6E67',
          }),
        ],
      })
    );

    const rows: TableRow[] = [];
    for (let r = 0; r < pageCards.length; r += 2) {
      rows.push(
        new TableRow({
          cantSplit: true,
          height: { value: 6850, rule: HeightRule.ATLEAST },
          children: [
            buildWordProductCell(pageCards[r]),
            buildWordProductCell(pageCards[r + 1]),
          ],
        })
      );
    }

    children.push(
      new Table({
        width: { size: 10480, type: WidthType.DXA },
        columnWidths: [5240, 5240],
        layout: TableLayoutType.FIXED,
        rows,
      })
    );
  });

  const doc = new Document({
    creator: 'STORY ART Admin',
    title: 'STORY ART Product Catalog',
    sections: [
      {
        properties: {
          page: {
            size: {
              width: 11906,
              height: 16838,
            },
            margin: {
              top: 520,
              bottom: 520,
              left: 600,
              right: 600,
            },
          },
        },
        children,
      },
    ],
  });

  return Buffer.from(await Packer.toBuffer(doc));
};

export const generateProductsCatalogExport = async (
  products: ExportCatalogProduct[],
  options: { format: 'pdf' | 'docx'; filterSummary: string }
): Promise<ProductCatalogExportResult> => {
  const prepared: PreparedCatalogCard[] = [];
  const batchSize = 6;

  for (let i = 0; i < products.length; i += batchSize) {
    const batch = products.slice(i, i + batchSize);
    const resolvedBatch = await Promise.all(batch.map((item) => prepareCatalogCard(item)));
    prepared.push(...resolvedBatch);
  }

  const stamp = new Date().toISOString().slice(0, 10);
  if (options.format === 'docx') {
    const buffer = await renderFourPerPageDocx(prepared, options.filterSummary);
    return {
      buffer,
      mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      extension: 'docx',
      filename: `storyart-products-catalog-${stamp}.docx`,
    };
  }

  const buffer = await renderFourPerPagePdf(prepared, options.filterSummary);
  return {
    buffer,
    mimeType: 'application/pdf',
    extension: 'pdf',
    filename: `storyart-products-catalog-${stamp}.pdf`,
  };
};
