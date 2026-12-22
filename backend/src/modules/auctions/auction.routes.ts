import crypto from 'crypto';
import { Router } from 'express';
import { Types } from 'mongoose';
import { z } from 'zod';
import { env } from '../../config/env';
import { authenticate, AuthenticatedRequest, optionalAuth } from '../../middlewares/auth';
import { bidRateLimiter } from '../../middlewares/rateLimiter';
import { validateRequest } from '../../middlewares/validateRequest';
import { Auction } from '../../models/Auction';
import { Bid } from '../../models/Bid';
import { Order } from '../../models/Order';
import { getMinimumNextBid, placeBid, processAuctionLifecycle } from '../../services/auctionService';
import { calculateOrderTotals } from '../../services/pricingService';
import { AppError } from '../../utils/AppError';
import { sendSuccess } from '../../utils/apiResponse';
import { asyncHandler } from '../../utils/asyncHandler';

const router = Router();

const placeBidSchema = z.object({
  amount: z.number().positive(),
});

const auctionCheckoutSchema = z.object({
  shippingAddress: z.object({
    fullName: z.string().trim().min(2).max(100),
    phone: z.string().trim().min(8).max(20),
    email: z.string().trim().email().optional(),
    line1: z.string().trim().min(3).max(200),
    line2: z.string().trim().max(200).optional(),
    city: z.string().trim().min(2).max(80),
    state: z.string().trim().min(2).max(80),
    postalCode: z.string().trim().min(4).max(15),
    country: z.string().trim().default('India'),
  }),
});

const AUCTION_STATUS_RANK: Record<string, number> = {
  live: 0,
  scheduled: 1,
  awaiting_payment: 2,
  ended_unsold: 3,
  completed: 4,
  cancelled: 5,
};

router.get(
  '/',
  optionalAuth,
  asyncHandler(async (req, res) => {
    await processAuctionLifecycle().catch(() => undefined);

    const status = String(req.query.status || 'all');
    const filter: Record<string, unknown> = { status: { $ne: 'draft' } };
    if (status !== 'all') {
      filter.status = status;
    }

    const rawAuctions = await Auction.find(filter)
      .populate('currentHighestBidder', 'name')
      .populate('winner', 'name')
      .populate('product', 'title slug basePrice images availableSizes materials')
      .select('-reservePrice')
      .sort({ endTime: 1 })
      .lean();

    const auctions = rawAuctions.sort((a, b) => {
      const rankDiff =
        (AUCTION_STATUS_RANK[a.status] ?? 9) - (AUCTION_STATUS_RANK[b.status] ?? 9);
      if (rankDiff !== 0) return rankDiff;
      if (a.status === 'live' || a.status === 'scheduled') {
        return new Date(a.endTime).getTime() - new Date(b.endTime).getTime();
      }
      return new Date(b.endTime).getTime() - new Date(a.endTime).getTime();
    });

    const enriched = auctions.map((a) => ({
      ...a,
      minimumNextBid: getMinimumNextBid(a),
      serverNow: new Date(),
    }));

    return sendSuccess(res, enriched);
  })
);

router.get(
  '/my-bids',
  authenticate,
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const bids = await Bid.find({ bidder: req.user!._id })
      .populate(
        'auction',
        'title slug mainImage status currentHighestBid currentHighestBidder winner winningBidAmount endTime paymentDeadline paymentStatus'
      )
      .sort({ serverTimestamp: -1 })
      .lean();

    return sendSuccess(res, bids);
  })
);

router.get(
  '/won',
  authenticate,
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    await processAuctionLifecycle().catch(() => undefined);
    const won = await Auction.find({
      winner: req.user!._id,
      status: { $in: ['awaiting_payment', 'completed'] },
    })
      .select('-reservePrice')
      .sort({ endTime: -1 })
      .lean();
    return sendSuccess(res, won);
  })
);

router.get(
  '/:auctionId',
  optionalAuth,
  asyncHandler(async (req, res) => {
    await processAuctionLifecycle().catch(() => undefined);

    const auctionParam = String(req.params.auctionId);
    const query = Types.ObjectId.isValid(auctionParam)
      ? { _id: auctionParam }
      : { slug: auctionParam };

    const auction = await Auction.findOne({ ...query, status: { $ne: 'draft' } })
      .populate('currentHighestBidder', 'name')
      .populate('winner', 'name')
      .populate('product', 'title slug basePrice images availableSizes materials')
      .select('-reservePrice')
      .lean();

    if (!auction) {
      throw new AppError('Auction not found', 404, 'AUCTION_NOT_FOUND');
    }

    const recentBids = await Bid.find({ auction: auction._id })
      .populate('bidder', 'name')
      .sort({ serverTimestamp: -1 })
      .limit(30)
      .lean();

    return sendSuccess(res, {
      auction: {
        ...auction,
        minimumNextBid: getMinimumNextBid(auction),
        serverNow: new Date(),
      },
      bids: recentBids.map((b) => ({
        _id: b._id,
        amount: b.amount,
        status: b.status,
        serverTimestamp: b.serverTimestamp,
        triggeredExtension: b.triggeredExtension,
        bidder: b.bidder,
      })),
    });
  })
);

router.get(
  '/:auctionId/bids',
  asyncHandler(async (req, res) => {
    const bids = await Bid.find({ auction: req.params.auctionId })
      .populate('bidder', 'name')
      .sort({ serverTimestamp: -1 })
      .limit(50)
      .lean();
    return sendSuccess(res, bids);
  })
);

router.post(
  '/:auctionId/bids',
  authenticate,
  bidRateLimiter,
  validateRequest({ body: placeBidSchema }),
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const result = await placeBid({
      auctionId: String(req.params.auctionId),
      userId: String(req.user!._id),
      amount: req.body.amount,
      ipAddress: req.ip,
    });

    return sendSuccess(
      res,
      {
        auction: {
          _id: result.auction._id,
          currentHighestBid: result.auction.currentHighestBid,
          minimumNextBid: getMinimumNextBid(result.auction),
          totalBidsCount: result.auction.totalBidsCount,
          endTime: result.auction.endTime,
          serverNow: new Date(),
        },
        bid: result.bid,
        extended: result.extended,
      },
      result.extended
        ? 'Bid accepted! Anti-sniping rule extended the auction by 2 minutes.'
        : 'Bid accepted',
      201
    );
  })
);

router.post(
  '/:auctionId/checkout',
  authenticate,
  validateRequest({ body: auctionCheckoutSchema }),
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const auction = await Auction.findById(req.params.auctionId);
    if (!auction) throw new AppError('Auction not found', 404, 'AUCTION_NOT_FOUND');

    if (auction.status !== 'awaiting_payment') {
      throw new AppError('This auction is not awaiting winner payment', 400, 'INVALID_AUCTION_STATE');
    }
    if (!auction.winner || String(auction.winner) !== String(req.user!._id)) {
      throw new AppError('Only the winning bidder can settle this auction', 403, 'FORBIDDEN');
    }
    if (auction.paymentStatus === 'expired' || (auction.paymentDeadline && new Date() > auction.paymentDeadline)) {
      throw new AppError(
        'Your auction payment deadline has expired. Please contact gallery support.',
        400,
        'PAYMENT_DEADLINE_EXPIRED'
      );
    }

    if (auction.paymentOrder) {
      const existingOrder = await Order.findById(auction.paymentOrder);
      if (existingOrder && existingOrder.fulfillmentStatus !== 'cancelled') {
        return sendSuccess(res, existingOrder, 'Existing auction settlement order returned');
      }
    }

    const winningAmount = auction.winningBidAmount || auction.currentHighestBid;
    const pricing = calculateOrderTotals({
      subtotal: winningAmount,
      discountTotal: 0,
      hasPhysicalItems: true,
      physicalSubtotal: winningAmount,
      shippingMethod: 'standard',
    });

    const order = await Order.create({
      orderNumber: `SA-AUC-${crypto.randomBytes(3).toString('hex').toUpperCase()}`,
      user: req.user!._id,
      guestEmail: req.user!.email,
      guestPhone: req.user!.mobile,
      orderType: 'auction',
      items: [
        {
          title: `Auction Lot: ${auction.title}`,
          slug: auction.slug,
          sku: `AUC-${String(auction._id).slice(-6).toUpperCase()}`,
          image: auction.mainImage,
          productType: 'auction',
          variantLabel: auction.artworkDetails.dimensions,
          quantity: 1,
          unitPrice: winningAmount,
          effectiveUnitPrice: winningAmount,
          lineTotal: winningAmount,
          weightGrams: 3500,
        },
      ],
      pricing,
      shippingAddressSnapshot: req.body.shippingAddress,
      billingAddressSnapshot: req.body.shippingAddress,
      shippingMethod: 'insured_art_courier',
      paymentMethod: 'razorpay',
      paymentStatus: 'pending',
      fulfillmentStatus: 'order_placed',
      digitalFulfillmentStatus: 'not_applicable',
      auctionRef: auction._id,
      reservationExpiresAt: new Date(Date.now() + env.auctionPaymentDeadlineHours * 60 * 60 * 1000),
      inventoryReserved: false,
      inventoryFinalized: false,
      statusHistory: [
        {
          status: 'order_placed',
          note: 'Winning auction settlement order created',
          updatedBy: req.user!._id,
          timestamp: new Date(),
        },
      ],
    });

    auction.paymentOrder = order._id as Types.ObjectId;
    await auction.save();

    return sendSuccess(res, order, 'Auction settlement order created', 201);
  })
);

export default router;
