'use client';

import React, { useEffect, useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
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
  const [discountValue, setDiscountValue] = useState(15);
  const [minCartValue, setMinCartValue] = useState(2000);
  const [expiryDate, setExpiryDate] = useState(
    new Date(Date.now() + 30 * 86400000).toISOString().slice(0, 10)
  );
  const pushToast = useStoryArtStore((s) => s.pushToast);

  const load = () => {
    apiFetch<CouponRow[]>('/admin/coupons')
      .then((res) => setCoupons(res.data))
      .catch((err) =>
        pushToast({
          title: 'Could not load coupons',
          description: err instanceof Error ? err.message : undefined,
          variant: 'error',
        })
      );
  };

  useEffect(() => {
    load();
  }, []);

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
          minCartValue: Number(minCartValue),
          startDate: new Date().toISOString(),
          expiryDate: new Date(expiryDate).toISOString(),
        }),
      });
      setCode('');
      setDescription('');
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

  return (
    <div className="space-y-6">
      <form
        onSubmit={handleCreate}
        className="grid gap-3 rounded-[4px] border border-border bg-white p-5 shadow-card sm:grid-cols-12 text-xs"
      >
        <div className="sm:col-span-2">
          <Input
            required
            placeholder="Code (e.g. ART15)"
            value={code}
            onChange={(e) => setCode(e.target.value.toUpperCase())}
          />
        </div>
        <div className="sm:col-span-2">
          <Input
            required
            placeholder="Description"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
          />
        </div>
        <div className="sm:col-span-2">
          <select
            value={discountType}
            onChange={(e) => setDiscountType(e.target.value as 'percentage' | 'fixed')}
            className="h-11 w-full rounded-[3px] border border-border bg-white px-2"
          >
            <option value="percentage">Percentage %</option>
            <option value="fixed">Fixed ₹</option>
          </select>
        </div>
        <div className="sm:col-span-1">
          <Input
            type="number"
            required
            value={discountValue}
            onChange={(e) => setDiscountValue(Number(e.target.value))}
          />
        </div>
        <div className="sm:col-span-1">
          <Input
            type="number"
            placeholder="Min Cart"
            value={minCartValue}
            onChange={(e) => setMinCartValue(Number(e.target.value))}
          />
        </div>
        <div className="sm:col-span-2">
          <Input
            type="date"
            required
            aria-label="Expiry Date"
            value={expiryDate}
            onChange={(e) => setExpiryDate(e.target.value)}
          />
        </div>
        <div className="sm:col-span-2">
          <Button type="submit" className="w-full">
            <Plus className="h-4 w-4" /> Create
          </Button>
        </div>
      </form>

      <div className="overflow-x-auto rounded-[4px] border border-border bg-white shadow-card">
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
                  <Badge variant={c.isActive ? 'sage' : 'champagne'}>
                    {c.isActive ? 'Active' : 'Inactive'}
                  </Badge>
                </td>
                <td className="px-4 py-3 text-right">
                  <button
                    type="button"
                    onClick={async () => {
                      await apiFetch(`/admin/coupons/${c._id}`, { method: 'DELETE' });
                      load();
                    }}
                    className="text-[#9E4747]"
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
