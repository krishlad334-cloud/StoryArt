import { Router } from 'express';
import { z } from 'zod';
import { AuthenticatedRequest, requireAdmin, requirePermission } from '../../middlewares/auth';
import { validateRequest } from '../../middlewares/validateRequest';
import { Auction } from '../../models/Auction';
import { Bid } from '../../models/Bid';
import { Product } from '../../models/Product';
import { getAuctionParticipants, getMinimumNextBid } from '../../services/auctionService';
import { recordAuditLog } from '../../services/auditService';
import { dispatchNotification } from '../../services/notificationService';
import { emitToAuction } from '../../sockets';
import { AppError } from '../../utils/AppError';
import { sendSuccess } from '../../utils/apiResponse';
import { asyncHandler } from '../../utils/asyncHandler';
import { canvasProductFilter, getCanvasCategoryIds } from '../../utils/canvasCatalog';
import { slugify } from '../../utils/sanitize';

const router = Router();
router.use(requireAdmin);

const auctionSchema = z.object({
  productId: z.string().regex(/^[0-9a-f]{24}$/i),
  title: z.string().trim().min(3).max(180),
  description: z.string().trim().min(10),
  artworkDetails: z
    .object({
      artist: z.string().trim().max(120).optional(),
      medium: z.string().trim().max(120).optional(),
      dimensions: z.string().trim().max(120).optional(),
      yearCreated: z.string().trim().max(30).optional(),
      editionInfo: z.string().trim().max(180).optional(),
      frameIncluded: z.string().trim().max(180).optional(),
    })
    .optional(),
  galleryImages: z.array(z.string()).default([]),
  startingBid: z.number().positive(),
  reservePrice: z.number().nonnegative().nullable().optional(),
  minimumIncrement: z.number().min(100).default(500),
  startTime: z.coerce.date(),
  endTime: z.coerce.date().optional(),
  durationDays: z.number().int().min(1).max(30).default(7),
  antiSnipingEnabled: z.boolean().default(true),
  antiSnipingExtensionSeconds: z.number().int().min(30).max(600).default(120),
  terms: z.string().optional(),
  publishImmediately: z.boolean().default(false),
});

router.get(
  '/auctions/canvas-products',
  requirePermission('auctions:write'),
  asyncHandler(async (_req, res) => {
    const products = await Product.find(
      canvasProductFilter({ status: 'published' }, await getCanvasCategoryIds())
    )
      .select(
        'title slug description basePrice images sku availableSizes materials isLimitedEdition editionInfo'
      )
      .sort({ title: 1 })
      .limit(100)
      .lean();

    return sendSuccess(res, products);
  })
);

router.get(
  '/auctions',
  requirePermission('auctions:read'),
  asyncHandler(async (_req, res) => {
    const auctions = await Auction.find()
      .populate('currentHighestBidder', 'name email')
      .populate('winner', 'name email')
      .populate('product', 'title slug sku basePrice images availableSizes materials')
      .sort({ createdAt: -1 })
      .lean();

    return sendSuccess(
      res,
      auctions.map((a) => ({
        ...a,
        minimumNextBid: getMinimumNextBid(a),
      }))
    );
  })
);

router.post(
  '/auctions',
  requirePermission('auctions:write'),
  validateRequest({ body: auctionSchema }),
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const product = await Product.findOne(
      canvasProductFilter(
        { _id: req.body.productId, status: 'published' },
        await getCanvasCategoryIds()
      )
    )
      .select('basePrice images availableSizes materials isLimitedEdition editionInfo')
      .lean();

    if (!product) {
      throw new AppError(
        'Select a published physical canvas product for this auction',
        400,
        'INVALID_AUCTION_PRODUCT'
      );
    }

    const productImages = product.images.filter((image) => image.url);
    const mainImage = productImages.find((image) => image.isPrimary) || productImages[0];
    if (!mainImage) {
      throw new AppError(
        'The selected canvas product must have at least one image',
        400,
        'CANVAS_PRODUCT_IMAGE_REQUIRED'
      );
    }

    const start = new Date(req.body.startTime);
    const durationDays = req.body.durationDays || 7;
    const end = req.body.endTime
      ? new Date(req.body.endTime)
      : new Date(start.getTime() + durationDays * 24 * 60 * 60 * 1000);

    if (end <= start) {
      throw new AppError('Auction end time must be after start time', 400, 'INVALID_DATES');
    }

    const now = new Date();
    let status: 'draft' | 'scheduled' | 'live' = 'draft';
    if (req.body.publishImmediately) {
      status = start <= now ? 'live' : 'scheduled';
    }

    const slug = `${slugify(req.body.title)}-${Date.now().toString().slice(-4)}`;
    const auction = await Auction.create({
      ...req.body,
      product: product._id,
      mainImage: mainImage.url,
      galleryImages: productImages.map((image) => image.url),
      artworkDetails: {
        artist: req.body.artworkDetails?.artist || 'Story Art Atelier',
        medium: req.body.artworkDetails?.medium || product.materials[0] || 'Canvas',
        dimensions:
          req.body.artworkDetails?.dimensions ||
          product.availableSizes[0] ||
          '',
        yearCreated: req.body.artworkDetails?.yearCreated || '',
        editionInfo:
          req.body.artworkDetails?.editionInfo ||
          (product.isLimitedEdition ? product.editionInfo || 'Limited edition' : ''),
        frameIncluded:
          req.body.artworkDetails?.frameIncluded || 'As shown in product details',
      },
      slug,
      startTime: start,
      endTime: end,
      durationDays,
      status,
      createdBy: req.user!._id,
    });

    await recordAuditLog({
      actor: req.user!._id,
      actorRole: req.user!.role,
      action: 'AUCTION_CREATED',
      resourceType: 'Auction',
      resourceId: String(auction._id),
      afterSnapshot: { title: auction.title, status: auction.status },
      ipAddress: req.ip,
    });

    return sendSuccess(res, auction, 'Auction created', 201);
  })
);

router.patch(
  '/auctions/:id',
  requirePermission('auctions:write'),
  validateRequest({ body: auctionSchema.partial() }),
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const auction = await Auction.findById(req.params.id);
    if (!auction) throw new AppError('Auction not found', 404, 'AUCTION_NOT_FOUND');

    if (auction.totalBidsCount > 0) {
      throw new AppError(
        'Critical auction terms cannot be edited after bidding has started. Cancel and republish if changes are mandatory.',
        400,
        'AUCTION_LOCKED_AFTER_BIDS'
      );
    }

    Object.assign(auction, req.body);
    if (req.body.startTime) auction.startTime = new Date(req.body.startTime);
    if (req.body.endTime) auction.endTime = new Date(req.body.endTime);
    await auction.save();

    return sendSuccess(res, auction, 'Auction updated');
  })
);

router.post(
  '/auctions/:id/publish',
  requirePermission('auctions:write'),
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const auction = await Auction.findById(req.params.id);
    if (!auction) throw new AppError('Auction not found', 404, 'AUCTION_NOT_FOUND');

    const now = new Date();
    auction.status = auction.startTime <= now ? 'live' : 'scheduled';
    await auction.save();

    await recordAuditLog({
      actor: req.user!._id,
      actorRole: req.user!.role,
      action: 'AUCTION_PUBLISHED',
      resourceType: 'Auction',
      resourceId: String(auction._id),
      afterSnapshot: { status: auction.status },
      ipAddress: req.ip,
    });

    return sendSuccess(res, auction, `Auction published (${auction.status})`);
  })
);

router.post(
  '/auctions/:id/cancel',
  requirePermission('auctions:write'),
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const reason = String(req.body?.reason || '').trim();
    if (reason.length < 5) {
      throw new AppError('Cancellation reason is required for audit trail', 400, 'REASON_REQUIRED');
    }

    const auction = await Auction.findById(req.params.id);
    if (!auction) throw new AppError('Auction not found', 404, 'AUCTION_NOT_FOUND');

    auction.status = 'cancelled';
    auction.cancellationReason = reason;
    await auction.save();

    await Bid.updateMany({ auction: auction._id }, { $set: { status: 'cancelled' } });

    emitToAuction(String(auction._id), 'auction:closed', {
      auctionId: String(auction._id),
      status: 'cancelled',
      reason,
    });

    const participantIds = await Bid.distinct('bidder', { auction: auction._id });
    for (const userId of participantIds) {
      await dispatchNotification({
        userId,
        type: 'auction_info',
        title: `Auction Cancelled — ${auction.title}`,
        message: `Gallery administration cancelled this auction: ${reason}`,
        link: `/auction`,
      });
    }

    await recordAuditLog({
      actor: req.user!._id,
      actorRole: req.user!.role,
      action: 'AUCTION_CANCELLED',
      resourceType: 'Auction',
      resourceId: String(auction._id),
      afterSnapshot: { reason },
      ipAddress: req.ip,
    });

    return sendSuccess(res, auction, 'Auction cancelled with participant notifications');
  })
);

router.get(
  '/auctions/:id/participants',
  requirePermission('auctions:read'),
  asyncHandler(async (req, res) => {
    const bids = await getAuctionParticipants(String(req.params.id));
    return sendSuccess(res, bids);
  })
);

router.post(
  '/auctions/:id/handle-nonpayment',
  requirePermission('auctions:write'),
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const action = String(req.body?.action || 'mark_unsold');
    const auction = await Auction.findById(req.params.id);
    if (!auction) throw new AppError('Auction not found', 404, 'AUCTION_NOT_FOUND');

    if (action === 'extend_deadline') {
      auction.paymentDeadline = new Date(Date.now() + 24 * 60 * 60 * 1000);
      auction.paymentStatus = 'pending';
    } else {
      auction.status = 'ended_unsold';
      auction.paymentStatus = 'expired';
    }
    await auction.save();

    await recordAuditLog({
      actor: req.user!._id,
      actorRole: req.user!.role,
      action: 'AUCTION_NONPAYMENT_HANDLED',
      resourceType: 'Auction',
      resourceId: String(auction._id),
      afterSnapshot: { action, status: auction.status },
      ipAddress: req.ip,
    });

    return sendSuccess(res, auction, 'Auction non-payment action applied');
  })
);

export default router;
