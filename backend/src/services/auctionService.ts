import { Types } from 'mongoose';
import { Auction, IAuction } from '../models/Auction';
import { Bid, IBid } from '../models/Bid';
import { User } from '../models/User';
import { AppError } from '../utils/AppError';
import { emitToAuction } from '../sockets';
import { dispatchNotification } from './notificationService';
import { env } from '../config/env';
import { invalidateCacheByPrefix } from '../utils/memoryCache';
import { escapeHtml } from '../utils/sanitize';

export interface PlaceBidInput {
  auctionId: string;
  userId: string;
  amount: number;
  ipAddress?: string;
}

export const getMinimumNextBid = (auction: Pick<IAuction, 'startingBid' | 'currentHighestBid' | 'minimumIncrement' | 'totalBidsCount'>): number => {
  if (auction.totalBidsCount === 0 || auction.currentHighestBid === 0) {
    return auction.startingBid;
  }
  return auction.currentHighestBid + auction.minimumIncrement;
};

export const placeBid = async (input: PlaceBidInput): Promise<{
  auction: IAuction;
  bid: IBid;
  extended: boolean;
}> => {
  const bidder = await User.findById(input.userId);
  if (!bidder || bidder.accountStatus !== 'active') {
    throw new AppError('Only active registered users can participate in auctions', 403, 'FORBIDDEN');
  }

  const numericAmount = Math.round(Number(input.amount));
  if (!Number.isFinite(numericAmount) || numericAmount <= 0) {
    throw new AppError('Bid amount must be a positive number', 400, 'INVALID_BID_AMOUNT');
  }

  const maxAttempts = 3;
  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    const now = new Date();
    const auction = await Auction.findById(input.auctionId);
    if (!auction) {
      throw new AppError('Auction not found', 404, 'AUCTION_NOT_FOUND');
    }

    if (auction.status !== 'live') {
      throw new AppError(`Auction is not live (status: ${auction.status})`, 400, 'AUCTION_NOT_LIVE');
    }

    if (now < auction.startTime) {
      throw new AppError('Auction has not started yet', 400, 'AUCTION_NOT_STARTED');
    }

    if (now >= auction.endTime) {
      throw new AppError('Auction has already closed', 400, 'AUCTION_CLOSED');
    }

    if (
      auction.currentHighestBidder &&
      String(auction.currentHighestBidder) === String(bidder._id)
    ) {
      throw new AppError(
        'You already hold the current highest bid on this artwork',
        400,
        'ALREADY_HIGHEST_BIDDER'
      );
    }

    const minRequired = getMinimumNextBid(auction);
    if (numericAmount < minRequired) {
      throw new AppError(
        `Minimum acceptable bid is ₹${minRequired.toLocaleString('en-IN')}`,
        400,
        'BID_TOO_LOW',
        { minimumNextBid: minRequired }
      );
    }

    const previousHighestBid = auction.currentHighestBid;
    const previousHighestBidderId = auction.currentHighestBidder
      ? String(auction.currentHighestBidder)
      : null;

    let extendedEndTime: Date | undefined;
    let triggeredExtension = false;
    const remainingMs = auction.endTime.getTime() - now.getTime();
    const extensionWindowMs = (auction.antiSnipingExtensionSeconds || 120) * 1000;

    if (auction.antiSnipingEnabled && remainingMs > 0 && remainingMs <= extensionWindowMs) {
      extendedEndTime = new Date(auction.endTime.getTime() + extensionWindowMs);
      triggeredExtension = true;
    }

    const updatedAuction = await Auction.findOneAndUpdate(
      {
        _id: auction._id,
        status: 'live',
        endTime: { $gt: now },
        currentHighestBid: previousHighestBid,
        totalBidsCount: auction.totalBidsCount,
      },
      {
        $set: {
          currentHighestBid: numericAmount,
          currentHighestBidder: bidder._id,
          ...(extendedEndTime ? { endTime: extendedEndTime } : {}),
        },
        $inc: { totalBidsCount: 1 },
      },
      { new: true }
    );

    if (!updatedAuction) {
      // Concurrent bid modified this auction; retry loop
      continue;
    }

    // Mark previous accepted bids as outbid (immutable history preserved)
    await Bid.updateMany(
      { auction: auction._id, status: 'accepted' },
      { $set: { status: 'outbid' } }
    );

    const createdBid = await Bid.create({
      auction: auction._id,
      bidder: bidder._id,
      amount: numericAmount,
      previousHighestBid,
      serverTimestamp: now,
      status: 'accepted',
      triggeredExtension,
      ipAddress: input.ipAddress,
    });

    const populatedBid = await Bid.findById(createdBid._id).populate('bidder', 'name');

    emitToAuction(String(auction._id), 'auction:bid_accepted', {
      auctionId: String(auction._id),
      currentHighestBid: updatedAuction.currentHighestBid,
      minimumNextBid: getMinimumNextBid(updatedAuction),
      totalBidsCount: updatedAuction.totalBidsCount,
      endTime: updatedAuction.endTime,
      extended: triggeredExtension,
      bid: {
        _id: createdBid._id,
        amount: createdBid.amount,
        serverTimestamp: createdBid.serverTimestamp,
        bidderName: bidder.name,
        bidderId: String(bidder._id),
        triggeredExtension,
      },
    });

    if (triggeredExtension) {
      emitToAuction(String(auction._id), 'auction:extended', {
        auctionId: String(auction._id),
        newEndTime: updatedAuction.endTime,
        extensionSeconds: updatedAuction.antiSnipingExtensionSeconds,
      });
    }

    // Notify outbid participant asynchronously
    if (previousHighestBidderId && previousHighestBidderId !== String(bidder._id)) {
      const prevUser = await User.findById(previousHighestBidderId).select('email name');
      if (prevUser) {
        await dispatchNotification({
          userId: prevUser._id,
          type: 'auction_outbid',
          title: `You Were Outbid on "${auction.title}"`,
          message: `A collector placed ₹${numericAmount.toLocaleString('en-IN')}. Place a higher bid before the auction closes.`,
          link: `/auction/${auction._id}`,
          emailTo: prevUser.email,
          emailSubject: `Outbid Alert — ${auction.title}`,
          emailBodyHtml: `<p>Hi ${escapeHtml(prevUser.name)}, another collector has placed a higher bid of <strong>₹${numericAmount.toLocaleString('en-IN')}</strong> on <strong>${escapeHtml(auction.title)}</strong>.</p>`,
          ctaLabel: 'Return to Live Auction',
          ctaUrl: `${env.frontendUrl}/auction/${auction._id}`,
          metadata: { auctionId: String(auction._id), newBid: numericAmount },
        });
      }
    }

    invalidateCacheByPrefix('homepage:', 'auctions:');

    return {
      auction: updatedAuction,
      bid: populatedBid || createdBid,
      extended: triggeredExtension,
    };
  }

  throw new AppError(
    'Another bid was placed simultaneously. Please refresh and submit a higher bid.',
    409,
    'BID_CONFLICT'
  );
};

let lastLifecycleSweepAt = 0;
let activeLifecyclePromise: Promise<{
  started: number;
  closed: number;
  expiredPayments: number;
}> | null = null;
const LIFECYCLE_SWEEP_COOLDOWN_MS = 15_000;

export const processAuctionLifecycle = async (options?: { force?: boolean }): Promise<{
  started: number;
  closed: number;
  expiredPayments: number;
}> => {
  const nowMs = Date.now();
  if (!env.isTest && !options?.force && nowMs - lastLifecycleSweepAt < LIFECYCLE_SWEEP_COOLDOWN_MS) {
    return { started: 0, closed: 0, expiredPayments: 0 };
  }
  if (activeLifecyclePromise) {
    return activeLifecyclePromise;
  }

  activeLifecyclePromise = (async () => {
    lastLifecycleSweepAt = Date.now();
    const now = new Date();
    let started = 0;
    let closed = 0;
    let expiredPayments = 0;

  // 1. Start scheduled auctions whose startTime has arrived
  const toStart = await Auction.find({
    status: 'scheduled',
    startTime: { $lte: now },
    endTime: { $gt: now },
  });

  for (const auction of toStart) {
    const updated = await Auction.findOneAndUpdate(
      { _id: auction._id, status: 'scheduled' },
      { $set: { status: 'live' } },
      { new: true }
    );
    if (updated) {
      started++;
      emitToAuction(String(updated._id), 'auction:started', {
        auctionId: String(updated._id),
        status: 'live',
      });
    }
  }

  // 2. Close live auctions whose endTime has passed
  const toClose = await Auction.find({
    status: 'live',
    endTime: { $lte: now },
  });

  for (const auction of toClose) {
    const reserveMet =
      auction.reservePrice == null || auction.currentHighestBid >= auction.reservePrice;
    const hasWinner =
      auction.totalBidsCount > 0 && Boolean(auction.currentHighestBidder) && reserveMet;

    if (hasWinner && auction.currentHighestBidder) {
      const paymentDeadline = new Date(
        now.getTime() + env.auctionPaymentDeadlineHours * 60 * 60 * 1000
      );

      const updated = await Auction.findOneAndUpdate(
        { _id: auction._id, status: 'live' },
        {
          $set: {
            status: 'awaiting_payment',
            winner: auction.currentHighestBidder,
            winningBidAmount: auction.currentHighestBid,
            paymentDeadline,
            paymentStatus: 'pending',
          },
        },
        { new: true }
      );

      if (updated) {
        closed++;
        await Bid.findOneAndUpdate(
          { auction: updated._id, bidder: auction.currentHighestBidder, status: 'accepted' },
          { $set: { status: 'won' } }
        );

        emitToAuction(String(updated._id), 'auction:closed', {
          auctionId: String(updated._id),
          status: updated.status,
          winnerId: String(updated.winner),
          winningBidAmount: updated.winningBidAmount,
          paymentDeadline: updated.paymentDeadline,
        });

        const winnerUser = await User.findById(updated.winner).select('email name');
        if (winnerUser) {
          await dispatchNotification({
            userId: winnerUser._id,
            type: 'auction_won',
            title: `Congratulations! You Won "${updated.title}"`,
            message: `Your winning bid of ₹${(updated.winningBidAmount || 0).toLocaleString('en-IN')} secured this work. Complete payment within ${env.auctionPaymentDeadlineHours} hours.`,
            link: `/auction/${updated._id}`,
            emailTo: winnerUser.email,
            emailSubject: `Auction Won — Complete Payment for ${updated.title}`,
            emailBodyHtml: `<p>Dear ${escapeHtml(winnerUser.name)},</p><p>Congratulations! Your bid of <strong>₹${(updated.winningBidAmount || 0).toLocaleString('en-IN')}</strong> won <strong>${escapeHtml(updated.title)}</strong>. Please complete payment before <strong>${escapeHtml(paymentDeadline.toUTCString())}</strong>.</p>`,
            ctaLabel: 'Complete Auction Payment',
            ctaUrl: `${env.frontendUrl}/auction/${updated._id}`,
            metadata: { auctionId: String(updated._id) },
          });
        }
      }
    } else {
      const updated = await Auction.findOneAndUpdate(
        { _id: auction._id, status: 'live' },
        {
          $set: {
            status: 'ended_unsold',
            paymentStatus: 'not_applicable',
          },
        },
        { new: true }
      );
      if (updated) {
        closed++;
        emitToAuction(String(updated._id), 'auction:closed', {
          auctionId: String(updated._id),
          status: 'ended_unsold',
        });
      }
    }
  }

  // 3. Flag expired winner payment deadlines
  const expired = await Auction.updateMany(
    {
      status: 'awaiting_payment',
      paymentStatus: 'pending',
      paymentDeadline: { $lte: now },
    },
    { $set: { paymentStatus: 'expired' } }
  );
  expiredPayments = expired.modifiedCount || 0;

  if (started > 0 || closed > 0 || expiredPayments > 0) {
    invalidateCacheByPrefix('homepage:', 'auctions:');
  }

  return { started, closed, expiredPayments };
  })().finally(() => {
    activeLifecyclePromise = null;
  });

  return activeLifecyclePromise;
};

export const getAuctionParticipants = async (auctionId: string | Types.ObjectId) => {
  const bids = await Bid.find({ auction: auctionId })
    .populate('bidder', 'name email mobile')
    .sort({ serverTimestamp: -1 });
  return bids;
};
