'use client';

import React, { useEffect, useState } from 'react';
import { MapPin, Plus, Trash2 } from 'lucide-react';
import { IndiaStateCityPinFields } from '@/components/checkout/IndiaStateCityPinFields';
import { Badge, Button, Input } from '@/components/ui/primitives';
import { isValidIndianPinCode } from '@/data/indiaLocations';
import { apiFetch } from '@/lib/api';
import { useStoryArtStore } from '@/store/useStore';
import { AddressRecord } from '@/types';

export default function AccountAddressesPage() {
  const [addresses, setAddresses] = useState<AddressRecord[]>([]);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({
    label: 'Home',
    fullName: '',
    phone: '',
    line1: '',
    line2: '',
    city: '',
    state: '',
    postalCode: '',
    country: 'India',
    isDefaultShipping: true,
  });
  const pushToast = useStoryArtStore((s) => s.pushToast);

  const load = () => {
    apiFetch<AddressRecord[]>('/addresses').then((res) => setAddresses(res.data));
  };

  useEffect(() => {
    load();
  }, []);

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.state.trim() || !form.city.trim()) {
      pushToast({
        title: 'State & City required',
        description: 'Please choose your State and City from the dropdown lists.',
        variant: 'error',
      });
      return;
    }
    if (!isValidIndianPinCode(form.postalCode)) {
      pushToast({
        title: 'Mandatory PIN Code required',
        description: 'Please enter a valid 6-digit Indian PIN code.',
        variant: 'error',
      });
      return;
    }
    try {
      await apiFetch('/addresses', { method: 'POST', body: JSON.stringify(form) });
      setShowForm(false);
      setForm({
        label: 'Home',
        fullName: '',
        phone: '',
        line1: '',
        line2: '',
        city: '',
        state: '',
        postalCode: '',
        country: 'India',
        isDefaultShipping: true,
      });
      load();
      pushToast({ title: 'Address saved', variant: 'success' });
    } catch (err) {
      pushToast({
        title: 'Save failed',
        description: err instanceof Error ? err.message : undefined,
        variant: 'error',
      });
    }
  };

  const handleDelete = async (id: string) => {
    await apiFetch(`/addresses/${id}`, { method: 'DELETE' });
    load();
  };

  return (
    <div className="w-full min-w-0 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-4">
        <div>
          <h1 className="font-serif text-3xl font-medium text-brown">Saved Addresses</h1>
          <p className="mt-1 text-sm text-brown-muted">Manage delivery &amp; billing addresses.</p>
        </div>
        <Button size="sm" onClick={() => setShowForm((s) => !s)}>
          <Plus className="h-4 w-4" /> Add Address
        </Button>
      </div>

      {showForm && (
        <form
          onSubmit={handleAdd}
          className="space-y-3 rounded-[4px] border border-border bg-white p-6 shadow-card"
        >
          <div className="grid min-w-0 grid-cols-1 gap-3 sm:grid-cols-3">
            <Input
              required
              placeholder="Label (Home, Studio)"
              value={form.label}
              onChange={(e) => setForm({ ...form, label: e.target.value })}
            />
            <Input
              required
              placeholder="Recipient Full Name"
              value={form.fullName}
              onChange={(e) => setForm({ ...form, fullName: e.target.value })}
            />
            <Input
              required
              placeholder="Phone"
              value={form.phone}
              onChange={(e) => setForm({ ...form, phone: e.target.value })}
            />
          </div>
          <Input
            required
            placeholder="Address Line 1"
            value={form.line1}
            onChange={(e) => setForm({ ...form, line1: e.target.value })}
          />
          <Input
            placeholder="Address Line 2 (Optional)"
            value={form.line2}
            onChange={(e) => setForm({ ...form, line2: e.target.value })}
          />
          <IndiaStateCityPinFields
            state={form.state}
            city={form.city}
            postalCode={form.postalCode}
            onChange={(patch) => setForm((prev) => ({ ...prev, ...patch }))}
          />
          <Button type="submit" size="sm">
            Save Address
          </Button>
        </form>
      )}

      <div className="grid min-w-0 grid-cols-1 gap-4 sm:grid-cols-2">
        {addresses.map((addr) => (
          <div
            key={addr._id}
            className="flex min-w-0 flex-col justify-between rounded-[4px] border border-border bg-white p-4 shadow-card sm:p-5"
          >
            <div>
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 font-semibold text-brown">
                  <MapPin className="h-4 w-4 text-terracotta" /> {addr.label}
                </span>
                {addr.isDefaultShipping && <Badge variant="sage">Default</Badge>}
              </div>
              <p className="mt-2 text-sm text-brown">{addr.fullName}</p>
              <p className="text-xs text-brown-muted">
                {addr.line1}
                {addr.line2 ? `, ${addr.line2}` : ''}
              </p>
              <p className="text-xs text-brown-muted">
                {addr.city}, {addr.state} {addr.postalCode}, {addr.country}
              </p>
              <p className="mt-1 text-xs text-brown-muted">{addr.phone}</p>
            </div>
            <div className="mt-4 flex justify-end">
              <button
                type="button"
                onClick={() => void handleDelete(addr._id)}
                className="inline-flex items-center gap-1 text-xs text-[#9E4747] hover:underline"
              >
                <Trash2 className="h-3.5 w-3.5" /> Delete
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
