import { Router } from 'express';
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
import { deleteUploadedImage } from '../../services/cloudinaryService';
import { savePrivateDigitalFile } from '../../services/digitalStorageService';
import { adjustVariantStock } from '../../services/inventoryService';
import { AppError } from '../../utils/AppError';
import { sendSuccess } from '../../utils/apiResponse';
import { asyncHandler } from '../../utils/asyncHandler';
import { canvasProductFilter, getCanvasCategoryIds } from '../../utils/canvasCatalog';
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

// PRODUCTS
router.get(
  '/products',
  requirePermission('products:read'),
  asyncHandler(async (req, res) => {
    const search = sanitizeSearchTerm(req.query.search);
    const status = typeof req.query.status === 'string' ? req.query.status : 'all';
    const page = Math.max(1, Number(req.query.page || 1));
    const limit = Math.min(50, Number(req.query.limit || 20));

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
    const productFilter =
      req.query.canvasOnly === 'true'
        ? canvasProductFilter(filter, await getCanvasCategoryIds())
        : filter;

    const [items, total] = await Promise.all([
      Product.find(productFilter)
        .populate('category', 'name slug')
        .sort({ createdAt: -1 })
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
