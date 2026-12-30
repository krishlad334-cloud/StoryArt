import crypto from 'crypto';
import { Router } from 'express';
import { z } from 'zod';
import { integrationStatus } from '../../config/env';
import { AuthenticatedRequest, requireAdmin, requirePermission } from '../../middlewares/auth';
import { validateRequest } from '../../middlewares/validateRequest';
import { Auction } from '../../models/Auction';
import { AuditLog } from '../../models/AuditLog';
import { Category } from '../../models/Category';
import { ContactInquiry } from '../../models/Engagement';
import { MediaAsset } from '../../models/MediaAsset';
import { Types } from 'mongoose';
import { Order } from '../../models/Order';
import { Product } from '../../models/Product';
import { Setting } from '../../models/Setting';
import { User } from '../../models/User';
import { recordAuditLog } from '../../services/auditService';
import {
  invalidatePricingConfigCache,
  isValidIndianGstin,
} from '../../services/pricingService';
import { AppError } from '../../utils/AppError';
import { sendSuccess } from '../../utils/apiResponse';
import { asyncHandler } from '../../utils/asyncHandler';
import { canvasProductFilter, getCanvasCategoryIds } from '../../utils/canvasCatalog';
import { getOrSetCache, invalidateCacheByPrefix } from '../../utils/memoryCache';
import { hashToken, setAuthCookies, signAccessToken, signRefreshToken } from '../../utils/jwt';
import { hashPassword, verifyPassword } from '../../utils/password';
import { serializeUser } from '../auth/auth.routes';

const router = Router();
router.use(requireAdmin);

const createStaffSchema = z.object({
  name: z.string().trim().min(2).max(100),
  email: z.string().trim().email().toLowerCase(),
  mobile: z.string().trim().min(8).max(20),
  password: z.string().min(8).max(128),
  role: z.enum(['super_admin', 'product_manager', 'order_manager', 'inventory_manager']),
});

const updateAdminCredentialsSchema = z
  .object({
    currentPassword: z.string().min(1, 'Current password is required'),
    name: z.string().trim().min(2).max(100).optional(),
    email: z.string().trim().email().toLowerCase().optional(),
    username: z
      .string()
      .trim()
      .toLowerCase()
      .regex(/^[a-z0-9._-]+$/, 'Login ID may only contain letters, numbers, dots, underscores, or hyphens')
      .min(3)
      .max(32)
      .optional(),
    newPassword: z.string().min(8).max(128).optional(),
  })
  .refine(
    (val) => Boolean(val.name || val.email || val.username || val.newPassword),
    { message: 'Provide at least one credential field to update' }
  );

router.get(
  '/dashboard',
  requirePermission('dashboard:read'),
  asyncHandler(async (req, res) => {
    const range = String(req.query.range || '30d');
    const customStart = req.query.startDate ? new Date(String(req.query.startDate)) : null;
    const customEnd = req.query.endDate ? new Date(String(req.query.endDate)) : null;

    let startDate = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
    let endDate = new Date();

    if (range === 'daily') {
      startDate = new Date(Date.now() - 24 * 60 * 60 * 1000);
    } else if (range === 'weekly') {
      startDate = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
    } else if (range === 'monthly') {
      startDate = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
    } else if (range === 'custom' && customStart && !Number.isNaN(customStart.getTime())) {
      startDate = customStart;
      if (customEnd && !Number.isNaN(customEnd.getTime())) {
        endDate = customEnd;
      }
    }

    const dateMatch = { createdAt: { $gte: startDate, $lte: endDate } };
    const isCustomRange = range === 'custom' && Boolean(customStart || customEnd);
    const cacheKey = `admin:dashboard:${range}:${startDate.toISOString().slice(0, 10)}`;

    const computeDashboard = async () => {
      const canvasCategoryIds = await getCanvasCategoryIds();
      const publishedCanvasFilter = canvasProductFilter(
        { status: 'published' },
        canvasCategoryIds
      );
      const activeCanvasFilter = canvasProductFilter(
        { status: { $ne: 'archived' } },
        canvasCategoryIds
      );

      const [
        orderDashboardFacet,
        totalCustomers,
        productDashboardFacet,
        auctionSummaryAgg,
        pendingInquiries,
        mediaUsageAgg,
        recentOrders,
        recentCustomers,
        bestsellers,
        categoryPerformanceRaw,
      ] = await Promise.all([
        Order.aggregate([
          { $match: dateMatch },
          {
            $facet: {
              summary: [
                {
                  $group: {
                    _id: null,
                    totalOrders: { $sum: 1 },
                    pendingOrders: {
                      $sum: {
                        $cond: [
                          {
                            $in: [
                              '$fulfillmentStatus',
                              ['order_placed', 'payment_confirmed', 'processing', 'packed'],
                            ],
                          },
                          1,
                          0,
                        ],
                      },
                    },
                    completedOrders: {
                      $sum: { $cond: [{ $eq: ['$fulfillmentStatus', 'delivered'] }, 1, 0] },
                    },
                    totalRevenue: {
                      $sum: { $cond: [{ $eq: ['$paymentStatus', 'paid'] }, '$pricing.grandTotal', 0] },
                    },
                    auctionRevenue: {
                      $sum: {
                        $cond: [
                          {
                            $and: [
                              { $eq: ['$orderType', 'auction'] },
                              { $eq: ['$paymentStatus', 'paid'] },
                            ],
                          },
                          '$pricing.grandTotal',
                          0,
                        ],
                      },
                    },
                  },
                },
              ],
              salesChart: [
                { $match: { fulfillmentStatus: { $nin: ['cancelled', 'returned', 'refunded'] } } },
                {
                  $group: {
                    _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt' } },
                    orders: { $sum: 1 },
                    revenue: {
                      $sum: {
                        $cond: [{ $eq: ['$paymentStatus', 'paid'] }, '$pricing.grandTotal', 0],
                      },
                    },
                  },
                },
                { $sort: { _id: 1 } },
              ],
            },
          },
        ]),
        User.countDocuments({ role: 'customer' }),
        Product.aggregate([
          { $match: activeCanvasFilter },
          {
            $facet: {
              counts: [
                {
                  $group: {
                    _id: null,
                    totalProducts: { $sum: 1 },
                    activeProducts: {
                      $sum: { $cond: [{ $eq: ['$status', 'published'] }, 1, 0] },
                    },
                  },
                },
              ],
              lowStock: [
                { $unwind: '$variants' },
                {
                  $match: {
                    'variants.isActive': true,
                    $expr: { $lte: ['$variants.availableStock', '$variants.lowStockThreshold'] },
                  },
                },
                { $group: { _id: '$_id' } },
                { $count: 'total' },
              ],
            },
          },
        ]),
        Auction.aggregate([
          {
            $group: {
              _id: null,
              activeAuctions: { $sum: { $cond: [{ $eq: ['$status', 'live'] }, 1, 0] } },
              completedAuctions: { $sum: { $cond: [{ $eq: ['$status', 'completed'] }, 1, 0] } },
            },
          },
        ]),
        ContactInquiry.countDocuments({ status: { $in: ['new', 'in_progress'] } }),
        MediaAsset.aggregate([
          { $group: { _id: null, count: { $sum: 1 }, totalBytes: { $sum: '$sizeBytes' } } },
        ]),
        Order.find().populate('user', 'name email').sort({ createdAt: -1 }).limit(8).lean(),
        User.find({ role: 'customer' })
          .select('name email mobile accountStatus createdAt')
          .sort({ createdAt: -1 })
          .limit(6)
          .lean(),
        Order.aggregate([
          {
            $match: {
              ...dateMatch,
              fulfillmentStatus: { $nin: ['cancelled', 'returned', 'refunded'] },
            },
          },
          { $unwind: '$items' },
          {
            $group: {
              _id: '$items.product',
              title: { $first: '$items.title' },
              soldCount: { $sum: '$items.quantity' },
              revenue: { $sum: '$items.lineTotal' },
            },
          },
          { $sort: { soldCount: -1, revenue: -1 } },
          { $limit: 5 },
        ]),
        Order.aggregate([
          {
            $match: {
              ...dateMatch,
              fulfillmentStatus: { $nin: ['cancelled', 'returned', 'refunded'] },
            },
          },
          { $unwind: '$items' },
          {
            $lookup: {
              from: 'products',
              localField: 'items.product',
              foreignField: '_id',
              as: 'prod',
            },
          },
          { $unwind: { path: '$prod', preserveNullAndEmptyArrays: true } },
          {
            $group: {
              _id: '$prod.category',
              units: { $sum: '$items.quantity' },
              revenue: { $sum: '$items.lineTotal' },
            },
          },
          { $sort: { revenue: -1 } },
          { $limit: 6 },
        ]),
      ]);

      const categoryIds = categoryPerformanceRaw.map((c) => c._id).filter(Boolean);
      const categories = categoryIds.length
        ? await Category.find({ _id: { $in: categoryIds } }).select('name').lean()
        : [];
      const catNameMap = new Map(categories.map((c) => [String(c._id), c.name]));

      const categoryPerformance = categoryPerformanceRaw.map((c) => ({
        categoryName: c._id ? catNameMap.get(String(c._id)) || 'Curated Art' : 'Auction / Custom',
        units: c.units,
        revenue: c.revenue,
      }));

      const bestsellerRows = bestsellers as Array<{
        _id: Types.ObjectId | string | null;
        title?: string;
        soldCount: number;
        revenue: number;
      }>;
      const bestsellerIds = bestsellerRows.map((b) => b._id).filter(Boolean);
      const bestsellerProducts = bestsellerIds.length
        ? await Product.find({ _id: { $in: bestsellerIds } })
            .select('title basePrice discountPrice')
            .lean()
        : [];
      const prodById = new Map(bestsellerProducts.map((p) => [String(p._id), p]));

      const hydratedBestsellers = bestsellerRows.map((row) => {
        const matched = row._id ? prodById.get(String(row._id)) : undefined;
        return {
          _id: row._id ? String(row._id) : row.title || 'item',
          title: matched?.title || row.title || 'Canvas Artwork',
          soldCount: row.soldCount || 0,
          basePrice: matched?.basePrice ?? Math.round((row.revenue || 0) / Math.max(1, row.soldCount || 1)),
          discountPrice: matched?.discountPrice,
        };
      });

      const orderSummary = orderDashboardFacet[0]?.summary?.[0] || {};
      const salesChartRaw = orderDashboardFacet[0]?.salesChart || [];
      const productCounts = productDashboardFacet[0]?.counts?.[0] || {};
      const totalProducts = productCounts.totalProducts || 0;
      const activeProducts = productCounts.activeProducts || 0;
      const lowStockProducts = productDashboardFacet[0]?.lowStock?.[0]?.total || 0;
      const auctionSummary = auctionSummaryAgg[0] || {};

      return {
        metrics: {
          totalRevenue: orderSummary.totalRevenue || 0,
          auctionRevenue: orderSummary.auctionRevenue || 0,
          totalOrders: orderSummary.totalOrders || 0,
          pendingOrders: orderSummary.pendingOrders || 0,
          completedOrders: orderSummary.completedOrders || 0,
          totalCustomers,
          totalProducts,
          activeProducts,
          lowStockProducts,
          activeAuctions: auctionSummary.activeAuctions || 0,
          completedAuctions: auctionSummary.completedAuctions || 0,
          pendingInquiries,
          mediaAssetsCount: mediaUsageAgg[0]?.count || 0,
          mediaStorageUsedBytes: mediaUsageAgg[0]?.totalBytes || 0,
        },
        recentOrders,
        recentCustomers,
        bestsellers: hydratedBestsellers,
        salesChart: salesChartRaw.map((d: { _id: string; orders: number; revenue: number }) => ({
          date: d._id,
          orders: d.orders,
          revenue: d.revenue,
        })),
        categoryPerformance,
        integrations: integrationStatus,
      };
    };

    const payload = await computeDashboard();
    return sendSuccess(res, payload);
  })
);

router.get(
  '/audit-logs',
  requirePermission('audit_logs:read'),
  asyncHandler(async (req, res) => {
    const page = Math.max(1, Number(req.query.page || 1));
    const limit = Math.min(100, Number(req.query.limit || 25));

    const [logs, total] = await Promise.all([
      AuditLog.find()
        .populate('actor', 'name email role')
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),
      AuditLog.countDocuments(),
    ]);

    return sendSuccess(res, logs, 'Audit logs fetched', 200, {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit),
    });
  })
);

router.get(
  '/settings',
  requirePermission('settings:read'),
  asyncHandler(async (_req, res) => {
    const settings = await Setting.find().sort({ group: 1, key: 1 }).lean();
    return sendSuccess(res, { settings, integrationStatus });
  })
);

router.patch(
  '/settings',
  requirePermission('settings:write'),
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const updates = Array.isArray(req.body?.settings) ? req.body.settings : [];
    for (const item of updates) {
      if (!item.key) continue;
      let normalizedValue = item.value;
      if (item.key === 'studio_gstin') {
        const cleanedGstin = String(item.value ?? '').trim().toUpperCase();
        if (cleanedGstin && !isValidIndianGstin(cleanedGstin)) {
          throw new AppError(
            'Invalid Indian GSTIN format (15 characters, e.g. 24AABCS1429B1Z5)',
            400,
            'INVALID_GSTIN'
          );
        }
        normalizedValue = cleanedGstin;
      } else if (item.key === 'whatsapp_number') {
        normalizedValue = String(item.value ?? '').replace(/[^0-9]/g, '').slice(0, 15);
      }
      await Setting.findOneAndUpdate(
        { key: item.key },
        {
          $set: {
            value: normalizedValue,
            group: item.group || 'general',
            description: item.description,
            updatedBy: req.user!._id,
          },
        },
        { upsert: true, new: true }
      );
    }

    invalidatePricingConfigCache();
    invalidateCacheByPrefix('settings:');
    invalidateCacheByPrefix('homepage:');

    await recordAuditLog({
      actor: req.user!._id,
      actorRole: req.user!.role,
      action: 'SETTINGS_UPDATED',
      resourceType: 'Setting',
      afterSnapshot: { count: updates.length },
      ipAddress: req.ip,
    });

    const settings = await Setting.find().sort({ group: 1, key: 1 }).lean();
    return sendSuccess(res, settings, 'Settings saved');
  })
);

router.get(
  '/roles',
  requirePermission('roles:manage'),
  asyncHandler(async (_req, res) => {
    const staff = await User.find({ role: { $ne: 'customer' } })
      .select('name email mobile role accountStatus lastLoginAt createdAt')
      .sort({ createdAt: -1 })
      .lean();
    return sendSuccess(res, staff);
  })
);

router.post(
  '/staff',
  requirePermission('roles:manage'),
  validateRequest({ body: createStaffSchema }),
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const exists = await User.findOne({ email: req.body.email });
    if (exists) throw new AppError('Email already registered', 409, 'EMAIL_EXISTS');

    const passwordHash = await hashPassword(req.body.password);
    const staff = await User.create({
      name: req.body.name,
      email: req.body.email,
      mobile: req.body.mobile,
      passwordHash,
      role: req.body.role,
      emailVerified: true,
    });

    await recordAuditLog({
      actor: req.user!._id,
      actorRole: req.user!.role,
      action: 'STAFF_CREATED',
      resourceType: 'User',
      resourceId: String(staff._id),
      afterSnapshot: { email: staff.email, role: staff.role },
      ipAddress: req.ip,
    });

    return sendSuccess(
      res,
      {
        _id: staff._id,
        name: staff.name,
        email: staff.email,
        role: staff.role,
      },
      'Admin staff member created',
      201
    );
  })
);

router.patch(
  '/roles/:userId',
  requirePermission('roles:manage'),
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const role = String(req.body?.role || '');
    const allowed = ['customer', 'super_admin', 'product_manager', 'order_manager', 'inventory_manager'];
    if (!allowed.includes(role)) {
      throw new AppError('Invalid role specified', 400, 'INVALID_ROLE');
    }

    if (String(req.user!._id) === req.params.userId && role !== 'super_admin') {
      throw new AppError('You cannot downgrade your own Super Admin role', 400, 'SELF_ROLE_LOCK');
    }

    const user = await User.findById(req.params.userId);
    if (!user) throw new AppError('User not found', 404, 'USER_NOT_FOUND');

    const previousRole = user.role;
    user.role = role as typeof user.role;
    await user.save();

    await recordAuditLog({
      actor: req.user!._id,
      actorRole: req.user!.role,
      action: 'ROLE_UPDATED',
      resourceType: 'User',
      resourceId: String(user._id),
      beforeSnapshot: { role: previousRole },
      afterSnapshot: { role: user.role },
      ipAddress: req.ip,
    });

    return sendSuccess(res, { _id: user._id, role: user.role }, 'Role updated');
  })
);

router.patch(
  '/account/credentials',
  requireAdmin,
  validateRequest({ body: updateAdminCredentialsSchema }),
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const admin = await User.findById(req.user!._id);
    if (!admin) throw new AppError('Administrator account not found', 404, 'USER_NOT_FOUND');

    const { valid: matches } = await verifyPassword(req.body.currentPassword, admin.passwordHash);
    if (!matches) {
      throw new AppError('Current password is incorrect', 400, 'WRONG_PASSWORD');
    }

    const beforeSnapshot = {
      name: admin.name,
      email: admin.email,
      username: admin.username,
    };

    if (req.body.email && req.body.email !== admin.email) {
      const emailOwner = await User.findOne({ email: req.body.email, _id: { $ne: admin._id } });
      if (emailOwner) {
        throw new AppError('Another account already uses that email address', 409, 'EMAIL_EXISTS');
      }
      admin.email = req.body.email;
      admin.emailVerified = true;
    }

    if (req.body.username && req.body.username !== admin.username) {
      const usernameOwner = await User.findOne({
        username: req.body.username,
        _id: { $ne: admin._id },
      });
      if (usernameOwner) {
        throw new AppError('Another account already uses that login ID', 409, 'USERNAME_EXISTS');
      }
      admin.username = req.body.username;
    }

    if (req.body.name) {
      admin.name = req.body.name;
    }

    if (req.body.newPassword) {
      admin.passwordHash = await hashPassword(req.body.newPassword);
    }

    const familyId = crypto.randomUUID();
    const accessToken = signAccessToken({ userId: String(admin._id), role: admin.role });
    const refreshToken = signRefreshToken({
      userId: String(admin._id),
      role: admin.role,
      sessionId: familyId,
    });

    admin.refreshTokens = [
      {
        tokenHash: hashToken(refreshToken),
        familyId,
        expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
        createdAt: new Date(),
      },
    ];

    await admin.save();
    setAuthCookies(res, accessToken, refreshToken, req);

    await recordAuditLog({
      actor: admin._id,
      actorRole: admin.role,
      action: 'ADMIN_CREDENTIALS_UPDATED',
      resourceType: 'User',
      resourceId: String(admin._id),
      beforeSnapshot,
      afterSnapshot: {
        name: admin.name,
        email: admin.email,
        username: admin.username,
        passwordChanged: Boolean(req.body.newPassword),
      },
      ipAddress: req.ip,
    });

    return sendSuccess(
      res,
      {
        user: serializeUser(admin),
        accessToken,
        refreshToken,
      },
      'Administrator credentials updated successfully'
    );
  })
);

export default router;
