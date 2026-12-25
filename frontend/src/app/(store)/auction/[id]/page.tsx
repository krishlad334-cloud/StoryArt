'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { io } from 'socket.io-client';
import {
  Award,
  Clock,
  Gavel,
  ShieldCheck,
  Users,
  AlertCircle,
  CheckCircle2,
} from 'lucide-react';
import { IndiaStateCityPinFields } from '@/components/checkout/IndiaStateCityPinFields';
import { ShareArtworkActions } from '@/components/ui/ShareArtworkActions';
import { SafeImage } from '@/components/ui/SafeImage';
import { Badge, Button, Input, Skeleton } from '@/components/ui/primitives';
import { isValidIndianPinCode } from '@/data/indiaLocations';
import { apiFetch, getSocketBaseUrl, getStoredAccessToken } from '@/lib/api';
import {
  formatDateTime,
  formatINR,
  formatStatusLabel,
  getAuctionArtworkImage,
  resolveImageUrl,
} from '@/lib/utils';
import { useStoryArtStore } from '@/store/useStore';
import { Auction, BidRecord } from '@/types';

export default function AuctionDetailPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();

  const [auction, setAuction] = useState<Auction | null>(null);
  const [bids, setBids] = useState<BidRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [viewerCount, setViewerCount] = useState(1);
  const [activeImage, setActiveImage] = useState('');

  const [bidAmount, setBidAmount] = useState('');
  const [bidding, setBidding] = useState(false);
  const [bidFeedback, setBidFeedback] = useState<{ type: 'ok' | 'err'; msg: string } | null>(null);

  const [countdown, setCountdown] = useState({ d: 0, h: 0, m: 0, s: 0, expired: false });
  const highestBidderRef = useRef<string | null>(null);

  // Winner settlement shipping form
  const [shipName, setShipName] = useState('');
  const [shipPhone, setShipPhone] = useState('');
  const [shipLine1, setShipLine1] = useState('');
  const [shipCity, setShipCity] = useState('');
  const [shipState, setShipState] = useState('');
  const [shipPostal, setShipPostal] = useState('');
  const [settling, setSettling] = useState(false);

  const user = useStoryArtStore((s) => s.user);
  const pushToast = useStoryArtStore((s) => s.pushToast);

  useEffect(() => {
    const load = async () => {
      setLoading(true);
      try {
        const res = await apiFetch<{ auction: Auction; bids: BidRecord[] }>(`/auctions/${id}`);
        setAuction(res.data.auction);
        setBids(res.data.bids || []);
        setActiveImage(getAuctionArtworkImage(res.data.auction));
        setBidAmount(String(res.data.auction.minimumNextBid));
      } catch {
        setAuction(null);
      } finally {
        setLoading(false);
      }
    };
    if (id) void load();
  }, [id]);

  // Countdown tick
  useEffect(() => {
    if (!auction) return;
    const target = auction.status === 'scheduled' ? auction.startTime : auction.endTime;
    const tick = () => {
      const diff = new Date(target).getTime() - Date.now();
      if (diff <= 0) {
        setCountdown({ d: 0, h: 0, m: 0, s: 0, expired: true });
        return;
      }
      setCountdown({
        d: Math.floor(diff / 86400000),
        h: Math.floor((diff / 3600000) % 24),
        m: Math.floor((diff / 60000) % 60),
        s: Math.floor((diff / 1000) % 60),
        expired: false,
      });
    };
    tick();
    const timer = setInterval(tick, 1000);
    return () => clearInterval(timer);
  }, [auction]);

  // Real-time Socket.IO room subscription
  useEffect(() => {
    if (!auction?._id) return;
    const token = getStoredAccessToken();
    const socket = io(getSocketBaseUrl(), {
      withCredentials: true,
      auth: token ? { token } : undefined,
      transports: ['websocket', 'polling'],
    });

    socket.emit('auction:join', auction._id);

    socket.on('auction:viewer_count', (payload: { count: number }) => {
      setViewerCount(Math.max(1, payload.count));
    });

    socket.on(
      'auction:bid_accepted',
      (payload: {
        currentHighestBid: number;
        minimumNextBid: number;
        totalBidsCount: number;
        endTime: string;
        extended: boolean;
        bid: {
          _id: string;
          amount: number;
          serverTimestamp: string;
          bidderName: string;
          bidderId: string;
          triggeredExtension: boolean;
        };
      }) => {
        const currentUserId = useStoryArtStore.getState().user?._id;
        const wasCurrentUserLeading =
          Boolean(currentUserId) &&
          Boolean(highestBidderRef.current) &&
          highestBidderRef.current === currentUserId;
        highestBidderRef.current = payload.bid.bidderId;

        setAuction((prev) =>
          prev
            ? {
                ...prev,
                currentHighestBid: payload.currentHighestBid,
                minimumNextBid: payload.minimumNextBid,
                totalBidsCount: payload.totalBidsCount,
                endTime: payload.endTime,
                currentHighestBidder: {
                  _id: payload.bid.bidderId,
                  name: payload.bid.bidderName,
                },
              }
            : prev
        );
        setBidAmount(String(payload.minimumNextBid));
        setBids((prev) => [
          {
            _id: payload.bid._id,
            amount: payload.bid.amount,
            status: 'accepted',
            serverTimestamp: payload.bid.serverTimestamp,
            triggeredExtension: payload.bid.triggeredExtension,
            bidder: { _id: payload.bid.bidderId, name: payload.bid.bidderName },
          },
          ...prev.map((b) => (b.status === 'accepted' ? { ...b, status: 'outbid' as const } : b)),
        ]);
        if (wasCurrentUserLeading && payload.bid.bidderId !== currentUserId) {
          pushToast({
            title: 'You have been outbid!',
            description: `New highest bid is ${formatINR(payload.currentHighestBid)}. Place a higher bid to reclaim the lead.`,
            variant: 'error',
          });
        }
        if (payload.extended) {
          pushToast({
            title: 'Auction Extended +2 Minutes',
            description: 'Anti-sniping protection activated after late bid.',
          });
        }
      }
    );

    socket.on(
      'auction:closed',
      (payload: { status: Auction['status']; winningBidAmount?: number; winnerId?: string }) => {
        setAuction((prev) =>
          prev
            ? {
                ...prev,
                status: payload.status,
                winningBidAmount: payload.winningBidAmount ?? prev.winningBidAmount,
              }
            : prev
        );
      }
    );

    return () => {
      socket.emit('auction:leave', auction._id);
      socket.disconnect();
    };
  }, [auction?._id, pushToast]);

  const handlePlaceBid = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!auction) return;
    if (!user) {
      router.push(`/login?redirect=/auction/${auction._id}`);
      return;
    }

    setBidding(true);
    setBidFeedback(null);
    try {
      const res = await apiFetch<{
        auction: Partial<Auction>;
        extended: boolean;
      }>(`/auctions/${auction._id}/bids`, {
        method: 'POST',
        body: JSON.stringify({ amount: Number(bidAmount) }),
      });

      setBidFeedback({
        type: 'ok',
        msg: res.data.extended
          ? 'Bid accepted! Anti-sniping rule extended the auction by 2 minutes.'
          : 'Your bid is now the highest bid!',
      });
    } catch (err) {
      setBidFeedback({
        type: 'err',
        msg: err instanceof Error ? err.message : 'Bid rejected',
      });
    } finally {
      setBidding(false);
    }
  };

  const handleWinnerCheckout = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!auction) return;
    if (!shipState.trim() || !shipCity.trim()) {
      pushToast({
        title: 'State & City required',
        description: 'Please choose your delivery State and City.',
        variant: 'error',
      });
      return;
    }
    if (!isValidIndianPinCode(shipPostal)) {
      pushToast({
        title: 'Mandatory PIN Code required',
        description: 'Please enter a valid 6-digit Indian PIN code.',
        variant: 'error',
      });
      return;
    }
    setSettling(true);
    try {
      const res = await apiFetch<{ _id: string }>(`/auctions/${auction._id}/checkout`, {
        method: 'POST',
        body: JSON.stringify({
          shippingAddress: {
            fullName: shipName,
            phone: shipPhone,
            email: user?.email,
            line1: shipLine1,
            city: shipCity,
            state: shipState,
            postalCode: shipPostal,
            country: 'India',
          },
        }),
      });
      pushToast({ title: 'Auction settlement order created', variant: 'success' });
      router.push(`/checkout?orderId=${res.data._id}`);
    } catch (err) {
      pushToast({
        title: 'Settlement failed',
        description: err instanceof Error ? err.message : undefined,
        variant: 'error',
      });
    } finally {
      setSettling(false);
    }
  };

  if (loading) {
    return (
      <div className="gallery-container py-12">
        <Skeleton className="h-[520px] w-full" />
      </div>
    );
  }

  if (!auction) {
    return (
      <div className="gallery-container py-20 text-center">
        <h1 className="font-serif text-3xl text-brown">Auction Not Found</h1>
        <Link href="/auction" className="mt-5 inline-block">
          <Button>Back to Live Auctions</Button>
        </Link>
      </div>
    );
  }

  const productImages =
    typeof auction.product === 'object' && auction.product !== null
      ? auction.product.images.map((image) => image.url)
      : [];
  const gallery = [
    getAuctionArtworkImage(auction),
    ...productImages,
    ...(auction.galleryImages || []),
  ].filter((v, i, a) => Boolean(v) && a.indexOf(v) === i);

  const highestBidderId =
    typeof auction.currentHighestBidder === 'object' && auction.currentHighestBidder
      ? auction.currentHighestBidder._id
      : auction.currentHighestBidder;
  highestBidderRef.current = highestBidderId ? String(highestBidderId) : null;
  const isUserWinning = Boolean(user && highestBidderId && String(highestBidderId) === user._id);
  const userHasParticipated = Boolean(
    user &&
      bids.some((b) => {
        const bidUserId =
          typeof b.bidder === 'object' && b.bidder !== null ? b.bidder._id : b.bidder;
        return bidUserId && String(bidUserId) === user._id;
      })
  );
  const isUserOutbid = Boolean(
    user && auction.status === 'live' && userHasParticipated && !isUserWinning
  );

  const winnerId =
    typeof auction.winner === 'object' && auction.winner ? auction.winner._id : auction.winner;
  const isUserWinner = Boolean(user && winnerId && String(winnerId) === user._id);

  return (
    <div className={auction.status === 'live' ? 'gallery-container py-10 pb-24 sm:py-14 md:pb-14' : 'gallery-container py-10 sm:py-14'}>
      <nav className="mb-6 flex items-center gap-2 text-xs text-brown-muted">
        <Link href="/auction" className="hover:text-brown">
          Canvas Live Auction
        </Link>
        <span>/</span>
        <span className="text-brown">{auction.title}</span>
      </nav>

      <div className="grid gap-10 lg:grid-cols-12">
        {/* Left: Artwork Gallery & Provenance */}
        <div className="lg:col-span-6">
          <div className="relative aspect-square overflow-hidden rounded-[4px] border border-border bg-white shadow-card">
            <SafeImage
              src={resolveImageUrl(activeImage || getAuctionArtworkImage(auction), auction.slug || auction.title)}
              fallbackSeed={auction.slug || auction.title}
              alt={auction.title}
              className="h-full w-full object-cover"
            />
            <div className="absolute left-3 top-3 flex gap-2">
              <Badge variant={auction.status === 'live' ? 'terracotta' : 'champagne'}>
                {formatStatusLabel(auction.status)}
              </Badge>
              <span className="inline-flex items-center gap-1 rounded-[2px] bg-white/90 px-2.5 py-0.5 text-[11px] font-medium text-brown">
                <Users className="h-3 w-3 text-terracotta" /> {viewerCount} viewing
              </span>
            </div>
          </div>

          {gallery.length > 1 && (
            <div className="mt-4 flex gap-3">
              {gallery.map((img, i) => (
                <button
                  key={i}
                  type="button"
                  onClick={() => setActiveImage(img)}
                  className={`h-20 w-20 overflow-hidden rounded-[3px] border ${
                    activeImage === img ? 'border-brown ring-2 ring-terracotta/60' : 'border-border'
                  }`}
                >
                  <SafeImage src={resolveImageUrl(img, auction.slug || auction.title)} fallbackSeed={auction.slug || auction.title} alt={`${auction.title} detail`} className="h-full w-full object-cover" />
                </button>
              ))}
            </div>
          )}

          <div className="mt-8 rounded-[4px] border border-border bg-white p-6">
            <h2 className="font-serif text-2xl font-medium text-brown">Artwork Provenance &amp; Framing</h2>
            <p className="mt-3 text-sm leading-relaxed text-brown-muted">{auction.description}</p>
            <dl className="mt-5 grid grid-cols-2 gap-4 border-t border-border pt-4 text-xs">
              <div>
                <dt className="text-brown-muted">Artist</dt>
                <dd className="mt-0.5 font-semibold text-brown">{auction.artworkDetails.artist}</dd>
              </div>
              <div>
                <dt className="text-brown-muted">Medium</dt>
                <dd className="mt-0.5 font-semibold text-brown">{auction.artworkDetails.medium}</dd>
              </div>
              <div>
                <dt className="text-brown-muted">Dimensions</dt>
                <dd className="mt-0.5 font-semibold text-brown">{auction.artworkDetails.dimensions}</dd>
              </div>
              <div>
                <dt className="text-brown-muted">Frame Included</dt>
                <dd className="mt-0.5 font-semibold text-brown">{auction.artworkDetails.frameIncluded}</dd>
              </div>
            </dl>
            {typeof auction.product === 'object' && auction.product !== null && (
              <div className="mt-5 border-t border-border pt-4 text-xs">
                <p className="font-semibold text-brown">{auction.product.title}</p>
                <p className="mt-1 text-brown-muted">
                  Product base price: {formatINR(auction.product.basePrice)}
                  {auction.product.availableSizes.length > 0
                    ? ` · Sizes: ${auction.product.availableSizes.join(', ')}`
                    : ''}
                </p>
                <Link
                  href={`/product/${auction.product.slug}`}
                  className="mt-2 inline-block font-semibold text-terracotta underline underline-offset-2"
                >
                  View canvas product
                </Link>
              </div>
            )}
          </div>
        </div>

        {/* Right: Live Bidding Console */}
        <div id="bid-console" className="space-y-6 lg:col-span-6">
          <div className="rounded-[4px] border border-border bg-white p-6 shadow-elevated sm:p-8">
            <h1 className="font-serif text-3xl font-medium text-brown sm:text-4xl">
              {auction.title}
            </h1>
            <div className="mt-3">
              <ShareArtworkActions
                title={auction.title}
                priceText={formatINR(
                  auction.currentHighestBid > 0 ? auction.currentHighestBid : auction.startingBid
                )}
                path={`/auction/${auction._id}`}
              />
            </div>

            {/* Countdown Banner */}
            <div className="mt-6 rounded-[4px] border border-border bg-ivory p-5">
              <div className="flex items-center justify-between text-xs uppercase tracking-wider text-brown-muted">
                <span className="inline-flex items-center gap-1.5 font-semibold text-brown">
                  <Clock className="h-4 w-4 text-terracotta" />
                  {auction.status === 'live'
                    ? 'Time Remaining'
                    : auction.status === 'scheduled'
                    ? 'Auction Starts In'
                    : 'Auction Status'}
                </span>
                {auction.antiSnipingEnabled && (
                  <span className="text-[11px] text-sage font-semibold">
                    Anti-Sniping +2m Active
                  </span>
                )}
              </div>

              {auction.status === 'live' || auction.status === 'scheduled' ? (
                <div className="mt-3 grid grid-cols-4 gap-1.5 sm:gap-2.5">
                  {[
                    { l: 'Days', v: countdown.d },
                    { l: 'Hours', v: countdown.h },
                    { l: 'Mins', v: countdown.m },
                    { l: 'Secs', v: countdown.s },
                  ].map((b) => (
                    <div
                      key={b.l}
                      className="rounded-[3px] border border-border bg-white py-2 text-center sm:py-2.5"
                    >
                      <div className="font-serif text-xl font-semibold tabular-nums text-brown sm:text-2xl">
                        {String(b.v).padStart(2, '0')}
                      </div>
                      <div className="text-[10px] uppercase tracking-widest text-brown-muted">
                        {b.l}
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="mt-2 font-serif text-2xl text-brown">
                  {formatStatusLabel(auction.status)}
                </p>
              )}
            </div>

            {/* Current Highest Bid Panel */}
            <div className="mt-5 grid grid-cols-1 gap-4 border-y border-border py-5 min-[360px]:grid-cols-2">
              <div>
                <p className="text-xs uppercase tracking-wider text-brown-muted">
                  {auction.totalBidsCount > 0 ? 'Current Highest Bid' : 'Starting Bid'}
                </p>
                <p className="mt-1 font-serif text-3xl font-semibold tabular-nums text-brown">
                  {formatINR(
                    auction.currentHighestBid > 0
                      ? auction.currentHighestBid
                      : auction.startingBid
                  )}
                </p>
                <p className="mt-1 text-xs text-brown-muted">
                  {auction.totalBidsCount} verified bid(s)
                </p>
              </div>
              <div>
                <p className="text-xs uppercase tracking-wider text-brown-muted">Minimum Next Bid</p>
                <p className="mt-1 font-serif text-3xl font-semibold tabular-nums text-terracotta">
                  {formatINR(auction.minimumNextBid)}
                </p>
                <p className="mt-1 text-xs text-brown-muted">
                  Increment: {formatINR(auction.minimumIncrement)}
                </p>
              </div>
            </div>

            {isUserWinning && auction.status === 'live' && (
              <div className="mt-4 flex items-center gap-2 rounded-[3px] bg-sage/20 px-4 py-2.5 text-xs font-semibold text-brown">
                <CheckCircle2 className="h-4 w-4 text-terracotta" />
                You currently hold the highest bid on this artwork!
              </div>
            )}

            {isUserOutbid && (
              <div className="mt-4 flex items-center gap-2 rounded-[3px] border border-terracotta/50 bg-[#FDF3EA] px-4 py-2.5 text-xs font-semibold text-[#8E3535]">
                <AlertCircle className="h-4 w-4 shrink-0 text-terracotta" />
                You have been outbid! Bid {formatINR(auction.minimumNextBid)} or more to reclaim the lead.
              </div>
            )}

            {/* Live Bid Form */}
            {auction.status === 'live' && (
              <form onSubmit={handlePlaceBid} className="mt-5 space-y-4">
                <div className="flex flex-wrap gap-2">
                  {[
                    0,
                    auction.minimumIncrement,
                    auction.minimumIncrement * 2,
                    auction.minimumIncrement * 5,
                  ].map((add) => {
                    const val = auction.minimumNextBid + add;
                    return (
                      <button
                        key={add}
                        type="button"
                        onClick={() => setBidAmount(String(val))}
                        className="min-h-[38px] rounded-[2px] border border-border bg-ivory px-3.5 py-1.5 text-xs font-medium text-brown hover:border-brown"
                      >
                        {formatINR(val)}
                      </button>
                    );
                  })}
                </div>

                <div className="flex flex-col gap-3 sm:flex-row">
                  <Input
                    type="number"
                    min={auction.minimumNextBid}
                    step={100}
                    required
                    value={bidAmount}
                    onChange={(e) => setBidAmount(e.target.value)}
                    placeholder={`Enter ₹${auction.minimumNextBid} or higher`}
                    className="flex-1 text-base font-semibold tabular-nums"
                  />
                  <Button type="submit" disabled={bidding || isUserWinning} size="lg">
                    <Gavel className="h-4 w-4" />
                    {bidding ? 'Submitting Bid...' : user ? 'Place Bid' : 'Sign In to Bid'}
                  </Button>
                </div>

                {bidFeedback && (
                  <div
                    className={`flex items-center gap-2 rounded-[3px] p-3 text-xs ${
                      bidFeedback.type === 'ok'
                        ? 'bg-sage/20 text-brown'
                        : 'bg-[#F8E4E4] text-[#8E3535]'
                    }`}
                  >
                    {bidFeedback.type === 'ok' ? (
                      <CheckCircle2 className="h-4 w-4 shrink-0" />
                    ) : (
                      <AlertCircle className="h-4 w-4 shrink-0" />
                    )}
                    <span>{bidFeedback.msg}</span>
                  </div>
                )}
              </form>
            )}

            {/* Winner Settlement Panel */}
            {auction.status === 'awaiting_payment' && isUserWinner && (
              <div className="mt-6 rounded-[4px] border border-terracotta bg-ivory p-5">
                <div className="flex items-center gap-2 font-serif text-2xl text-brown">
                  <Award className="h-6 w-6 text-terracotta" />
                  Congratulations — You Won This Auction!
                </div>
                <p className="mt-1.5 text-xs text-brown-muted">
                  Winning bid: <strong>{formatINR(auction.winningBidAmount || 0)}</strong>. Complete
                  settlement before{' '}
                  <strong>
                    {auction.paymentDeadline
                      ? formatDateTime(auction.paymentDeadline)
                      : 'deadline'}
                  </strong>
                  .
                </p>

                {auction.paymentOrder ? (
                  <Link href={`/checkout?orderId=${auction.paymentOrder}`} className="mt-4 block">
                    <Button className="w-full">Proceed to Auction Payment</Button>
                  </Link>
                ) : (
                  <form onSubmit={handleWinnerCheckout} className="mt-4 space-y-3">
                    <div className="grid gap-3 sm:grid-cols-2">
                      <Input
                        required
                        placeholder="Recipient Full Name"
                        value={shipName}
                        onChange={(e) => setShipName(e.target.value)}
                      />
                      <Input
                        required
                        placeholder="Phone Number"
                        value={shipPhone}
                        onChange={(e) => setShipPhone(e.target.value)}
                      />
                    </div>
                    <Input
                      required
                      placeholder="Delivery Address Line 1"
                      value={shipLine1}
                      onChange={(e) => setShipLine1(e.target.value)}
                    />
                    <IndiaStateCityPinFields
                      state={shipState}
                      city={shipCity}
                      postalCode={shipPostal}
                      onChange={(patch) => {
                        if (patch.state !== undefined) setShipState(patch.state);
                        if (patch.city !== undefined) setShipCity(patch.city);
                        if (patch.postalCode !== undefined) setShipPostal(patch.postalCode);
                      }}
                    />
                    <Button type="submit" disabled={settling} className="w-full">
                      {settling ? 'Preparing Checkout...' : 'Create Winner Settlement Order'}
                    </Button>
                  </form>
                )}
              </div>
            )}

            <div className="mt-6 flex items-start gap-2.5 rounded-[3px] bg-ivory/70 p-3.5 text-xs text-brown-muted">
              <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-sage" />
              <span>{auction.terms}</span>
            </div>
          </div>

          {/* Immutable Bid History */}
          <div className="rounded-[4px] border border-border bg-white p-6 shadow-card">
            <h2 className="font-serif text-2xl font-medium text-brown">
              Verified Bid History ({bids.length})
            </h2>
            {bids.length === 0 ? (
              <p className="mt-3 text-sm text-brown-muted">
                No bids placed yet. Be the first collector to open this auction.
              </p>
            ) : (
              <div className="mt-4 divide-y divide-border">
                {bids.map((b) => (
                  <div key={b._id} className="flex flex-wrap items-center justify-between gap-2 py-3 text-sm">
                    <div>
                      <span className="font-medium text-brown">
                        {typeof b.bidder === 'object' && b.bidder ? b.bidder.name : 'Collector'}
                      </span>
                      <div className="text-[11px] text-brown-muted">
                        {formatDateTime(b.serverTimestamp)}
                        {b.triggeredExtension && ' · Extended +2m'}
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="font-semibold tabular-nums text-brown">
                        {formatINR(b.amount)}
                      </div>
                      <span className="text-[10px] uppercase tracking-wider text-brown-muted">
                        {b.status}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Mobile Sticky Live Bid Action Bar */}
      {auction.status === 'live' && (
        <div className="safe-pb fixed inset-x-0 bottom-0 z-40 flex items-center justify-between gap-3 border-t border-border bg-white/95 px-4 pt-3 backdrop-blur-md shadow-[0_-4px_20px_rgba(24,61,52,0.08)] md:hidden">
          <div className="min-w-0 flex-1">
            <div className="truncate text-[10px] font-semibold uppercase tracking-wider text-terracotta">
              {auction.totalBidsCount > 0 ? 'Current Highest Bid' : 'Starting Bid'}
            </div>
            <div className="font-serif text-lg font-semibold tabular-nums text-brown">
              {formatINR(
                auction.currentHighestBid > 0 ? auction.currentHighestBid : auction.startingBid
              )}
            </div>
          </div>
          <a href="#bid-console" className="shrink-0">
            <Button size="md">
              <Gavel className="h-4 w-4" /> Bid {formatINR(auction.minimumNextBid)}
            </Button>
          </a>
        </div>
      )}
    </div>
  );
}
