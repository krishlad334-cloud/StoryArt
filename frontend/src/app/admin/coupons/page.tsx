'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { GalleryDatePicker } from '@/components/ui/GalleryDatePicker';
import { GallerySelect } from '@/components/ui/GallerySelect';
import { Badge, Button, Input } from '@/components/ui/primitives';
import { apiFetch } from '@/lib/api';
import { formatDate, formatINR } from '@/lib/utils';
import { useStoryArtStore } from '@/store/useStore';

interface CouponRow {
  _id: string;
  code: string;
  description: string;
  discountType: 'percentage' | 'fixed';
  discountValue: number;
  minCartValue: number;
  usedCount: number;
  expiryDate: string;
  isActive: boolean;
}

export default function AdminCouponsPage() {
  const [coupons, setCoupons] = useState<CouponRow[]>([]);
  const [code, setCode] = useState('');
  const [description, setDescription] = useState('');
  const [discountType, setDiscountType] = useState<'percentage' | 'fixed'>('percentage');
  const [discountValue, setDiscountValue] = useState('');
  const [minCartValue, setMinCartValue] = useState('');
  const [expiryDate, setExpiryDate] = useState(
    new Date(Date.now() + 30 * 86400000).toISOString().slice(0, 10)
  );
  const pushToast = useStoryArtStore((s) => s.pushToast);

  const load = useCallback(() => {
    apiFetch<CouponRow[]>('/admin/coupons')
      .then((res) => setCoupons(res.data))
      .catch((err) =>
        pushToast({
          title: 'Could not load coupons',
          description: err instanceof Error ? err.message : undefined,
          variant: 'error',
        })
      );
  }, [pushToast]);

  useEffect(() => {
    load();
  }, [load]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch('/admin/coupons', {
        method: 'POST',
        body: JSON.stringify({
          code,
          description,
          discountType,
          discountValue: Number(discountValue),
          minCartValue: Number(minCartValue || 0),
          startDate: new Date().toISOString(),
          expiryDate: new Date(expiryDate).toISOString(),
        }),
      });
      setCode('');
      setDescription('');
      setDiscountValue('');
      setMinCartValue('');
      load();
      pushToast({ title: 'Coupon created', variant: 'success' });
    } catch (err) {
      pushToast({
        title: 'Creation failed',
        description: err instanceof Error ? err.message : undefined,
        variant: 'error',
      });
    }
  };

  const toggleCouponActive = async (c: CouponRow) => {
    try {
      await apiFetch(`/admin/coupons/${c._id}`, {
        method: 'PATCH',
        body: JSON.stringify({ isActive: !c.isActive }),
      });
      load();
      pushToast({
        title: `Coupon ${c.code} ${!c.isActive ? 'activated' : 'paused'}`,
        variant: 'success',
      });
    } catch (err) {
      pushToast({
        title: 'Status update failed',
        description: err instanceof Error ? err.message : undefined,
        variant: 'error',
      });
    }
  };

  const handleDeleteCoupon = async (c: CouponRow) => {
    if (!window.confirm(`Delete coupon "${c.code}"?`)) return;
    try {
      await apiFetch(`/admin/coupons/${c._id}`, { method: 'DELETE' });
      load();
      pushToast({ title: `Coupon ${c.code} deleted`, variant: 'success' });
    } catch (err) {
      pushToast({
        title: 'Delete failed',
        description: err instanceof Error ? err.message : undefined,
        variant: 'error',
      });
    }
  };

  return (
    <div className="space-y-6">
      <form
        onSubmit={handleCreate}
        className="grid grid-cols-1 gap-3 rounded-[4px] border border-border bg-white p-5 text-xs shadow-card sm:grid-cols-2 lg:grid-cols-12"
      >
        <div className="lg:col-span-2">
          <Input
            required
            placeholder="Code (e.g. ART15)"
            value={code}
            onChange={(e) => setCode(e.target.value.toUpperCase())}
          />
        </div>
        <div className="lg:col-span-2">
          <Input
            required
            placeholder="Description"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
          />
        </div>
        <div className="lg:col-span-2">
          <GallerySelect
            value={discountType}
            onChange={(val) => setDiscountType(val as 'percentage' | 'fixed')}
            ariaLabel="Discount type"
            options={[
              { value: 'percentage', label: 'Percentage %' },
              { value: 'fixed', label: 'Fixed ₹' },
            ]}
          />
        </div>
        <div className="lg:col-span-1">
          <Input
            type="number"
            required
            aria-label="Discount Value"
            placeholder="Value (e.g. 15)"
            value={discountValue}
            onChange={(e) => setDiscountValue(e.target.value)}
          />
        </div>
        <div className="lg:col-span-1">
          <Input
            type="number"
            aria-label="Minimum Cart"
            placeholder="Min ₹ (0)"
            value={minCartValue}
            onChange={(e) => setMinCartValue(e.target.value)}
          />
        </div>
        <div className="lg:col-span-2">
          <GalleryDatePicker
            size="lg"
            required
            ariaLabel="Expiry Date"
            placeholder="Expiry Date"
            value={expiryDate}
            onChange={(val) => setExpiryDate(val)}
          />
        </div>
        <div className="sm:col-span-2 lg:col-span-2">
          <Button
            type="submit"
            size="sm"
            className="w-auto whitespace-nowrap px-4 sm:h-11 sm:w-full"
          >
            <Plus className="h-3.5 w-3.5 shrink-0 sm:h-4 sm:w-4" strokeWidth={2.25} /> Create
          </Button>
        </div>
      </form>

      {/* Mobile Coupon Cards */}
      <div className="space-y-3 md:hidden">
        {coupons.map((c) => (
          <div key={c._id} className="rounded-[4px] border border-border bg-white p-4 shadow-card space-y-2.5 text-xs">
            <div className="flex items-center justify-between gap-2">
              <span className="font-mono text-sm font-semibold text-brown">{c.code}</span>
              <button type="button" onClick={() => void toggleCouponActive(c)}>
                <Badge variant={c.isActive ? 'sage' : 'champagne'}>
                  {c.isActive ? 'Active' : 'Inactive'}
                </Badge>
              </button>
            </div>
            <p className="text-brown-muted">{c.description}</p>
            <div className="grid grid-cols-2 gap-2 rounded-[3px] bg-ivory/70 p-2.5">
              <div>
                <span className="text-brown-muted">Discount</span>
                <p className="font-semibold text-brown">
                  {c.discountType === 'percentage' ? `${c.discountValue}%` : formatINR(c.discountValue)}
                </p>
              </div>
              <div>
                <span className="text-brown-muted">Min Cart</span>
                <p className="font-semibold text-brown">{formatINR(c.minCartValue)}</p>
              </div>
              <div>
                <span className="text-brown-muted">Used</span>
                <p className="font-semibold text-brown">{c.usedCount}</p>
              </div>
              <div>
                <span className="text-brown-muted">Expiry</span>
                <p className="font-semibold text-brown">{formatDate(c.expiryDate)}</p>
              </div>
            </div>
            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => void handleDeleteCoupon(c)}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-[#9E4747]"
              >
                <Trash2 className="h-3.5 w-3.5" /> Remove Coupon
              </button>
            </div>
          </div>
        ))}
        {coupons.length === 0 && (
          <div className="rounded-[4px] border border-border bg-white p-6 text-center text-xs text-brown-muted">
            No active coupons created yet.
          </div>
        )}
      </div>

      <div className="hidden overflow-x-auto rounded-[4px] border border-border bg-white shadow-card md:block">
        <table className="w-full text-left text-xs">
          <thead className="border-b border-border bg-ivory/70 text-brown-muted">
            <tr>
              <th className="px-4 py-3">Code</th>
              <th className="px-4 py-3">Discount</th>
              <th className="px-4 py-3">Min Cart</th>
              <th className="px-4 py-3">Used</th>
              <th className="px-4 py-3">Expiry</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3 text-right">Delete</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border/70">
            {coupons.map((c) => (
              <tr key={c._id}>
                <td className="px-4 py-3 font-mono font-semibold text-brown">{c.code}</td>
                <td className="px-4 py-3">
                  {c.discountType === 'percentage' ? `${c.discountValue}%` : formatINR(c.discountValue)}
                </td>
                <td className="px-4 py-3">{formatINR(c.minCartValue)}</td>
                <td className="px-4 py-3">{c.usedCount}</td>
                <td className="px-4 py-3">{formatDate(c.expiryDate)}</td>
                <td className="px-4 py-3">
                  <button type="button" onClick={() => void toggleCouponActive(c)} title="Toggle status">
                    <Badge variant={c.isActive ? 'sage' : 'champagne'}>
                      {c.isActive ? 'Active' : 'Inactive'}
                    </Badge>
                  </button>
                </td>
                <td className="px-4 py-3 text-right">
                  <button
                    type="button"
                    onClick={() => void handleDeleteCoupon(c)}
                    className="text-[#9E4747]"
                    aria-label={`Delete coupon ${c.code}`}
                  >
                    <Trash2 className="inline h-4 w-4" />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
