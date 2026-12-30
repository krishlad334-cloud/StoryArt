import ExcelJS from 'exceljs';
import { Router } from 'express';
import { z } from 'zod';
import { AuthenticatedRequest, requireAdmin, requirePermission } from '../../middlewares/auth';
import { validateRequest } from '../../middlewares/validateRequest';
import { Auction } from '../../models/Auction';
import { Bid } from '../../models/Bid';
import { Coupon } from '../../models/Coupon';
import { ContactInquiry } from '../../models/Engagement';
import { HomepageSection } from '../../models/HomepageSection';
import { Order } from '../../models/Order';
import { Payment } from '../../models/Payment';
import { Product } from '../../models/Product';
import { Review } from '../../models/Review';
import { Setting } from '../../models/Setting';
import { User } from '../../models/User';
import { recordAuditLog } from '../../services/auditService';
import { sendEmail, wrapStoryArtEmail } from '../../services/emailService';
import { isSafeOrderImageUrl } from '../../services/pricingService';
import { AppError } from '../../utils/AppError';
import { sendSuccess } from '../../utils/apiResponse';
import { asyncHandler } from '../../utils/asyncHandler';
import { canvasProductFilter, getCanvasCategoryIds } from '../../utils/canvasCatalog';
import { invalidateCacheByPrefix } from '../../utils/memoryCache';
import { escapeHtml, sanitizeSearchTerm } from '../../utils/sanitize';
import { recalculateProductRating } from '../reviews/review.routes';
import { Types } from 'mongoose';

const router = Router();
router.use(requireAdmin);

const createReportWorkbook = (
  type: string,
  dataset: { columns: string[]; rows: Array<Record<string, unknown>> }
) => {
  const workbook = new ExcelJS.Workbook();
  const sheet = workbook.addWorksheet(`STORY ART ${type.toUpperCase()}`);
  sheet.columns = dataset.columns.map((col) => ({ header: col, key: col, width: 22 }));
  dataset.rows.forEach((row) => sheet.addRow(row));
  sheet.getRow(1).font = { bold: true };
  return workbook;
};

const toReportCsv = (dataset: {
  columns: string[];
  rows: Array<Record<string, unknown>>;
}) => {
  const escapeCsv = (val: unknown) => {
    const str = String(val ?? '');
    if (/[",\n]/.test(str)) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };

  return [
    dataset.columns.join(','),
    ...dataset.rows.map((row) => dataset.columns.map((column) => escapeCsv(row[column])).join(',')),
  ].join('\n');
};

const couponBaseSchema = z.object({
  code: z.string().trim().min(3).max(40).toUpperCase(),
  description: z.string().trim().min(3).max(300),
  discountType: z.enum(['percentage', 'fixed']),
  discountValue: z.number().positive(),
  minCartValue: z.number().nonnegative().default(0),
  maxDiscountAmount: z.number().nonnegative().nullable().optional(),
  startDate: z.string().or(z.date()),
  expiryDate: z.string().or(z.date()),
  usageLimit: z.number().int().positive().nullable().optional(),
  perCustomerLimit: z.number().int().positive().default(1),
  firstOrderOnly: z.boolean().default(false),
  isActive: z.boolean().default(true),
});

const validateCouponRules = (
  data: { discountType?: 'percentage' | 'fixed'; discountValue?: number },
  ctx: z.RefinementCtx
) => {
  if (
    data.discountType === 'percentage' &&
    typeof data.discountValue === 'number' &&
    data.discountValue > 100
  ) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ['discountValue'],
      message: 'Percentage discount cannot exceed 100%',
    });
  }
};

const couponSchema = couponBaseSchema.superRefine(validateCouponRules);
const couponPatchSchema = couponBaseSchema.partial().superRefine(validateCouponRules);

const homepageSectionSchema = z.object({
  sectionKey: z.string().trim().min(1).max(80),
  sectionType: z.string().trim().min(1).max(80),
  title: z.string().trim().max(200).optional(),
  subtitle: z.string().trim().max(400).optional(),
  content: z.record(z.unknown()).optional(),
  displayOrder: z.number().int().min(0).max(500).optional(),
  isVisible: z.boolean().optional(),
});

// CUSTOMERS
router.get(
  '/customers',
  requirePermission('customers:read'),
  asyncHandler(async (req, res) => {
    const search = sanitizeSearchTerm(req.query.search);
    const filter: Record<string, unknown> = { role: 'customer' };
    if (search) {
      const regex = new RegExp(search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
      filter.$or = [{ name: regex }, { email: regex }, { mobile: regex }];
    }

    const customers = await User.find(filter)
      .select('name email mobile accountStatus emailVerified lastLoginAt createdAt')
      .sort({ createdAt: -1 })
      .limit(100)
      .lean();

    return sendSuccess(res, customers);
  })
);

router.get(
  '/customers/:id',
  requirePermission('customers:read'),
  asyncHandler(async (req, res) => {
    const customer = await User.findById(req.params.id).select('-passwordHash -refreshTokens').lean();
    if (!customer) throw new AppError('Customer not found', 404, 'CUSTOMER_NOT_FOUND');

    const [orders, bids] = await Promise.all([
      Order.find({ user: customer._id }).sort({ createdAt: -1 }).lean(),
      Bid.find({ bidder: customer._id }).populate('auction', 'title status').sort({ serverTimestamp: -1 }).lean(),
    ]);

    return sendSuccess(res, { customer, orders, bids });
  })
);

router.patch(
  '/customers/:id/status',
  requirePermission('customers:write'),
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const status = req.body?.accountStatus === 'blocked' ? 'blocked' : 'active';
    const user = await User.findByIdAndUpdate(
      req.params.id,
      { $set: { accountStatus: status } },
      { new: true }
    ).select('name email accountStatus');

    if (!user) throw new AppError('Customer not found', 404, 'CUSTOMER_NOT_FOUND');

    await recordAuditLog({
      actor: req.user!._id,
      actorRole: req.user!.role,
      action: 'CUSTOMER_STATUS_UPDATED',
      resourceType: 'User',
      resourceId: String(user._id),
      afterSnapshot: { accountStatus: status },
      ipAddress: req.ip,
    });

    return sendSuccess(res, user, `Customer account ${status}`);
  })
);

// COUPONS
router.get(
  '/coupons',
  requirePermission('coupons:read'),
  asyncHandler(async (_req, res) => {
    const coupons = await Coupon.find().sort({ createdAt: -1 }).lean();
    return sendSuccess(res, coupons);
  })
);

router.post(
  '/coupons',
  requirePermission('coupons:write'),
  validateRequest({ body: couponSchema }),
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const coupon = await Coupon.create({
      ...req.body,
      startDate: new Date(req.body.startDate),
      expiryDate: new Date(req.body.expiryDate),
    });

    await recordAuditLog({
      actor: req.user!._id,
      actorRole: req.user!.role,
      action: 'COUPON_CREATED',
      resourceType: 'Coupon',
      resourceId: String(coupon._id),
      afterSnapshot: { code: coupon.code },
      ipAddress: req.ip,
    });

    return sendSuccess(res, coupon, 'Coupon created', 201);
  })
);

router.patch(
  '/coupons/:id',
  requirePermission('coupons:write'),
  validateRequest({ body: couponPatchSchema }),
  asyncHandler(async (req, res) => {
    const coupon = await Coupon.findByIdAndUpdate(req.params.id, { $set: req.body }, { new: true });
    if (!coupon) throw new AppError('Coupon not found', 404, 'COUPON_NOT_FOUND');
    return sendSuccess(res, coupon, 'Coupon updated');
  })
);

router.delete(
  '/coupons/:id',
  requirePermission('coupons:write'),
  asyncHandler(async (req, res) => {
    const deleted = await Coupon.findByIdAndDelete(req.params.id);
    if (!deleted) throw new AppError('Coupon not found', 404, 'COUPON_NOT_FOUND');
    return sendSuccess(res, null, 'Coupon deleted');
  })
);

// REVIEWS
router.get(
  '/reviews',
  requirePermission('reviews:read'),
  asyncHandler(async (_req, res) => {
    const reviews = await Review.find()
      .populate('product', 'title slug')
      .populate('user', 'name email')
      .sort({ createdAt: -1 })
      .lean();
    return sendSuccess(res, reviews);
  })
);

router.patch(
  '/reviews/:id',
  requirePermission('reviews:write'),
  asyncHandler(async (req, res) => {
    const moderationStatus = ['approved', 'hidden', 'pending'].includes(req.body?.moderationStatus)
      ? req.body.moderationStatus
      : 'approved';

    const review = await Review.findByIdAndUpdate(
      req.params.id,
      { $set: { moderationStatus, adminNote: req.body?.adminNote } },
      { new: true }
    );
    if (!review) throw new AppError('Review not found', 404, 'REVIEW_NOT_FOUND');

    await recalculateProductRating(review.product);
    return sendSuccess(res, review, 'Review moderation updated');
  })
);

const galleryBayCropSchema = z
  .tuple([
    z.number().min(0).max(0.92),
    z.number().min(0).max(0.92),
    z.number().min(0.08).max(1),
    z.number().min(0.08).max(1),
  ])
  .refine(([x0, y0, x1, y1]) => x1 - x0 >= 0.08 && y1 - y0 >= 0.08, {
    message: 'Crop box must retain at least 8% width and height',
  });

const galleryBayOverrideSchema = z.object({
  bayIndex: z.number().int().min(0).max(14),
  productId: z.string().trim().max(40).nullable().optional(),
  customImageUrl: z
    .string()
    .trim()
    .max(500)
    .refine((val) => !val || isSafeOrderImageUrl(val), {
      message: 'Custom artwork image URL must be a verified gallery upload or HTTPS asset URL',
    })
    .nullable()
    .optional(),
  customTitle: z.string().trim().max(160).nullable().optional(),
  customPrice: z.number().positive().max(10_000_000).nullable().optional(),
  cropRect: galleryBayCropSchema.nullable().optional(),
});

const galleryCurationSchema = z.object({
  livingRoomProductId: z.string().trim().max(40).nullable().optional(),
  bays: z.array(galleryBayOverrideSchema).max(15).default([]),
});

router.get(
  '/gallery-curation',
  requirePermission('homepage:read'),
  asyncHandler(async (_req, res) => {
    const canvasCategoryIds = await getCanvasCategoryIds();
    const [settingDoc, catalogProducts] = await Promise.all([
      Setting.findOne({ key: 'luxury_gallery_curation' }).lean(),
      Product.find(
        canvasProductFilter(
          {
            status: 'published',
            productType: 'physical',
            tags: { $nin: ['roller-blinds'] },
            slug: { $not: /roller-blind/i },
          },
          canvasCategoryIds
        )
      )
        .select('_id title slug shortDescription productType category images variants basePrice discountPrice availableSizes materials orientation isFeatured isBestseller isNewArrival isLimitedEdition status createdAt')
        .populate('category', 'name slug')
        .sort({ isFeatured: -1, createdAt: -1 })
        .limit(200)
        .lean(),
    ]);

    const rawValue = (settingDoc?.value || {}) as {
      livingRoomProductId?: string | null;
      bays?: unknown[];
    };

    return sendSuccess(res, {
      curation: {
        livingRoomProductId: rawValue.livingRoomProductId || null,
        bays: Array.isArray(rawValue.bays) ? rawValue.bays : [],
      },
      catalogProducts: catalogProducts.filter((prod) => {
        const catSlug =
          typeof prod.category === 'object' && prod.category && 'slug' in prod.category
            ? String((prod.category as { slug?: string }).slug || '')
            : '';
        return catSlug !== 'roller-blinds';
      }),
    });
  })
);

const normalizeInternalUploadPath = (rawUrl?: string | null): string | null => {
  const trimmed = rawUrl?.trim();
  if (!trimmed) return null;
  const uploadMatch = trimmed.match(
    /^https?:\/\/(?:localhost|127\.0\.0\.1|storyart-backend\.onrender\.com|api\.storyart\.studio)(?::\d+)?(\/uploads\/.+)$/i
  );
  return uploadMatch?.[1] || trimmed;
};

router.put(
  '/gallery-curation',
  requirePermission('homepage:write'),
  validateRequest({ body: galleryCurationSchema }),
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const { livingRoomProductId, bays } = req.body as z.infer<typeof galleryCurationSchema>;

    let validLivingRoomId: string | null = livingRoomProductId || null;
    const productIdsToCheck: string[] = [];
    if (validLivingRoomId) {
      if (!Types.ObjectId.isValid(validLivingRoomId)) {
        throw new AppError('Invalid living room centerpiece product ID', 400, 'INVALID_PRODUCT_ID');
      }
      productIdsToCheck.push(validLivingRoomId);
    }

    const dedupedByBay = new Map<number, z.infer<typeof galleryBayOverrideSchema>>();
    for (const bay of bays) {
      if (bay.productId) {
        if (!Types.ObjectId.isValid(bay.productId)) {
          throw new AppError(`Invalid product ID for Bay ${bay.bayIndex + 1}`, 400, 'INVALID_PRODUCT_ID');
        }
        productIdsToCheck.push(bay.productId);
      }
      const normalizedImageUrl = normalizeInternalUploadPath(bay.customImageUrl);
      const hasAnyValue = Boolean(
        bay.productId ||
          normalizedImageUrl ||
          (bay.customTitle && bay.customTitle.trim()) ||
          bay.customPrice ||
          bay.cropRect
      );
      if (hasAnyValue) {
        dedupedByBay.set(bay.bayIndex, {
          bayIndex: bay.bayIndex,
          productId: bay.productId || null,
          customImageUrl: normalizedImageUrl,
          customTitle: bay.customTitle?.trim() || null,
          customPrice: bay.customPrice ?? null,
          cropRect: bay.cropRect ?? null,
        });
      }
    }

    const publishedIds = new Set<string>();
    if (productIdsToCheck.length > 0) {
      const uniqueIds = Array.from(new Set(productIdsToCheck));
      const foundProducts = await Product.find({
        _id: { $in: uniqueIds.map((id) => new Types.ObjectId(id)) },
        status: 'published',
      })
        .select('_id')
        .lean();
      for (const doc of foundProducts) {
        publishedIds.add(String(doc._id));
      }
      if (validLivingRoomId && !publishedIds.has(validLivingRoomId)) {
        validLivingRoomId = null;
      }
      for (const [idx, bay] of dedupedByBay.entries()) {
        if (bay.productId && !publishedIds.has(bay.productId)) {
          if (!bay.customImageUrl && !bay.customTitle && !bay.customPrice) {
            dedupedByBay.delete(idx);
          } else {
            bay.productId = null;
          }
        }
      }
    }

    const sanitizedValue = {
      livingRoomProductId: validLivingRoomId,
      bays: Array.from(dedupedByBay.values()).sort((a, b) => a.bayIndex - b.bayIndex),
    };

    await Setting.findOneAndUpdate(
      { key: 'luxury_gallery_curation' },
      {
        $set: {
          value: sanitizedValue,
          group: 'general',
          description: 'Curated 3D Living Room & Luxury Art Gallery bay artwork assignments',
          updatedBy: req.user!._id,
        },
      },
      { upsert: true, new: true }
    );

    invalidateCacheByPrefix('homepage:');
    invalidateCacheByPrefix('settings:');

    await recordAuditLog({
      actor: req.user!._id,
      actorRole: req.user!.role,
      action: 'GALLERY_CURATION_UPDATED',
      resourceType: 'Setting',
      afterSnapshot: {
        livingRoomProductId: sanitizedValue.livingRoomProductId,
        customBayCount: sanitizedValue.bays.length,
      },
      ipAddress: req.ip,
    });

    return sendSuccess(res, sanitizedValue, '3D Luxury Gallery curation saved');
  })
);

// HOMEPAGE MANAGEMENT
router.get(
  '/homepage',
  requirePermission('homepage:read'),
  asyncHandler(async (_req, res) => {
    const sections = await HomepageSection.find().sort({ displayOrder: 1 }).lean();
    return sendSuccess(res, sections);
  })
);

router.post(
  '/homepage',
  requirePermission('homepage:write'),
  validateRequest({ body: homepageSectionSchema }),
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const section = await HomepageSection.create({
      ...req.body,
      updatedBy: req.user!._id,
    });
    invalidateCacheByPrefix('homepage:');
    return sendSuccess(res, section, 'Homepage section created', 201);
  })
);

router.patch(
  '/homepage/:id',
  requirePermission('homepage:write'),
  validateRequest({ body: homepageSectionSchema.partial() }),
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const section = await HomepageSection.findByIdAndUpdate(
      req.params.id,
      { $set: { ...req.body, updatedBy: req.user!._id } },
      { new: true }
    );
    if (!section) throw new AppError('Homepage section not found', 404, 'SECTION_NOT_FOUND');
    invalidateCacheByPrefix('homepage:');
    return sendSuccess(res, section, 'Homepage section updated');
  })
);

router.delete(
  '/homepage/:id',
  requirePermission('homepage:write'),
  asyncHandler(async (req, res) => {
    await HomepageSection.findByIdAndDelete(req.params.id);
    invalidateCacheByPrefix('homepage:');
    return sendSuccess(res, null, 'Homepage section deleted');
  })
);

// INQUIRIES
const inquiryStatusSchema = z.object({
  status: z.enum(['new', 'in_progress', 'resolved']).default('resolved'),
});

router.get(
  '/inquiries',
  requirePermission('customers:read'),
  asyncHandler(async (_req, res) => {
    const list = await ContactInquiry.find().sort({ createdAt: -1 }).limit(100).lean();
    return sendSuccess(res, list);
  })
);

router.patch(
  '/inquiries/:id',
  requirePermission('customers:write'),
  validateRequest({ body: inquiryStatusSchema }),
  asyncHandler(async (req, res) => {
    const updated = await ContactInquiry.findByIdAndUpdate(
      req.params.id,
      { $set: { status: req.body.status } },
      { new: true }
    );
    if (!updated) throw new AppError('Inquiry not found', 404, 'INQUIRY_NOT_FOUND');
    return sendSuccess(res, updated, 'Inquiry status updated');
  })
);

// REPORTS & CSV/EXCEL EXPORTS
const REPORT_TYPES = [
  'sales',
  'orders',
  'revenue',
  'products',
  'inventory',
  'customers',
  'payments',
  'refunds',
  'auctions',
] as const;

const buildCreatedAtMatch = (startDateRaw?: unknown, endDateRaw?: unknown) => {
  const start = startDateRaw ? new Date(String(startDateRaw)) : null;
  const end = endDateRaw ? new Date(String(endDateRaw)) : null;
  const createdAt: Record<string, Date> = {};
  if (start && !Number.isNaN(start.getTime())) {
    createdAt.$gte = start;
  }
  if (end && !Number.isNaN(end.getTime())) {
    const inclusiveEnd = new Date(end);
    if (String(endDateRaw).length <= 10) {
      inclusiveEnd.setUTCHours(23, 59, 59, 999);
    }
    createdAt.$lte = inclusiveEnd;
  }
  return Object.keys(createdAt).length > 0 ? { createdAt } : {};
};

const buildReportDataset = async (
  type: string,
  range?: { startDate?: unknown; endDate?: unknown }
): Promise<{ columns: string[]; rows: Array<Record<string, unknown>> }> => {
  const dateFilter = buildCreatedAtMatch(range?.startDate, range?.endDate);

  switch (type) {
    case 'sales':
    case 'orders':
    case 'revenue': {
      const orders = await Order.find(dateFilter)
        .select('orderNumber createdAt user guestEmail orderType paymentMethod paymentStatus fulfillmentStatus pricing')
        .populate('user', 'name email')
        .sort({ createdAt: -1 })
        .limit(5000)
        .lean();
      return {
        columns: [
          'OrderNumber',
          'Date',
          'Customer',
          'OrderType',
          'PaymentMethod',
          'PaymentStatus',
          'FulfillmentStatus',
          'Subtotal',
          'Discount',
          'Shipping',
          'Tax',
          'GrandTotal',
        ],
        rows: orders.map((o) => ({
          OrderNumber: o.orderNumber,
          Date: new Date(o.createdAt).toISOString().slice(0, 10),
          Customer: (o.user as { email?: string } | null)?.email || o.guestEmail || 'Guest',
          OrderType: o.orderType,
          PaymentMethod: o.paymentMethod,
          PaymentStatus: o.paymentStatus,
          FulfillmentStatus: o.fulfillmentStatus,
          Subtotal: o.pricing.subtotal,
          Discount: o.pricing.discountTotal,
          Shipping: o.pricing.shippingFee,
          Tax: o.pricing.taxTotal,
          GrandTotal: o.pricing.grandTotal,
        })),
      };
    }
    case 'products':
    case 'inventory': {
      const canvasCategoryIds = await getCanvasCategoryIds();
      const products = await Product.find(
        canvasProductFilter({ status: { $ne: 'archived' } }, canvasCategoryIds)
      )
        .select('title category variants status')
        .populate('category', 'name')
        .limit(2000)
        .lean();
      const rows: Array<Record<string, unknown>> = [];
      for (const p of products) {
        for (const v of p.variants) {
          const threshold = v.lowStockThreshold ?? 5;
          rows.push({
            Product: p.title,
            Category: (p.category as { name?: string } | null)?.name || '',
            SKU: v.sku,
            Variant: v.label,
            Price: v.discountPrice ?? v.price,
            AvailableStock: v.availableStock,
            ReservedStock: v.reservedStock,
            SoldStock: v.soldStock,
            StockStatus: v.availableStock <= threshold ? 'Low Stock' : 'Healthy',
            Status: p.status,
          });
        }
      }
      if (type === 'inventory') {
        rows.sort((a, b) => Number(a.AvailableStock) - Number(b.AvailableStock));
      }
      return {
        columns: [
          'Product',
          'Category',
          'SKU',
          'Variant',
          'Price',
          'AvailableStock',
          'ReservedStock',
          'SoldStock',
          'StockStatus',
          'Status',
        ],
        rows,
      };
    }
    case 'customers': {
      const users = await User.find({ role: 'customer', ...dateFilter })
        .select('name email mobile accountStatus emailVerified createdAt')
        .sort({ createdAt: -1 })
        .limit(5000)
        .lean();
      return {
        columns: ['Name', 'Email', 'Mobile', 'Status', 'Verified', 'JoinedAt'],
        rows: users.map((u) => ({
          Name: u.name,
          Email: u.email,
          Mobile: u.mobile,
          Status: u.accountStatus,
          Verified: u.emailVerified ? 'Yes' : 'No',
          JoinedAt: new Date(u.createdAt).toISOString().slice(0, 10),
        })),
      };
    }
    case 'payments':
    case 'refunds': {
      const filter = {
        ...dateFilter,
        ...(type === 'refunds'
          ? { status: { $in: ['refunded', 'partially_refunded'] } }
          : {}),
      };
      const payments = await Payment.find(filter)
        .select('order user gateway paymentSubMethod paymentMethod upiReferenceNumber amount status gatewayPaymentId createdAt refundDetails')
        .populate('order', 'orderNumber guestEmail')
        .populate('user', 'name email')
        .sort({ createdAt: -1 })
        .limit(5000)
        .lean();
      const baseCols = [
        'PaymentID',
        'OrderNumber',
        'Customer',
        'Gateway',
        'Method',
        'UPI_Ref',
        'Amount',
        'Status',
        'GatewayPaymentID',
        'Date',
      ];
      const columns =
        type === 'refunds' ? [...baseCols, 'RefundAmount', 'RefundReason'] : baseCols;
      return {
        columns,
        rows: payments.map((p) => {
          const orderObj = p.order as { orderNumber?: string; guestEmail?: string } | null;
          const userObj = p.user as { email?: string } | null;
          const row: Record<string, unknown> = {
            PaymentID: String(p._id),
            OrderNumber: orderObj?.orderNumber || '',
            Customer: userObj?.email || orderObj?.guestEmail || 'Guest',
            Gateway: p.gateway,
            Method: p.paymentSubMethod || p.paymentMethod || '',
            UPI_Ref: p.upiReferenceNumber || '',
            Amount: p.amount,
            Status: p.status,
            GatewayPaymentID: p.gatewayPaymentId || '',
            Date: new Date(p.createdAt).toISOString().slice(0, 10),
          };
          if (type === 'refunds') {
            row.RefundAmount = p.refundDetails?.amount ?? p.amount;
            row.RefundReason = p.refundDetails?.reason || 'Refunded';
          }
          return row;
        }),
      };
    }
    case 'auctions': {
      const auctions = await Auction.find(dateFilter)
        .select('title status startingBid currentHighestBid totalBids winner paymentStatus endTime')
        .populate('winner', 'name email')
        .sort({ createdAt: -1 })
        .limit(1000)
        .lean();
      return {
        columns: [
          'Title',
          'Status',
          'StartingBid',
          'HighestBid',
          'TotalBids',
          'Winner',
          'PaymentStatus',
          'EndTime',
        ],
        rows: auctions.map((a) => ({
          Title: a.title,
          Status: a.status,
          StartingBid: a.startingBid,
          HighestBid: a.currentHighestBid,
          TotalBids: a.totalBidsCount,
          Winner: (a.winner as { email?: string } | null)?.email || 'None',
          PaymentStatus: a.paymentStatus,
          EndTime: new Date(a.endTime).toISOString(),
        })),
      };
    }
    default:
      return buildReportDataset('sales', range);
  }
};

router.get(
  '/reports',
  requirePermission('reports:read'),
  asyncHandler(async (req, res) => {
    const type = String(req.query.type || 'sales');
    const dataset = await buildReportDataset(type, {
      startDate: req.query.startDate,
      endDate: req.query.endDate,
    });
    return sendSuccess(res, {
      type,
      rowCount: dataset.rows.length,
      ...dataset,
    });
  })
);

router.get(
  '/reports/export',
  requirePermission('reports:read'),
  asyncHandler(async (req, res) => {
    const type = String(req.query.type || 'sales');
    const format = String(req.query.format || 'csv').toLowerCase();
    const dataset = await buildReportDataset(type, {
      startDate: req.query.startDate,
      endDate: req.query.endDate,
    });

    if (format === 'xlsx' || format === 'excel') {
      const workbook = createReportWorkbook(type, dataset);

      res.setHeader(
        'Content-Type',
        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
      );
      res.setHeader(
        'Content-Disposition',
        `attachment; filename="story-art-${type}-report.xlsx"`
      );
      await workbook.xlsx.write(res);
      res.end();
      return;
    }

    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="story-art-${type}-report.csv"`);
    res.send(toReportCsv(dataset));
  })
);

const reportEmailBodySchema = z.object({
  recipientEmail: z.string().trim().email('Provide a valid recipient email address').optional(),
});

router.post(
  '/reports/email',
  requirePermission('reports:read'),
  validateRequest({ body: reportEmailBodySchema }),
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const type = String(req.query.type || 'sales');
    const format = String(req.query.format || 'xlsx').toLowerCase();
    if (!REPORT_TYPES.includes(type as (typeof REPORT_TYPES)[number])) {
      throw new AppError('Unsupported report type', 400, 'INVALID_REPORT_TYPE');
    }
    if (format !== 'csv' && format !== 'xlsx') {
      throw new AppError('Report format must be csv or xlsx', 400, 'INVALID_REPORT_FORMAT');
    }

    const recipient = String(req.body?.recipientEmail || req.user?.email || '').trim();
    if (!recipient) {
      throw new AppError('Provide a recipient email address', 400, 'RECIPIENT_EMAIL_REQUIRED');
    }
    const dataset = await buildReportDataset(type, {
      startDate: req.query.startDate,
      endDate: req.query.endDate,
    });
    const filename = `story-art-${type}-report.${format}`;
    const contentType =
      format === 'xlsx'
        ? 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
        : 'text/csv; charset=utf-8';
    const content =
      format === 'xlsx'
        ? Buffer.from(await createReportWorkbook(type, dataset).xlsx.writeBuffer())
        : Buffer.from(toReportCsv(dataset), 'utf8');

    const result = await sendEmail({
      to: recipient,
      subject: `STORY ART ${type} report (${dataset.rows.length} rows)`,
      html: wrapStoryArtEmail(
        'Your report is ready',
        `<p>The <strong>${escapeHtml(type)}</strong> report (${dataset.rows.length} record${
          dataset.rows.length === 1 ? '' : 's'
        }) is attached as ${escapeHtml(format.toUpperCase())}.</p>`
      ),
      text: `The STORY ART ${type} report (${dataset.rows.length} rows) is attached as ${format.toUpperCase()}.`,
      attachments: [{ filename, content, contentType }],
    });

    if (result.status !== 'sent') {
      throw new AppError(
        result.reason || 'Report email could not be delivered',
        result.status === 'skipped' ? 503 : 502,
        result.status === 'skipped' ? 'EMAIL_NOT_CONFIGURED' : 'EMAIL_DELIVERY_FAILED'
      );
    }

    return sendSuccess(
      res,
      { recipient, filename, rowCount: dataset.rows.length },
      'Report emailed successfully'
    );
  })
);

export default router;
