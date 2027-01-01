'use client';

import React, { useEffect, useState } from 'react';
import Image from 'next/image';
import { Gavel, Plus, Users, XCircle, CheckCircle, RotateCcw } from 'lucide-react';
import { GalleryDatePicker } from '@/components/ui/GalleryDatePicker';
import { GallerySelect } from '@/components/ui/GallerySelect';
import { Badge, Button, Input, Textarea } from '@/components/ui/primitives';
import { apiFetch } from '@/lib/api';
import { formatDateTime, formatINR, formatStatusLabel, resolveImageUrl } from '@/lib/utils';
import { useStoryArtStore } from '@/store/useStore';
import { Auction, AuctionCanvasProduct } from '@/types';

function getLocalDateTimeValue(date = new Date()): string {
  const localDate = new Date(date.getTime() - date.getTimezoneOffset() * 60_000);
  return localDate.toISOString().slice(0, 16);
}

function createAuctionForm() {
  return {
    productId: '',
    title: '',
    description: '',
    artist: '',
    medium: '',
    dimensions: '',
    startingBid: '',
    reservePrice: '',
    minimumIncrement: '',
    startTime: getLocalDateTimeValue(),
    durationDays: 7,
    antiSnipingEnabled: true,
    publishImmediately: true,
  };
}

export default function AdminAuctionsPage() {
  const [auctions, setAuctions] = useState<Auction[]>([]);
  const [canvasProducts, setCanvasProducts] = useState<AuctionCanvasProduct[]>([]);
  const [showCreate, setShowCreate] = useState(false);
  const [participants, setParticipants] = useState<{
    auctionTitle: string;
    bids: Array<{ _id: string; amount: number; status: string; bidder?: { name: string; email: string } }>;
  } | null>(null);

  const [form, setForm] = useState(createAuctionForm);

  const pushToast = useStoryArtStore((s) => s.pushToast);

  useEffect(() => {
    apiFetch<Auction[]>('/admin/auctions')
      .then((res) => setAuctions(res.data))
      .catch((err) =>
        pushToast({
          title: 'Could not load auctions',
          description: err instanceof Error ? err.message : undefined,
          variant: 'error',
        })
      );
    apiFetch<AuctionCanvasProduct[]>('/admin/auctions/canvas-products')
      .then((res) => setCanvasProducts(res.data))
      .catch((err) =>
        pushToast({
          title: 'Could not load canvas products',
          description: err instanceof Error ? err.message : undefined,
          variant: 'error',
        })
      );
  }, [pushToast]);

  const load = async () => {
    try {
      const res = await apiFetch<Auction[]>('/admin/auctions');
      setAuctions(res.data);
    } catch (err) {
      pushToast({
        title: 'Could not refresh auctions',
        description: err instanceof Error ? err.message : undefined,
        variant: 'error',
      });
    }
  };

  const selectedProduct = canvasProducts.find((product) => product._id === form.productId);
  const selectedProductImage =
    selectedProduct?.images.find((image) => image.isPrimary) || selectedProduct?.images[0];
  const durationEnd = form.startTime
    ? new Date(
        new Date(form.startTime).getTime() +
          Number(form.durationDays) * 24 * 60 * 60 * 1000
      )
    : null;

  const handleProductChange = (productId: string) => {
    const product = canvasProducts.find((item) => item._id === productId);
    setForm((current) => ({
      ...current,
      productId,
      title: product?.title || '',
      description: product?.description || '',
      medium: product?.materials[0] || 'Canvas',
      dimensions: product?.availableSizes[0] || '',
      startingBid: product ? String(product.basePrice) : '',
    }));
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch('/admin/auctions', {
        method: 'POST',
        body: JSON.stringify({
          productId: form.productId,
          title: form.title,
          description: form.description,
          artworkDetails: {
            artist: form.artist,
            medium: form.medium,
            dimensions: form.dimensions,
            yearCreated: '',
            editionInfo: selectedProduct?.editionInfo || '',
            frameIncluded: 'As shown in product details',
          },
          startingBid: Number(form.startingBid),
          ...(form.reservePrice.trim()
            ? { reservePrice: Number(form.reservePrice) }
            : {}),
          minimumIncrement: Number(form.minimumIncrement),
          startTime: new Date(form.startTime).toISOString(),
          durationDays: Number(form.durationDays),
          antiSnipingEnabled: form.antiSnipingEnabled,
          publishImmediately: form.publishImmediately,
        }),
      });
      setShowCreate(false);
      await load();
      pushToast({ title: 'Canvas auction created', variant: 'success' });
    } catch (err) {
      pushToast({
        title: 'Creation failed',
        description: err instanceof Error ? err.message : undefined,
        variant: 'error',
      });
    }
  };

  const handlePublish = async (id: string) => {
    await apiFetch(`/admin/auctions/${id}/publish`, { method: 'POST' });
    load();
    pushToast({ title: 'Auction published', variant: 'success' });
  };

  const handleCancel = async (id: string) => {
    const reason = window.prompt('Provide mandatory audit reason for cancelling this auction:');
    if (!reason || reason.trim().length < 5) return;
    await apiFetch(`/admin/auctions/${id}/cancel`, {
      method: 'POST',
      body: JSON.stringify({ reason }),
    });
    load();
    pushToast({ title: 'Auction cancelled & participants notified' });
  };

  const handleRelist = (auction: Auction) => {
    const productObj =
      typeof auction.product === 'object' && auction.product !== null ? auction.product : null;
    const resolvedProductId =
      productObj?._id || (typeof auction.product === 'string' ? auction.product : '');
    setForm({
      productId: resolvedProductId,
      title: auction.title,
      description: auction.description || productObj?.description || '',
      artist: auction.artworkDetails?.artist || '',
      medium: auction.artworkDetails?.medium || 'Canvas',
      dimensions: auction.artworkDetails?.dimensions || '',
      startingBid: String(auction.startingBid),
      reservePrice: auction.reservePrice != null ? String(auction.reservePrice) : '',
      minimumIncrement: String(auction.minimumIncrement),
      startTime: getLocalDateTimeValue(),
      durationDays: 7,
      antiSnipingEnabled: auction.antiSnipingEnabled ?? true,
      publishImmediately: true,
    });
    setShowCreate(true);
    window.scrollTo({ top: 0, behavior: 'smooth' });
    pushToast({
      title: 'Lot pre-filled for 7-day relist',
      description: 'Review opening bid & schedule above, then click Create Auction.',
    });
  };

  const loadParticipants = async (auction: Auction) => {
    const res = await apiFetch<typeof participants extends null ? never : NonNullable<typeof participants>['bids']>(
      `/admin/auctions/${auction._id}/participants`
    );
    setParticipants({ auctionTitle: auction.title, bids: res.data });
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
        <p className="text-xs text-brown-muted">
          Link each auction to a published canvas product, then set its opening bid and schedule.
        </p>
        <Button
          size="sm"
          className="w-fit sm:h-10 sm:px-4 sm:text-xs"
          onClick={() => {
            if (showCreate) {
              setShowCreate(false);
            } else {
              setForm(createAuctionForm());
              setShowCreate(true);
            }
          }}
        >
          <Plus className="h-3.5 w-3.5 sm:h-4 sm:w-4" /> Create Canvas Auction
        </Button>
      </div>

      {showCreate && (
        <form
          onSubmit={handleCreate}
          className="space-y-4 rounded-[4px] border border-border bg-white p-4 shadow-card text-xs sm:p-6"
        >
          <h2 className="font-serif text-2xl font-medium text-brown">Schedule Canvas Auction</h2>
          <div className="block">
            <span className="mb-1 block text-brown-muted">Published Canvas Product</span>
            <GallerySelect
              size="md"
              required
              value={form.productId}
              onChange={(val) => handleProductChange(val)}
              placeholder="Select a canvas product"
              ariaLabel="Published Canvas Product"
              options={canvasProducts.map((product) => ({
                value: product._id,
                label: `${product.title} · ${product.sku}`,
              }))}
            />
            {canvasProducts.length === 0 && (
              <span className="mt-1 block text-terracotta">
                Publish a physical canvas product with at least one image before creating an auction.
              </span>
            )}
          </div>

          {selectedProduct && (
            <div className="flex flex-col gap-4 rounded-[3px] border border-border bg-ivory/70 p-4 sm:flex-row">
              {selectedProductImage && (
                <Image
                  src={resolveImageUrl(selectedProductImage.url)}
                  alt={selectedProductImage.alt || selectedProduct.title}
                  width={128}
                  height={128}
                  unoptimized
                  className="h-32 w-32 rounded-[3px] object-cover"
                />
              )}
              <div className="space-y-1">
                <p className="font-semibold text-brown">{selectedProduct.title}</p>
                <p className="text-brown-muted">SKU: {selectedProduct.sku}</p>
                <p className="font-semibold text-brown">
                  Product base price: {formatINR(selectedProduct.basePrice)}
                </p>
                <p className="text-brown-muted">
                  Sizes: {selectedProduct.availableSizes.join(', ') || 'Not specified'}
                </p>
                <p className="text-brown-muted">
                  Materials: {selectedProduct.materials.join(', ') || 'Not specified'}
                </p>
              </div>
            </div>
          )}

          <Input
            required
            aria-label="Auction title"
            placeholder="Auction Title"
            value={form.title}
            onChange={(e) => setForm({ ...form, title: e.target.value })}
          />
          <Textarea
            required
            placeholder="Auction description"
            value={form.description}
            onChange={(e) => setForm({ ...form, description: e.target.value })}
          />
          <div className="grid gap-4 sm:grid-cols-3">
            <Input
              placeholder="Artist"
              value={form.artist}
              onChange={(e) => setForm({ ...form, artist: e.target.value })}
            />
            <Input
              placeholder="Medium"
              value={form.medium}
              onChange={(e) => setForm({ ...form, medium: e.target.value })}
            />
            <Input
              placeholder="Dimensions"
              value={form.dimensions}
              onChange={(e) => setForm({ ...form, dimensions: e.target.value })}
            />
          </div>
          <div className="grid gap-4 sm:grid-cols-4">
            <div>
              <label className="mb-1 block text-brown-muted">Opening / Base Bid (₹)</label>
              <Input
                type="number"
                min={1}
                step={1}
                required
                value={form.startingBid}
                onChange={(e) => setForm({ ...form, startingBid: e.target.value })}
              />
            </div>
            <div>
              <label className="mb-1 block text-brown-muted">Reserve Price (₹, optional)</label>
              <Input
                type="number"
                min={0}
                value={form.reservePrice}
                onChange={(e) => setForm({ ...form, reservePrice: e.target.value })}
              />
            </div>
            <div>
              <label className="mb-1 block text-brown-muted">Min Increment (₹)</label>
              <Input
                type="number"
                min={100}
                step={1}
                required
                placeholder="e.g. 500"
                value={form.minimumIncrement}
                onChange={(e) => setForm({ ...form, minimumIncrement: e.target.value })}
              />
            </div>
            <div>
              <label className="mb-1 block text-brown-muted">Start Date &amp; Time</label>
              <GalleryDatePicker
                mode="datetime"
                size="lg"
                required
                ariaLabel="Auction start date and time"
                value={form.startTime}
                onChange={(val) => setForm({ ...form, startTime: val })}
              />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-brown-muted">Duration (days, 1–30)</label>
              <Input
                type="number"
                min={1}
                max={30}
                step={1}
                required
                value={form.durationDays}
                onChange={(e) =>
                  setForm({ ...form, durationDays: Number(e.target.value) })
                }
              />
            </div>
            <div className="rounded-[3px] border border-border bg-ivory/70 px-3 py-2">
              <span className="block text-brown-muted">Calculated end date &amp; time</span>
              <span className="mt-1 block font-semibold text-brown">
                {durationEnd && Number.isFinite(durationEnd.getTime())
                  ? formatDateTime(durationEnd)
                  : 'Choose a valid start time and duration'}
              </span>
            </div>
          </div>

          <div className="flex flex-wrap gap-6 pt-2">
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={form.antiSnipingEnabled}
                onChange={(e) => setForm({ ...form, antiSnipingEnabled: e.target.checked })}
              />
              Enable 2-Minute Anti-Sniping Extension
            </label>
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={form.publishImmediately}
                onChange={(e) => setForm({ ...form, publishImmediately: e.target.checked })}
              />
              Publish Immediately (Live or Scheduled)
            </label>
          </div>

          <div className="flex flex-wrap items-center gap-2 sm:gap-3">
            <Button
              type="submit"
              size="sm"
              className="sm:h-10 sm:px-5 sm:text-xs"
              disabled={!selectedProduct || !selectedProductImage}
            >
              Create Auction
            </Button>
            <Button
              type="button"
              size="sm"
              variant="outline"
              className="sm:h-10 sm:px-5 sm:text-xs"
              onClick={() => setShowCreate(false)}
            >
              Cancel
            </Button>
          </div>
        </form>
      )}

      {/* Mobile Stacked Auction Cards */}
      <div className="space-y-3 md:hidden">
        {auctions.map((a) => {
          const product = typeof a.product === 'object' && a.product !== null ? a.product : null;
          const image =
            product?.images.find((item) => item.isPrimary)?.url ||
            product?.images[0]?.url ||
            a.mainImage;

          return (
            <div
              key={a._id}
              className="rounded-[4px] border border-border bg-white p-4 shadow-card space-y-3"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex min-w-0 items-center gap-3">
                  <Image
                    src={resolveImageUrl(image)}
                    alt={product?.title || a.title}
                    width={52}
                    height={52}
                    unoptimized
                    className="h-13 w-13 shrink-0 rounded-[3px] object-cover"
                  />
                  <div className="min-w-0">
                    <p className="line-clamp-2 text-xs font-semibold text-brown">{a.title}</p>
                    <p className="mt-0.5 truncate text-[11px] text-brown-muted">
                      {product?.title || a.artworkDetails.dimensions}
                      {product?.sku ? ` · ${product.sku}` : ''}
                    </p>
                  </div>
                </div>
                <Badge variant={a.status === 'live' ? 'terracotta' : 'champagne'}>
                  {formatStatusLabel(a.status)}
                </Badge>
              </div>

              <div className="grid grid-cols-2 gap-2 rounded-[3px] bg-ivory/70 p-2.5 text-[11px]">
                <div>
                  <span className="text-brown-muted">Current / Start</span>
                  <p className="font-semibold tabular-nums text-brown">
                    {formatINR(a.currentHighestBid > 0 ? a.currentHighestBid : a.startingBid)}
                  </p>
                </div>
                <div>
                  <span className="text-brown-muted">Bids · Increment</span>
                  <p className="font-semibold text-brown">
                    {a.totalBidsCount} bid(s) · {formatINR(a.minimumIncrement)}
                  </p>
                </div>
                <div className="col-span-2 text-brown-muted">
                  Ends: {formatDateTime(a.endTime)} · {a.durationDays} day(s)
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {a.status === 'draft' && (
                  <Button size="sm" variant="outline" onClick={() => void handlePublish(a._id)}>
                    <CheckCircle className="h-3.5 w-3.5" /> Publish
                  </Button>
                )}
                <Button size="sm" variant="outline" onClick={() => void loadParticipants(a)}>
                  <Users className="h-3.5 w-3.5" /> Bids ({a.totalBidsCount})
                </Button>
                {['awaiting_payment', 'ended_unsold', 'completed', 'cancelled'].includes(a.status) && (
                  <Button size="sm" variant="secondary" onClick={() => handleRelist(a)}>
                    <RotateCcw className="h-3.5 w-3.5" /> Relist (7D)
                  </Button>
                )}
                {['live', 'scheduled', 'draft'].includes(a.status) && (
                  <Button size="sm" variant="danger" onClick={() => void handleCancel(a._id)}>
                    <XCircle className="h-3.5 w-3.5" /> Cancel
                  </Button>
                )}
              </div>
            </div>
          );
        })}
        {auctions.length === 0 && (
          <div className="rounded-[4px] border border-border bg-white p-6 text-center text-xs text-brown-muted">
            No canvas auctions created yet.
          </div>
        )}
      </div>

      {/* Desktop Auction Table */}
      <div className="hidden overflow-x-auto rounded-[4px] border border-border bg-white shadow-card md:block">
        <table className="w-full text-left text-xs">
          <thead className="border-b border-border bg-ivory/70 text-brown-muted">
            <tr>
              <th className="px-4 py-3">Artwork Lot</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3">Current / Start Bid</th>
              <th className="px-4 py-3">Canvas Base Price</th>
              <th className="px-4 py-3">Bids</th>
              <th className="px-4 py-3">Schedule &amp; Duration</th>
              <th className="px-4 py-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border/70">
            {auctions.map((a) => {
              const product =
                typeof a.product === 'object' && a.product !== null ? a.product : null;
              const image =
                product?.images.find((item) => item.isPrimary)?.url ||
                product?.images[0]?.url ||
                a.mainImage;

              return (
                <tr key={a._id}>
                  <td className="px-4 py-3 font-semibold text-brown">
                    <div className="flex min-w-[220px] items-center gap-3">
                      <Image
                        src={resolveImageUrl(image)}
                        alt={product?.title || a.title}
                        width={48}
                        height={48}
                        unoptimized
                        className="h-12 w-12 rounded-[3px] object-cover"
                      />
                      <div>
                        <div className="flex items-center gap-2">
                          <Gavel className="h-3.5 w-3.5 shrink-0 text-terracotta" />
                          {a.title}
                        </div>
                        <p className="mt-1 text-[11px] font-normal text-brown-muted">
                          {product?.title || a.artworkDetails.dimensions}
                          {product?.sku ? ` · ${product.sku}` : ''}
                        </p>
                      </div>
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    <Badge variant={a.status === 'live' ? 'terracotta' : 'champagne'}>
                      {formatStatusLabel(a.status)}
                    </Badge>
                  </td>
                  <td className="px-4 py-3 tabular-nums font-semibold">
                    <div>{formatINR(a.currentHighestBid > 0 ? a.currentHighestBid : a.startingBid)}</div>
                    <div className="mt-1 text-[11px] font-normal text-brown-muted">
                      Increment: {formatINR(a.minimumIncrement)}
                      {a.reservePrice != null ? ` · Reserve: ${formatINR(a.reservePrice)}` : ''}
                    </div>
                  </td>
                  <td className="px-4 py-3 tabular-nums">
                    {product ? formatINR(product.basePrice) : '—'}
                  </td>
                  <td className="px-4 py-3">{a.totalBidsCount}</td>
                  <td className="px-4 py-3 whitespace-nowrap">
                    <div>Starts: {formatDateTime(a.startTime)}</div>
                    <div className="mt-1 text-brown-muted">
                      Ends: {formatDateTime(a.endTime)} · {a.durationDays} day(s)
                    </div>
                  </td>
                  <td className="px-4 py-3 text-right">
                    <div className="inline-flex gap-2">
                      {a.status === 'draft' && (
                        <Button size="sm" variant="outline" onClick={() => void handlePublish(a._id)}>
                          <CheckCircle className="h-3.5 w-3.5" /> Publish
                        </Button>
                      )}
                      <Button size="sm" variant="outline" onClick={() => void loadParticipants(a)}>
                        <Users className="h-3.5 w-3.5" /> Bids
                      </Button>
                      {['awaiting_payment', 'ended_unsold', 'completed', 'cancelled'].includes(a.status) && (
                        <Button size="sm" variant="secondary" onClick={() => handleRelist(a)}>
                          <RotateCcw className="h-3.5 w-3.5" /> Relist (7D)
                        </Button>
                      )}
                      {['live', 'scheduled', 'draft'].includes(a.status) && (
                        <Button size="sm" variant="danger" onClick={() => void handleCancel(a._id)}>
                          <XCircle className="h-3.5 w-3.5" /> Cancel
                        </Button>
                      )}
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {participants && (
        <div className="rounded-[4px] border border-border bg-white p-4 shadow-card sm:p-6">
          <div className="flex items-center justify-between border-b border-border pb-3">
            <h3 className="font-serif text-lg text-brown sm:text-xl">
              Participants &amp; Bids — {participants.auctionTitle}
            </h3>
            <button
              type="button"
              onClick={() => setParticipants(null)}
              className="text-xs text-brown-muted underline"
            >
              Close
            </button>
          </div>
          <div className="mt-4 space-y-2.5 text-xs">
            {participants.bids.map((b) => (
              <div
                key={b._id}
                className="flex flex-col gap-1 border-b border-border/50 pb-2 sm:flex-row sm:items-center sm:justify-between"
              >
                <span className="break-all">
                  <strong>{b.bidder?.name}</strong> ({b.bidder?.email})
                </span>
                <span className="font-semibold tabular-nums text-brown">
                  {formatINR(b.amount)} · {b.status}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
