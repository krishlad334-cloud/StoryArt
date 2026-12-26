import { Router } from 'express';
import crypto from 'crypto';
import path from 'path';
import multer from 'multer';
import type { FilterQuery } from 'mongoose';
import { z } from 'zod';
import { AuthenticatedRequest, requireAdmin, requirePermission } from '../../middlewares/auth';
import { validateRequest } from '../../middlewares/validateRequest';
import { Auction } from '../../models/Auction';
import { Category } from '../../models/Category';
import { DigitalAsset } from '../../models/DigitalAsset';
import { DownloadGrant } from '../../models/DownloadGrant';
import { InventoryLog } from '../../models/InventoryLog';
import { Order } from '../../models/Order';
import { Product } from '../../models/Product';
import type { IProduct } from '../../models/Product';
import { recordAuditLog } from '../../services/auditService';
import { deleteUploadedImage, uploadPublicImage } from '../../services/cloudinaryService';
import { savePrivateDigitalFile } from '../../services/digitalStorageService';
import { adjustVariantStock } from '../../services/inventoryService';
import { extractImagesFromPdfBuffer } from '../../services/pdfImageExtractService';
import {
  ExportCatalogProduct,
  generateProductsCatalogExport,
} from '../../services/productCatalogExportService';
import { isSafeOrderImageUrl } from '../../services/pricingService';
import { AppError } from '../../utils/AppError';
import { sendSuccess } from '../../utils/apiResponse';
import { asyncHandler } from '../../utils/asyncHandler';
import {
  canvasProductFilter,
  getCanvasCategoryIds,
  isRollerBlindItem,
} from '../../utils/canvasCatalog';
import {
  ALLOWED_DIGITAL_EXTENSIONS,
  detectDigitalAssetMimeType,
} from '../../utils/imageMime';
import { sanitizeSearchTerm, slugify } from '../../utils/sanitize';
import { adjustInventorySchema, updateDigitalAssetSchema } from '../../validators/commerce.validators';

const router = Router();
router.use(requireAdmin);

const ALLOWED_DIGITAL_UPLOAD_MIMES = new Set([
  'application/pdf',
  'image/png',
  'image/jpeg',
  'image/jpg',
  'image/webp',
  'application/zip',
  'application/x-zip-compressed',
]);

const uploadDigitalFile = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 50 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    const ext = path.extname(file.originalname || '').toLowerCase();
    if (
      !ALLOWED_DIGITAL_EXTENSIONS.has(ext) ||
      !ALLOWED_DIGITAL_UPLOAD_MIMES.has((file.mimetype || '').toLowerCase())
    ) {
      cb(
        new AppError(
          'Only PDF, PNG, JPG, WEBP, and ZIP master print files are allowed for digital assets',
          400,
          'INVALID_DIGITAL_FILE'
        )
      );
      return;
    }
    cb(null, true);
  },
});

const BULK_IMPORT_MAX_ITEMS = 100;

const uploadPdfCatalog = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 80 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    const ext = path.extname(file.originalname || '').toLowerCase();
    const mime = (file.mimetype || '').toLowerCase();
    if (ext !== '.pdf' || (mime && mime !== 'application/pdf' && mime !== 'application/octet-stream')) {
      cb(new AppError('Please upload a valid PDF catalog file (.pdf, up to 80 MB)', 400, 'INVALID_PDF_FILE'));
      return;
    }
    cb(null, true);
  },
});

const bulkImportItemSchema = z.object({
  title: z.string().trim().min(2).max(180),
  sku: z.string().trim().max(80).optional(),
  imageUrl: z
    .string()
    .trim()
    .min(1)
    .max(600)
    .refine((val) => isSafeOrderImageUrl(val), 'Invalid or unsupported artwork image URL'),
  publicId: z.string().trim().max(400).optional(),
  alt: z.string().trim().max(200).optional(),
  productLine: z.enum(['canvas', 'roller_blind']).optional(),
  categoryId: z.string().trim().optional(),
  basePrice: z.number().nonnegative().optional(),
  discountPrice: z.number().nonnegative().nullable().optional(),
  stock: z.number().int().nonnegative().max(10000).optional(),
  orientation: z.enum(['portrait', 'landscape', 'square', 'panoramic']).default('portrait'),
  status: z.enum(['draft', 'published', 'archived']).optional(),
  shortDescription: z.string().trim().max(360).optional(),
  description: z.string().trim().max(4000).optional(),
  isFeatured: z.boolean().optional(),
  isBestseller: z.boolean().optional(),
  isNewArrival: z.boolean().optional(),
  isLimitedEdition: z.boolean().optional(),
});

const bulkImportProductsSchema = z.object({
  mode: z.enum(['individual_products', 'single_product_gallery']).default('individual_products'),
  productLine: z.enum(['canvas', 'roller_blind']).default('canvas'),
  defaultCategoryId: z.string().trim().optional(),
  defaultStatus: z.enum(['draft', 'published', 'archived']).default('published'),
  defaultBasePrice: z.number().positive().optional(),
  defaultStock: z.number().int().nonnegative().max(10000).default(15),
  targetProductId: z.string().trim().optional(),
  singleProductTitle: z.string().trim().max(180).optional(),
  singleProductSku: z.string().trim().max(80).optional(),
  singleProductShortDescription: z.string().trim().max(360).optional(),
  singleProductDescription: z.string().trim().max(4000).optional(),
  unusedPublicIds: z.array(z.string().trim().max(400)).max(BULK_IMPORT_MAX_ITEMS * 2).optional(),
  items: z.array(bulkImportItemSchema).min(1).max(BULK_IMPORT_MAX_ITEMS),
});

const humanizePdfBaseName = (filename: string): string => {
  const stem = path
    .basename(filename || 'catalog', path.extname(filename || ''))
    .replace(/[_-]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (!stem) return 'Studio Edition';
  return stem
    .split(' ')
    .filter(Boolean)
    .slice(0, 6)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ');
};

const cleanupUnusedUploadedMedia = async (publicIds?: string[]) => {
  if (!Array.isArray(publicIds) || publicIds.length === 0) return;
  for (const id of publicIds) {
    if (
      id &&
      (id.startsWith('/uploads/') || id.startsWith('gs://') || !id.startsWith('/images/'))
    ) {
      const stillReferenced = await Product.exists({
        $or: [{ 'images.url': id }, { 'images.publicId': id }],
      });
      if (!stillReferenced) {
        await deleteUploadedImage(id).catch(() => undefined);
      }
    }
  }
};

const variantSchema = z.object({
  _id: z.string().optional(),
  sku: z.string().trim().min(2),
  label: z.string().trim().min(1),
  size: z.string().trim().min(1),
  color: z.string().trim().min(1),
  material: z.string().trim().min(1),
  orientation: z.enum(['portrait', 'landscape', 'square', 'panoramic']).default('portrait'),
  price: z.number().nonnegative(),
  discountPrice: z.number().nonnegative().nullable().optional(),
  weightGrams: z.number().nonnegative().default(900),
  dimensionsCm: z
    .object({
      length: z.number().positive(),
      width: z.number().positive(),
      height: z.number().positive(),
    })
    .optional(),
  image: z.string().optional(),
  totalStock: z.number().int().nonnegative().default(10),
  availableStock: z.number().int().nonnegative().default(10),
  lowStockThreshold: z.number().int().nonnegative().default(3),
  isActive: z.boolean().default(true),
});

const productSchema = z.object({
  title: z.string().trim().min(2).max(180),
  slug: z.string().trim().optional(),
  shortDescription: z.string().trim().min(5).max(360),
  description: z.string().trim().min(10),
  productType: z.enum(['physical', 'digital', 'customizable']).default('physical'),
  category: z.string().min(1),
  subcategory: z.string().nullable().optional(),
  tags: z.array(z.string()).default([]),
  images: z
    .array(
      z.object({
        url: z.string().min(1),
        alt: z.string().default(''),
        publicId: z.string().optional(),
        isPrimary: z.boolean().optional(),
      })
    )
    .default([]),
  basePrice: z.number().nonnegative(),
  discountPrice: z.number().nonnegative().nullable().optional(),
  sku: z.string().trim().min(2),
  variants: z.array(variantSchema).default([]),
  availableSizes: z.array(z.string()).default([]),
  materials: z.array(z.string()).default([]),
  colors: z.array(z.string()).default([]),
  orientation: z.enum(['portrait', 'landscape', 'square', 'panoramic']).default('portrait'),
  deliveryEstimateDays: z.string().default('5-7 business days'),
  digitalAsset: z.string().nullable().optional(),
  isFeatured: z.boolean().default(false),
  isBestseller: z.boolean().default(false),
  isNewArrival: z.boolean().default(false),
  isLimitedEdition: z.boolean().default(false),
  editionInfo: z.string().optional(),
  status: z.enum(['draft', 'published', 'archived']).default('published'),
  seo: z
    .object({
      title: z.string().optional(),
      description: z.string().optional(),
      keywords: z.array(z.string()).optional(),
    })
    .optional(),
});

const categorySchema = z.object({
  name: z.string().trim().min(2).max(100),
  slug: z.string().trim().optional(),
  description: z.string().optional(),
  parentCategory: z.string().nullable().optional(),
  image: z.string().optional(),
  displayOrder: z.number().int().default(0),
  isActive: z.boolean().default(true),
});

const buildAdminProductFilter = async (query: {
  search?: unknown;
  status?: unknown;
  canvasOnly?: unknown;
  category?: unknown;
}): Promise<FilterQuery<IProduct>> => {
  const search = sanitizeSearchTerm(query.search);
  const status = typeof query.status === 'string' ? query.status : 'all';
  const filter: FilterQuery<IProduct> = {};

  if (status !== 'all') {
    if (status !== 'draft' && status !== 'published' && status !== 'archived') {
      throw new AppError('Invalid product status filter', 400, 'INVALID_PRODUCT_STATUS');
    }
    filter.status = status;
  }

  if (search) {
    const regex = new RegExp(search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    filter.$or = [{ title: regex }, { sku: regex }];
  }

  if (typeof query.category === 'string' && /^[a-f0-9]{24}$/i.test(query.category.trim())) {
    filter.category = query.category.trim();
  }

  return query.canvasOnly === 'true'
    ? canvasProductFilter(filter, await getCanvasCategoryIds())
    : filter;
};

// PRODUCTS
router.get(
  '/products',
  requirePermission('products:read'),
  asyncHandler(async (req, res) => {
    const page = Math.max(1, Number(req.query.page || 1));
    const limit = Math.min(50, Number(req.query.limit || 20));
    const productFilter = await buildAdminProductFilter(req.query);

    const [items, total] = await Promise.all([
      Product.find(productFilter)
        .populate('category', 'name slug')
        .sort({ createdAt: -1, _id: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),
      Product.countDocuments(productFilter),
    ]);

    return sendSuccess(res, items, 'Admin products fetched', 200, {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit),
    });
  })
);

router.get(
  '/products/export',
  requirePermission('products:read'),
  asyncHandler(async (req, res) => {
    const formatRaw =
      typeof req.query.format === 'string' ? req.query.format.toLowerCase().trim() : 'pdf';
    if (formatRaw !== 'pdf' && formatRaw !== 'docx') {
      throw new AppError('Export format must be pdf or docx', 400, 'INVALID_EXPORT_FORMAT');
    }

    const lineRaw =
      typeof req.query.productLine === 'string'
        ? req.query.productLine.toLowerCase().trim()
        : 'all';
    if (lineRaw !== 'all' && lineRaw !== 'canvas' && lineRaw !== 'roller_blind') {
      throw new AppError('Invalid product line export filter', 400, 'INVALID_PRODUCT_LINE');
    }

    const productFilter = await buildAdminProductFilter({
      search: req.query.search,
      status: req.query.status || 'all',
      canvasOnly: req.query.canvasOnly === 'false' ? 'false' : 'true',
      category: req.query.category,
    });

    let items = await Product.find(productFilter)
      .populate('category', 'name slug')
      .sort({ createdAt: -1, _id: -1 })
      .limit(200)
      .lean();

    if (lineRaw === 'roller_blind') {
      items = items.filter((item) => isRollerBlindItem(item));
    } else if (lineRaw === 'canvas') {
      items = items.filter((item) => !isRollerBlindItem(item));
    }

    if (items.length === 0) {
      throw new AppError(
        'No products matched the selected export filters',
        404,
        'NO_PRODUCTS_TO_EXPORT'
      );
    }

    const statusLabel =
      typeof req.query.status === 'string' && req.query.status !== 'all'
        ? `${req.query.status.charAt(0).toUpperCase()}${req.query.status.slice(1)}`
        : 'All Statuses';
    const lineLabel =
      lineRaw === 'roller_blind'
        ? 'Roller Blinds'
        : lineRaw === 'canvas'
          ? 'Canvas Artworks'
          : 'All Collections';
    const searchNote = sanitizeSearchTerm(req.query.search)
      ? ` · Search "${sanitizeSearchTerm(req.query.search)}"`
      : '';

    const result = await generateProductsCatalogExport(
      items as unknown as ExportCatalogProduct[],
      {
        format: formatRaw,
        filterSummary: `${lineLabel} · ${statusLabel}${searchNote}`,
      }
    );

    res.setHeader('Content-Type', result.mimeType);
    res.setHeader('Content-Disposition', `attachment; filename="${result.filename}"`);
    res.setHeader('Cache-Control', 'no-store');
    res.send(result.buffer);
  })
);

router.post(
  '/products',
  requirePermission('products:write'),
  validateRequest({ body: productSchema }),
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const slug = slugify(req.body.slug || req.body.title);
    const existingSlug = await Product.findOne({ slug });
    const finalSlug = existingSlug ? `${slug}-${Date.now().toString().slice(-4)}` : slug;

    const normalizedVariants = (req.body.variants || []).map((variant: Record<string, unknown>) => ({
      ...variant,
      discountPrice: variant.discountPrice === null ? undefined : variant.discountPrice,
    }));

    const tags = Array.isArray(req.body.tags) ? [...req.body.tags] : [];
    const materials: string[] =
      Array.isArray(req.body.materials) && req.body.materials.length > 0
        ? req.body.materials
        : Array.from(
            new Set(
              normalizedVariants
                .map((v: { material?: string }) => String(v.material || ''))
                .filter(Boolean)
            )
          );

    const isCanvasEntry =
      req.body.productType === 'physical' &&
      (tags.some((t) => /canvas/i.test(t)) || materials.some((m) => /canvas/i.test(m)));
    if (isCanvasEntry && !tags.some((t) => t.toLowerCase() === 'canvas')) {
      tags.push('canvas');
    }

    const availableSizes =
      Array.isArray(req.body.availableSizes) && req.body.availableSizes.length > 0
        ? req.body.availableSizes
        : Array.from(
            new Set(
              normalizedVariants
                .map((v: { size?: string }) => String(v.size || ''))
                .filter(Boolean)
            )
          );
    const colors =
      Array.isArray(req.body.colors) && req.body.colors.length > 0
        ? req.body.colors
        : Array.from(
            new Set(
              normalizedVariants
                .map((v: { color?: string }) => String(v.color || ''))
                .filter(Boolean)
            )
          );

    const product = await Product.create({
      ...req.body,
      discountPrice: req.body.discountPrice === null ? undefined : req.body.discountPrice,
      tags,
      materials,
      availableSizes,
      colors,
      variants: normalizedVariants,
      slug: finalSlug,
    });

    await recordAuditLog({
      actor: req.user!._id,
      actorRole: req.user!.role,
      action: 'PRODUCT_CREATED',
      resourceType: 'Product',
      resourceId: String(product._id),
      afterSnapshot: { title: product.title, sku: product.sku },
      ipAddress: req.ip,
    });

    return sendSuccess(res, product, 'Product created', 201);
  })
);

router.patch(
  '/products/:id',
  requirePermission('products:write'),
  validateRequest({ body: productSchema.partial() }),
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const product = await Product.findById(req.params.id);
    if (!product) throw new AppError('Product not found', 404, 'PRODUCT_NOT_FOUND');

    const before = { title: product.title, basePrice: product.basePrice, status: product.status };
    const updates: Record<string, unknown> = { ...req.body };
    if (updates.discountPrice === null) {
      updates.discountPrice = undefined;
    }

    if (Array.isArray(updates.variants)) {
      const currentVariants = new Map(
        product.toObject().variants.map((variant) => [String(variant._id), variant])
      );
      const nextVariants = updates.variants.map((variant: Record<string, unknown>) => {
        const cleanedDiscount =
          variant.discountPrice === null ? undefined : variant.discountPrice;
        const existing = variant._id
          ? currentVariants.get(String(variant._id))
          : undefined;
        if (!existing) {
          return {
            ...variant,
            discountPrice: cleanedDiscount,
          };
        }

        const requestedAvailable =
          typeof variant.availableStock === 'number'
            ? variant.availableStock
            : existing.availableStock;
        const requestedTotal =
          typeof variant.totalStock === 'number'
            ? Math.max(
                variant.totalStock,
                requestedAvailable + existing.reservedStock + existing.soldStock
              )
            : Math.max(
                existing.totalStock,
                requestedAvailable + existing.reservedStock + existing.soldStock
              );

        return {
          ...existing,
          ...variant,
          discountPrice: cleanedDiscount,
          availableStock: requestedAvailable,
          totalStock: requestedTotal,
          reservedStock: existing.reservedStock,
          soldStock: existing.soldStock,
        };
      });
      updates.variants = nextVariants;

      if (!updates.availableSizes) {
        updates.availableSizes = Array.from(
          new Set(
            nextVariants
              .map((v) => String((v as Record<string, unknown>).size || ''))
              .filter(Boolean)
          )
        );
      }
      if (!updates.materials) {
        updates.materials = Array.from(
          new Set(
            nextVariants
              .map((v) => String((v as Record<string, unknown>).material || ''))
              .filter(Boolean)
          )
        );
      }
      if (!updates.colors) {
        updates.colors = Array.from(
          new Set(
            nextVariants
              .map((v) => String((v as Record<string, unknown>).color || ''))
              .filter(Boolean)
          )
        );
      }
    }
    Object.assign(product, updates);
    if (req.body.discountPrice === null) {
      product.discountPrice = undefined;
    }
    if (req.body.slug) product.slug = slugify(req.body.slug);
    await product.save();

    await recordAuditLog({
      actor: req.user!._id,
      actorRole: req.user!.role,
      action: 'PRODUCT_UPDATED',
      resourceType: 'Product',
      resourceId: String(product._id),
      beforeSnapshot: before,
      afterSnapshot: { title: product.title, basePrice: product.basePrice, status: product.status },
      ipAddress: req.ip,
    });

    return sendSuccess(res, product, 'Product updated');
  })
);

router.delete(
  '/products/:id',
  requirePermission('products:write'),
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const permanent = req.query.permanent === 'true';

    if (permanent) {
      const existing = await Product.findById(req.params.id);
      if (!existing) throw new AppError('Product not found', 404, 'PRODUCT_NOT_FOUND');

      const [hasOrder, hasAuction] = await Promise.all([
        Order.exists({ 'items.product': existing._id }),
        Auction.exists({ product: existing._id }),
      ]);

      if (hasOrder || hasAuction) {
        throw new AppError(
          'This artwork is linked to existing order or auction records. Archive it instead to preserve history.',
          400,
          'PRODUCT_IN_USE'
        );
      }

      await Product.deleteOne({ _id: existing._id });

      for (const img of existing.images || []) {
        if (img.url && (img.url.startsWith('/uploads/') || img.url.startsWith('gs://') || img.publicId)) {
          const stillReferenced = await Product.exists({ 'images.url': img.url });
          if (!stillReferenced) {
            await deleteUploadedImage(img.publicId || img.url);
          }
        }
      }

      await recordAuditLog({
        actor: req.user!._id,
        actorRole: req.user!.role,
        action: 'PRODUCT_DELETED',
        resourceType: 'Product',
        resourceId: String(existing._id),
        beforeSnapshot: { title: existing.title, sku: existing.sku },
        ipAddress: req.ip,
      });

      return sendSuccess(res, { _id: existing._id, deleted: true }, 'Product permanently deleted');
    }

    const product = await Product.findByIdAndUpdate(
      req.params.id,
      { $set: { status: 'archived' } },
      { new: true }
    );
    if (!product) throw new AppError('Product not found', 404, 'PRODUCT_NOT_FOUND');

    await recordAuditLog({
      actor: req.user!._id,
      actorRole: req.user!.role,
      action: 'PRODUCT_ARCHIVED',
      resourceType: 'Product',
      resourceId: String(product._id),
      ipAddress: req.ip,
    });

    return sendSuccess(res, product, 'Product archived');
  })
);

// BULK PDF IMAGE EXTRACTION & BULK CATALOG IMPORT (CANVAS + ROLLER BLINDS)
router.post(
  '/products/bulk-extract-pdf',
  requirePermission('products:write'),
  uploadPdfCatalog.single('file'),
  asyncHandler(async (req, res) => {
    if (!req.file) {
      throw new AppError('PDF catalog file is required', 400, 'FILE_REQUIRED');
    }

    if (
      req.file.buffer.length < 5 ||
      req.file.buffer.subarray(0, 5).toString('ascii') !== '%PDF-'
    ) {
      throw new AppError('Uploaded file is not a valid PDF document', 400, 'INVALID_PDF_FILE');
    }

    const lineParam = String(req.body?.productLine || 'canvas').toLowerCase();
    const targetFolder =
      lineParam === 'roller_blind' ? 'story-art/products' : 'story-art/gallery';

    let extractedImages;
    try {
      extractedImages = await extractImagesFromPdfBuffer(req.file.buffer, {
        maxImages: BULK_IMPORT_MAX_ITEMS,
        minWidth: 96,
        minHeight: 96,
      });
    } catch {
      throw new AppError(
        'Could not parse embedded photos from this PDF. Try rendering PDF pages instead.',
        400,
        'PDF_PARSE_FAILED'
      );
    }

    const baseTitle = humanizePdfBaseName(req.file.originalname);
    const uploadedItems: Array<{
      index: number;
      url: string;
      publicId: string;
      width: number;
      height: number;
      orientation: string;
      mimeType: string;
      suggestedTitle: string;
    }> = [];
    const uploadConcurrency = 5;
    for (let i = 0; i < extractedImages.length; i += uploadConcurrency) {
      const batch = extractedImages.slice(i, i + uploadConcurrency);
      const batchUploaded = await Promise.all(
        batch.map(async (img) => {
          const uploaded = await uploadPublicImage(img.buffer, targetFolder);
          return {
            index: img.index,
            url: uploaded.url,
            publicId: uploaded.publicId,
            width: img.width,
            height: img.height,
            orientation: img.orientation,
            mimeType: img.mimeType,
            suggestedTitle: `${baseTitle} — Edition ${String(img.index).padStart(2, '0')}`,
          };
        })
      );
      uploadedItems.push(...batchUploaded);
    }

    return sendSuccess(
      res,
      {
        totalExtracted: uploadedItems.length,
        fallbackRecommended: uploadedItems.length === 0,
        extracted: uploadedItems,
      },
      uploadedItems.length > 0
        ? `Extracted ${uploadedItems.length} artwork image(s) from PDF`
        : 'No standalone raster image objects found inside PDF; use page snapshot extraction'
    );
  })
);

router.post(
  '/products/bulk-discard',
  requirePermission('products:write'),
  asyncHandler(async (req, res) => {
    const publicIds = Array.isArray(req.body?.publicIds)
      ? req.body.publicIds
          .filter((v: unknown): v is string => typeof v === 'string')
          .slice(0, BULK_IMPORT_MAX_ITEMS * 2)
      : [];
    await cleanupUnusedUploadedMedia(publicIds);
    return sendSuccess(res, { cleaned: publicIds.length });
  })
);

router.post(
  '/products/bulk-import',
  requirePermission('products:write'),
  validateRequest({ body: bulkImportProductsSchema }),
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const {
      mode,
      productLine: defaultLine,
      defaultCategoryId,
      defaultStatus,
      defaultBasePrice,
      defaultStock,
      targetProductId,
      singleProductTitle,
      singleProductSku,
      singleProductShortDescription,
      singleProductDescription,
      unusedPublicIds,
      items,
    } = req.body;

    const allCategories = await Category.find({ isActive: true }).sort({ displayOrder: 1 }).lean();
    const rollerBlindCategory = allCategories.find((c) => c.slug === 'roller-blinds');
    const canvasFallbackCategory =
      allCategories.find((c) => c.slug === 'canvas-art') ||
      allCategories.find((c) => !/roller-blinds|frame|digital|template/i.test(c.slug)) ||
      allCategories[0];

    const resolveCategoryForLine = (line: 'canvas' | 'roller_blind', itemCatId?: string) => {
      if (itemCatId && allCategories.some((c) => String(c._id) === itemCatId)) {
        return itemCatId;
      }
      if (line === 'roller_blind' && rollerBlindCategory) {
        return String(rollerBlindCategory._id);
      }
      if (defaultCategoryId && allCategories.some((c) => String(c._id) === defaultCategoryId)) {
        return defaultCategoryId;
      }
      if (canvasFallbackCategory) {
        return String(canvasFallbackCategory._id);
      }
      throw new AppError(
        'Create at least one active product category before bulk importing',
        400,
        'CATEGORY_REQUIRED'
      );
    };

    const buildLineDefaults = (
      line: 'canvas' | 'roller_blind',
      title: string,
      sku: string,
      orientation: 'portrait' | 'landscape' | 'square' | 'panoramic',
      basePrice: number,
      discountPrice: number | null | undefined,
      stock: number,
      imageUrl: string,
      customShort?: string,
      customDesc?: string
    ) => {
      if (line === 'roller_blind') {
        const secondaryPrice = basePrice + 1200;
        const secondaryDiscount =
          discountPrice != null && discountPrice < basePrice ? discountPrice + 1200 : undefined;
        return {
          tags: ['roller-blinds', 'window-blinds', 'canvas', 'new'],
          materials: ['Blackout Coated Canvas Fabric', 'Anodized Aluminum Rail'],
          colors: ['Warm Ivory', 'Deep Forest'],
          availableSizes: ['36x60 in', '48x72 in'],
          deliveryEstimateDays: '5-7 business days',
          shortDescription:
            customShort ||
            `${title} printed on 100% blackout coated canvas roller blind cloth with weighted hem rail and beaded clutch chain.`,
          description:
            customDesc ||
            `Crafted to fit modern windows and sunlit rooms, ${title} pairs gallery-grade UV pigment printing with heavyweight blackout coated canvas blind fabric, anodized aluminum bottom bar, and smooth side-chain clutch hardware.`,
          variants: [
            {
              sku: `${sku}-3660`,
              label: '36×60 in · Blackout Chain Roller',
              size: '36x60 in',
              color: 'Warm Ivory',
              material: 'Blackout Coated Canvas Fabric',
              orientation,
              price: basePrice,
              ...(discountPrice != null ? { discountPrice } : {}),
              weightGrams: 1850,
              dimensionsCm: { length: 152, width: 92, height: 7 },
              image: imageUrl,
              totalStock: stock,
              availableStock: stock,
              lowStockThreshold: 3,
              isActive: true,
            },
            {
              sku: `${sku}-4872`,
              label: '48×72 in · Blackout Chain Roller',
              size: '48x72 in',
              color: 'Deep Forest',
              material: 'Blackout Coated Canvas Fabric',
              orientation,
              price: secondaryPrice,
              ...(secondaryDiscount != null ? { discountPrice: secondaryDiscount } : {}),
              weightGrams: 2450,
              dimensionsCm: { length: 183, width: 122, height: 7 },
              image: imageUrl,
              totalStock: stock,
              availableStock: stock,
              lowStockThreshold: 3,
              isActive: true,
            },
          ],
        };
      }

      const largePrice = basePrice + 1500;
      const largeDiscount =
        discountPrice != null && discountPrice < basePrice ? discountPrice + 1500 : undefined;
      return {
        tags: ['canvas', 'wall-art', 'new'],
        materials: ['Belgian Linen Canvas', 'Gallery-wrapped canvas'],
        colors: ['Warm Ivory', 'Terracotta'],
        availableSizes: ['18x24 in', '24x36 in'],
        deliveryEstimateDays: '4-6 business days',
        shortDescription:
          customShort ||
          `${title} rendered on archival Belgian linen gallery-wrapped canvas, stretched over kiln-dried pinewood and ready to hang.`,
        description:
          customDesc ||
          `${title} brings quiet architectural warmth to your walls. Printed with archival UV-resistant mineral pigments on textured Belgian linen canvas and hand-stretched cleanly around a museum gallery wrap frame.`,
        variants: [
          {
            sku: `${sku}-1824`,
            label: '18×24 in · Gallery Wrap',
            size: '18x24 in',
            color: 'Warm Ivory',
            material: 'Belgian Linen Canvas',
            orientation,
            price: basePrice,
            ...(discountPrice != null ? { discountPrice } : {}),
            weightGrams: 1450,
            dimensionsCm: { length: 61, width: 46, height: 4 },
            image: imageUrl,
            totalStock: stock,
            availableStock: stock,
            lowStockThreshold: 3,
            isActive: true,
          },
          {
            sku: `${sku}-2436`,
            label: '24×36 in · Gallery Wrap',
            size: '24x36 in',
            color: 'Terracotta',
            material: 'Gallery-wrapped canvas',
            orientation,
            price: largePrice,
            ...(largeDiscount != null ? { discountPrice: largeDiscount } : {}),
            weightGrams: 2200,
            dimensionsCm: { length: 91, width: 61, height: 4 },
            image: imageUrl,
            totalStock: stock,
            availableStock: stock,
            lowStockThreshold: 3,
            isActive: true,
          },
        ],
      };
    };

    const usedSlugs = new Set<string>();
    const usedSkus = new Set<string>();
    const ensureUniqueSlugAndSku = async (baseTitle: string, requestedSku?: string, prefix = 'SA-CAN') => {
      const baseSlug = slugify(baseTitle) || `artwork-${Date.now().toString().slice(-6)}`;
      let candidateSlug = baseSlug;
      if (usedSlugs.has(candidateSlug) || (await Product.exists({ slug: candidateSlug }))) {
        candidateSlug = `${baseSlug}-${crypto.randomBytes(3).toString('hex')}`;
      }
      usedSlugs.add(candidateSlug);

      const rawSku =
        requestedSku?.trim() ||
        `${prefix}-${Date.now().toString().slice(-4)}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`;
      let candidateSku = rawSku;
      if (usedSkus.has(candidateSku) || (await Product.exists({ sku: candidateSku }))) {
        candidateSku = `${rawSku}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`;
      }
      usedSkus.add(candidateSku);
      return { slug: candidateSlug, sku: candidateSku };
    };

    if (mode === 'single_product_gallery') {
      const primaryItem = items[0];
      const imagesToAttach = items.map((item: (typeof items)[number], idx: number) => ({
        url: item.imageUrl,
        alt: item.alt || singleProductTitle || primaryItem.title,
        publicId: item.publicId,
        isPrimary: idx === 0,
      }));

      if (targetProductId) {
        const target = await Product.findById(targetProductId);
        if (!target) throw new AppError('Target product not found', 404, 'PRODUCT_NOT_FOUND');

        const existingUrls = new Set(target.images.map((i) => i.url));
        for (const img of imagesToAttach) {
          if (!existingUrls.has(img.url)) {
            target.images.push({
              url: img.url,
              alt: img.alt,
              publicId: img.publicId,
              isPrimary: target.images.length === 0,
            });
          }
        }
        await target.save();
        await cleanupUnusedUploadedMedia(unusedPublicIds);

        await recordAuditLog({
          actor: req.user!._id,
          actorRole: req.user!.role,
          action: 'PRODUCT_BULK_GALLERY_UPDATED',
          resourceType: 'Product',
          resourceId: String(target._id),
          afterSnapshot: { addedImages: imagesToAttach.length },
          ipAddress: req.ip,
        });

        return sendSuccess(
          res,
          {
            mode,
            createdCount: 0,
            updatedCount: 1,
            products: [target],
          },
          `Added ${imagesToAttach.length} image(s) to "${target.title}"`,
          200
        );
      }

      const title = singleProductTitle?.trim() || primaryItem.title;
      const line = defaultLine;
      const prefix = line === 'roller_blind' ? 'SA-RBL' : 'SA-CAN';
      const { slug, sku } = await ensureUniqueSlugAndSku(title, singleProductSku, prefix);
      const basePrice = primaryItem.basePrice ?? defaultBasePrice ?? (line === 'roller_blind' ? 3490 : 4990);
      const stock = primaryItem.stock ?? defaultStock;
      const orientation = primaryItem.orientation || 'portrait';
      const defaults = buildLineDefaults(
        line,
        title,
        sku,
        orientation,
        basePrice,
        primaryItem.discountPrice,
        stock,
        imagesToAttach[0].url,
        singleProductShortDescription,
        singleProductDescription
      );

      const created = await Product.create({
        title,
        slug,
        shortDescription: defaults.shortDescription,
        description: defaults.description,
        productType: 'physical',
        category: resolveCategoryForLine(line, primaryItem.categoryId),
        tags: defaults.tags,
        images: imagesToAttach,
        basePrice,
        ...(primaryItem.discountPrice != null ? { discountPrice: primaryItem.discountPrice } : {}),
        sku,
        variants: defaults.variants,
        availableSizes: defaults.availableSizes,
        materials: defaults.materials,
        colors: defaults.colors,
        orientation,
        deliveryEstimateDays: defaults.deliveryEstimateDays,
        isFeatured: Boolean(primaryItem.isFeatured),
        isBestseller: Boolean(primaryItem.isBestseller),
        isNewArrival: primaryItem.isNewArrival ?? true,
        isLimitedEdition: Boolean(primaryItem.isLimitedEdition),
        status: primaryItem.status || defaultStatus,
      });

      await cleanupUnusedUploadedMedia(unusedPublicIds);

      await recordAuditLog({
        actor: req.user!._id,
        actorRole: req.user!.role,
        action: 'PRODUCT_BULK_IMPORTED',
        resourceType: 'Product',
        resourceId: String(created._id),
        afterSnapshot: { mode, count: 1, imageCount: imagesToAttach.length },
        ipAddress: req.ip,
      });

      return sendSuccess(
        res,
        {
          mode,
          createdCount: 1,
          updatedCount: 0,
          products: [created],
        },
        `Created "${created.title}" with ${imagesToAttach.length} imported image(s)`,
        201
      );
    }

    const batchStartMs = Date.now();
    const docsToInsert = [];
    for (let idx = 0; idx < items.length; idx += 1) {
      const item = items[idx];
      const line = item.productLine || defaultLine;
      const prefix = line === 'roller_blind' ? 'SA-RBL' : 'SA-CAN';
      const { slug, sku } = await ensureUniqueSlugAndSku(
        item.title,
        item.sku || `${prefix}-${Date.now().toString().slice(-4)}-${String(idx + 1).padStart(3, '0')}`,
        prefix
      );
      const basePrice = item.basePrice ?? defaultBasePrice ?? (line === 'roller_blind' ? 3490 : 4990);
      const stock = item.stock ?? defaultStock;
      const orientation = item.orientation || 'portrait';
      const defaults = buildLineDefaults(
        line,
        item.title,
        sku,
        orientation,
        basePrice,
        item.discountPrice,
        stock,
        item.imageUrl,
        item.shortDescription,
        item.description
      );

      docsToInsert.push({
        title: item.title,
        slug,
        shortDescription: defaults.shortDescription,
        description: defaults.description,
        productType: 'physical' as const,
        category: resolveCategoryForLine(line, item.categoryId),
        tags: defaults.tags,
        images: [
          {
            url: item.imageUrl,
            alt: item.alt || item.title,
            publicId: item.publicId,
            isPrimary: true,
          },
        ],
        basePrice,
        ...(item.discountPrice != null ? { discountPrice: item.discountPrice } : {}),
        sku,
        variants: defaults.variants,
        availableSizes: defaults.availableSizes,
        materials: defaults.materials,
        colors: defaults.colors,
        orientation,
        deliveryEstimateDays: defaults.deliveryEstimateDays,
        isFeatured: Boolean(item.isFeatured),
        isBestseller: Boolean(item.isBestseller),
        isNewArrival: item.isNewArrival ?? true,
        isLimitedEdition: Boolean(item.isLimitedEdition),
        status: item.status || defaultStatus,
        createdAt: new Date(batchStartMs + idx),
        updatedAt: new Date(batchStartMs + idx),
      });
    }

    const createdProducts = await Product.insertMany(docsToInsert);

    await cleanupUnusedUploadedMedia(unusedPublicIds);

    await recordAuditLog({
      actor: req.user!._id,
      actorRole: req.user!.role,
      action: 'PRODUCT_BULK_IMPORTED',
      resourceType: 'Product',
      resourceId: createdProducts[0]?._id ? String(createdProducts[0]._id) : undefined,
      afterSnapshot: {
        mode,
        productLine: defaultLine,
        createdCount: createdProducts.length,
        skus: createdProducts.map((p) => p.sku),
      },
      ipAddress: req.ip,
    });

    return sendSuccess(
      res,
      {
        mode,
        createdCount: createdProducts.length,
        updatedCount: 0,
        products: createdProducts,
      },
      `Successfully imported ${createdProducts.length} product(s)`,
      201
    );
  })
);

// CATEGORIES
router.get(
  '/categories',
  requirePermission('categories:read'),
  asyncHandler(async (req, res) => {
    const filter =
      req.query.canvasOnly === 'true'
        ? { slug: { $not: /frame|digital|template/i } }
        : {};
    const categories = await Category.find(filter).sort({ displayOrder: 1, name: 1 }).lean();
    return sendSuccess(res, categories);
  })
);

router.post(
  '/categories',
  requirePermission('categories:write'),
  validateRequest({ body: categorySchema }),
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const slug = slugify(req.body.slug || req.body.name);
    const category = await Category.create({ ...req.body, slug });

    await recordAuditLog({
      actor: req.user!._id,
      actorRole: req.user!.role,
      action: 'CATEGORY_CREATED',
      resourceType: 'Category',
      resourceId: String(category._id),
      ipAddress: req.ip,
    });

    return sendSuccess(res, category, 'Category created', 201);
  })
);

router.patch(
  '/categories/:id',
  requirePermission('categories:write'),
  validateRequest({ body: categorySchema.partial() }),
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const cat = await Category.findById(req.params.id);
    if (!cat) throw new AppError('Category not found', 404, 'CATEGORY_NOT_FOUND');
    Object.assign(cat, req.body);
    if (req.body.slug) cat.slug = slugify(req.body.slug);
    await cat.save();
    return sendSuccess(res, cat, 'Category updated');
  })
);

router.delete(
  '/categories/:id',
  requirePermission('categories:write'),
  asyncHandler(async (req, res) => {
    const deleted = await Category.findByIdAndDelete(req.params.id);
    if (!deleted) throw new AppError('Category not found', 404, 'CATEGORY_NOT_FOUND');
    return sendSuccess(res, null, 'Category deleted');
  })
);

// INVENTORY
router.get(
  '/inventory',
  requirePermission('inventory:read'),
  asyncHandler(async (req, res) => {
    const lowStockOnly = req.query.lowStockOnly === 'true';
    const canvasCategoryIds = await getCanvasCategoryIds();
    const products = await Product.find(
      canvasProductFilter({ status: { $ne: 'archived' } }, canvasCategoryIds)
    )
      .select('title slug sku variants status')
      .sort({ title: 1 })
      .lean();

    const rows = [];
    for (const p of products) {
      for (const v of p.variants) {
        const isLow = v.availableStock <= v.lowStockThreshold;
        if (lowStockOnly && !isLow) continue;
        rows.push({
          productId: p._id,
          productTitle: p.title,
          productSlug: p.slug,
          variantId: v._id,
          sku: v.sku,
          variantLabel: v.label,
          totalStock: v.totalStock,
          availableStock: v.availableStock,
          reservedStock: v.reservedStock,
          soldStock: v.soldStock,
          lowStockThreshold: v.lowStockThreshold,
          isLowStock: isLow,
        });
      }
    }

    const logs = await InventoryLog.find({ product: { $in: products.map((product) => product._id) } })
      .populate('product', 'title')
      .populate('performedBy', 'name role')
      .sort({ createdAt: -1 })
      .limit(40)
      .lean();

    return sendSuccess(res, { items: rows, logs });
  })
);

router.post(
  '/inventory/adjust',
  requirePermission('inventory:write'),
  validateRequest({ body: adjustInventorySchema }),
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const parsed = req.body;
    const updated = await adjustVariantStock({
      ...parsed,
      performedBy: req.user!._id,
    });

    await recordAuditLog({
      actor: req.user!._id,
      actorRole: req.user!.role,
      action: 'INVENTORY_ADJUSTED',
      resourceType: 'Product',
      resourceId: parsed.productId,
      afterSnapshot: parsed,
      ipAddress: req.ip,
    });

    return sendSuccess(res, updated, 'Inventory updated');
  })
);

// DIGITAL ASSETS & GRANTS
router.get(
  '/digital-assets',
  requirePermission('digital_assets:read'),
  asyncHandler(async (_req, res) => {
    const [assets, grants] = await Promise.all([
      DigitalAsset.find().populate('product', 'title slug').sort({ createdAt: -1 }).lean(),
      DownloadGrant.find()
        .populate('user', 'name email')
        .populate('order', 'orderNumber')
        .populate('digitalAsset', 'title fileFormat')
        .sort({ createdAt: -1 })
        .limit(50)
        .lean(),
    ]);
    return sendSuccess(res, { assets, grants });
  })
);

router.post(
  '/digital-assets',
  requirePermission('digital_assets:write'),
  uploadDigitalFile.single('file'),
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    if (!req.file) {
      throw new AppError('Digital master file is required', 400, 'FILE_REQUIRED');
    }

    const detectedMime = detectDigitalAssetMimeType(req.file.buffer, req.file.originalname);
    if (!detectedMime) {
      throw new AppError(
        'Uploaded digital master failed file signature verification (must be valid PDF, PNG, JPG, WEBP, or ZIP)',
        400,
        'INVALID_DIGITAL_FILE'
      );
    }

    const safeFilename = path.basename(req.file.originalname || 'master.pdf').slice(0, 140);
    const saved = await savePrivateDigitalFile(req.file.buffer, safeFilename);

    const asset = await DigitalAsset.create({
      title: String(req.body.title || safeFilename),
      product: req.body.productId || null,
      storageType: 'local_private',
      storageKey: saved.storageKey,
      originalFilename: safeFilename,
      mimeType: detectedMime,
      fileFormat: String(req.body.fileFormat || 'High-Res Master Print File'),
      dimensionsLabel: String(req.body.dimensionsLabel || '24 × 36 in (300 DPI)'),
      fileSizeBytes: saved.fileSizeBytes,
      inlineData: saved.inlineData,
      licenseType: req.body.licenseType === 'commercial_extended' ? 'commercial_extended' : 'personal',
      licenseText: req.body.licenseText || undefined,
      defaultDownloadLimit: Number(req.body.defaultDownloadLimit || 5),
      defaultExpiryDays: Number(req.body.defaultExpiryDays || 30),
    });

    if (req.body.productId) {
      await Product.findByIdAndUpdate(req.body.productId, { $set: { digitalAsset: asset._id } });
    }

    return sendSuccess(res, asset, 'Digital asset stored privately', 201);
  })
);

router.patch(
  '/digital-assets/:id',
  requirePermission('digital_assets:write'),
  validateRequest({ body: updateDigitalAssetSchema }),
  asyncHandler(async (req, res) => {
    const updated = await DigitalAsset.findByIdAndUpdate(req.params.id, { $set: req.body }, { new: true });
    if (!updated) throw new AppError('Digital asset not found', 404, 'ASSET_NOT_FOUND');
    return sendSuccess(res, updated, 'Digital asset updated');
  })
);

router.post(
  '/download-grants/:id/revoke',
  requirePermission('digital_assets:write'),
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const grant = await DownloadGrant.findByIdAndUpdate(
      req.params.id,
      {
        $set: {
          isRevoked: true,
          revokeReason: String(req.body?.reason || 'Revoked by administrator'),
        },
      },
      { new: true }
    );
    if (!grant) throw new AppError('Download grant not found', 404, 'GRANT_NOT_FOUND');

    await recordAuditLog({
      actor: req.user!._id,
      actorRole: req.user!.role,
      action: 'DOWNLOAD_GRANT_REVOKED',
      resourceType: 'DownloadGrant',
      resourceId: String(grant._id),
      ipAddress: req.ip,
    });

    return sendSuccess(res, grant, 'Download access revoked');
  })
);

export default router;
