import { Router } from 'express';
import { z } from 'zod';
import { AuthenticatedRequest, requireAdmin, requirePermission } from '../../middlewares/auth';
import { validateRequest } from '../../middlewares/validateRequest';
import { Auction } from '../../models/Auction';
import { Bid } from '../../models/Bid';
import { getAuctionParticipants, getMinimumNextBid } from '../../services/auctionService';
import { recordAuditLog } from '../../services/auditService';
import { dispatchNotification } from '../../services/notificationService';
import { emitToAuction } from '../../sockets';
import { AppError } from '../../utils/AppError';
import { sendSuccess } from '../../utils/apiResponse';
import { asyncHandler } from '../../utils/asyncHandler';
import { slugify } from '../../utils/sanitize';

const router = Router();
router.use(requireAdmin);

const auctionSchema = z.object({
  title: z.string().trim().min(3).max(180),
  description: z.string().trim().min(10),
  artworkDetails: z
    .object({
      artist: z.string().default('Story Art Atelier'),
      medium: z.string().default('Oil on Belgian Linen'),
      dimensions: z.string().default('90 × 120 cm'),
      yearCreated: z.string().default('2026'),
      editionInfo: z.string().default('Original 1 of 1'),
      frameIncluded: z.string().default('Solid Hand-Rubbed Walnut Frame'),
    })
    .optional(),
  mainImage: z.string().min(1),
  galleryImages: z.array(z.string()).default([]),
  startingBid: z.number().positive(),
  reservePrice: z.number().nonnegative().nullable().optional(),
  minimumIncrement: z.number().min(100).default(500),
  startTime: z.string().or(z.date()),
  endTime: z.string().or(z.date()).optional(),
  durationDays: z.number().int().min(1).max(30).default(7),
  antiSnipingEnabled: z.boolean().default(true),
  antiSnipingExtensionSeconds: z.number().int().min(30).max(600).default(120),
  terms: z.string().optional(),
  publishImmediately: z.boolean().default(false),
});

router.get(
  '/auctions',
  requirePermission('auctions:read'),
  asyncHandler(async (_req, res) => {
    const auctions = await Auction.find()
      .populate('currentHighestBidder', 'name email')
      .populate('winner', 'name email')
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
