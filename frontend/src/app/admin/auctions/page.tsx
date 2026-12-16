'use client';

import React, { useEffect, useState } from 'react';
import { Gavel, Plus, Users, XCircle, CheckCircle } from 'lucide-react';
import { Badge, Button, Input, Textarea } from '@/components/ui/primitives';
import { apiFetch } from '@/lib/api';
import { formatINR, formatStatusLabel } from '@/lib/utils';
import { useStoryArtStore } from '@/store/useStore';
import { Auction } from '@/types';

export default function AdminAuctionsPage() {
  const [auctions, setAuctions] = useState<Auction[]>([]);
  const [showCreate, setShowCreate] = useState(false);
  const [participants, setParticipants] = useState<{
    auctionTitle: string;
    bids: Array<{ _id: string; amount: number; status: string; bidder?: { name: string; email: string } }>;
  } | null>(null);

  const [form, setForm] = useState({
    title: '',
    description: '',
    artist: 'Story Art Atelier',
    medium: 'Oil on Belgian Linen',
    dimensions: '90 × 120 cm',
    mainImage: '/images/auction-mediterranean-dusk.jpg',
    startingBid: 15000,
    reservePrice: 18000,
    minimumIncrement: 1000,
    startTime: new Date().toISOString().slice(0, 16),
    durationDays: 7,
    antiSnipingEnabled: true,
    publishImmediately: true,
  });

  const pushToast = useStoryArtStore((s) => s.pushToast);

  const load = () => {
    apiFetch<Auction[]>('/admin/auctions').then((res) => setAuctions(res.data));
  };

  useEffect(() => {
    load();
  }, []);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch('/admin/auctions', {
        method: 'POST',
        body: JSON.stringify({
          title: form.title,
          description: form.description,
          artworkDetails: {
            artist: form.artist,
            medium: form.medium,
            dimensions: form.dimensions,
            yearCreated: '2026',
            editionInfo: 'Original 1 of 1',
            frameIncluded: 'Solid Walnut Floater Frame',
          },
          mainImage: form.mainImage,
          startingBid: Number(form.startingBid),
          reservePrice: Number(form.reservePrice),
          minimumIncrement: Number(form.minimumIncrement),
          startTime: new Date(form.startTime).toISOString(),
          durationDays: Number(form.durationDays),
          antiSnipingEnabled: form.antiSnipingEnabled,
          publishImmediately: form.publishImmediately,
        }),
      });
      setShowCreate(false);
      load();
      pushToast({ title: 'Seven Days Live Auction created', variant: 'success' });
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

  const loadParticipants = async (auction: Auction) => {
    const res = await apiFetch<typeof participants extends null ? never : NonNullable<typeof participants>['bids']>(
      `/admin/auctions/${auction._id}/participants`
    );
    setParticipants({ auctionTitle: auction.title, bids: res.data });
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <p className="text-xs text-brown-muted">
          Default auction duration is 7 days with optional 2-minute anti-sniping extensions.
        </p>
        <Button onClick={() => setShowCreate((s) => !s)}>
          <Plus className="h-4 w-4" /> Create 7-Day Auction
        </Button>
      </div>

      {showCreate && (
        <form
          onSubmit={handleCreate}
          className="space-y-4 rounded-[4px] border border-border bg-white p-6 shadow-card text-xs"
        >
          <h2 className="font-serif text-2xl font-medium text-brown">Schedule New Auction Lot</h2>
          <div className="grid gap-4 sm:grid-cols-2">
            <Input
              required
              placeholder="Auction Title *"
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
            />
            <Input
              required
              placeholder="Artwork Main Image URL"
              value={form.mainImage}
              onChange={(e) => setForm({ ...form, mainImage: e.target.value })}
            />
          </div>
          <Textarea
            required
            placeholder="Artwork Description & Provenance *"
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
              <label className="mb-1 block text-brown-muted">Starting Bid (₹)</label>
              <Input
                type="number"
                required
                value={form.startingBid}
                onChange={(e) => setForm({ ...form, startingBid: Number(e.target.value) })}
              />
            </div>
            <div>
              <label className="mb-1 block text-brown-muted">Reserve Price (₹)</label>
              <Input
                type="number"
                value={form.reservePrice}
                onChange={(e) => setForm({ ...form, reservePrice: Number(e.target.value) })}
              />
            </div>
            <div>
              <label className="mb-1 block text-brown-muted">Min Increment (₹)</label>
              <Input
                type="number"
                required
                value={form.minimumIncrement}
                onChange={(e) => setForm({ ...form, minimumIncrement: Number(e.target.value) })}
              />
            </div>
            <div>
              <label className="mb-1 block text-brown-muted">Start Date &amp; Time</label>
              <Input
                type="datetime-local"
                required
                value={form.startTime}
                onChange={(e) => setForm({ ...form, startTime: e.target.value })}
              />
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

          <div className="flex gap-3">
            <Button type="submit">Create Auction</Button>
            <Button type="button" variant="outline" onClick={() => setShowCreate(false)}>
              Cancel
            </Button>
          </div>
        </form>
      )}

      <div className="overflow-x-auto rounded-[4px] border border-border bg-white shadow-card">
        <table className="w-full text-left text-xs">
          <thead className="border-b border-border bg-ivory/70 text-brown-muted">
            <tr>
              <th className="px-4 py-3">Artwork Lot</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3">Current / Start Bid</th>
              <th className="px-4 py-3">Bids</th>
              <th className="px-4 py-3">End Time</th>
              <th className="px-4 py-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border/70">
            {auctions.map((a) => (
              <tr key={a._id}>
                <td className="px-4 py-3 font-semibold text-brown">
                  <div className="flex items-center gap-2">
                    <Gavel className="h-3.5 w-3.5 text-terracotta" />
                    {a.title}
                  </div>
                </td>
                <td className="px-4 py-3">
                  <Badge variant={a.status === 'live' ? 'terracotta' : 'champagne'}>
                    {formatStatusLabel(a.status)}
                  </Badge>
                </td>
                <td className="px-4 py-3 tabular-nums font-semibold">
                  {formatINR(a.currentHighestBid > 0 ? a.currentHighestBid : a.startingBid)}
                </td>
                <td className="px-4 py-3">{a.totalBidsCount}</td>
                <td className="px-4 py-3">{new Date(a.endTime).toLocaleDateString('en-IN')}</td>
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
                    {['live', 'scheduled', 'draft'].includes(a.status) && (
                      <Button size="sm" variant="danger" onClick={() => void handleCancel(a._id)}>
                        <XCircle className="h-3.5 w-3.5" /> Cancel
                      </Button>
                    )}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {participants && (
        <div className="rounded-[4px] border border-border bg-white p-6 shadow-card">
          <div className="flex items-center justify-between border-b border-border pb-3">
            <h3 className="font-serif text-xl text-brown">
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
          <div className="mt-4 space-y-2 text-xs">
            {participants.bids.map((b) => (
              <div key={b._id} className="flex justify-between border-b border-border/50 pb-2">
                <span>
                  <strong>{b.bidder?.name}</strong> ({b.bidder?.email})
                </span>
                <span className="font-semibold">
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
