'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { Upload, Shield, KeyRound, FileLock2, LockKeyhole, Sliders } from 'lucide-react';
import { GallerySelect } from '@/components/ui/GallerySelect';
import { Badge, Button, Input } from '@/components/ui/primitives';
import { apiFetch, setStoredAuthTokens } from '@/lib/api';
import { formatBytes, formatDateTime } from '@/lib/utils';
import { useStoryArtStore } from '@/store/useStore';
import { User } from '@/types';

export default function AdminSettingsPage() {
  const user = useStoryArtStore((s) => s.user);
  const setUser = useStoryArtStore((s) => s.setUser);
  const pushToast = useStoryArtStore((s) => s.pushToast);

  const [credName, setCredName] = useState(user?.name || '');
  const [credEmail, setCredEmail] = useState(user?.email || '');
  const [credUsername, setCredUsername] = useState(user?.username || '');
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [savingCreds, setSavingCreds] = useState(false);

  const [staff, setStaff] = useState<
    Array<{ _id: string; name: string; email: string; role: string }>
  >([]);
  const [platformSettings, setPlatformSettings] = useState({
    brand_name: '',
    brand_tagline: '',
    studio_legal_name: '',
    studio_gstin: '',
    studio_hsn_code: '',
    whatsapp_number: '',
    tax_rate_percent: '',
    free_shipping_threshold: '',
    default_shipping_fee: '',
    cod_max_order_amount: '',
    auction_payment_deadline_hours: '',
  });
  const [settingsLoaded, setSettingsLoaded] = useState(false);
  const [savingPlatform, setSavingPlatform] = useState(false);
  const [auditLogs, setAuditLogs] = useState<
    Array<{ _id: string; action: string; resourceType: string; actorRole: string; createdAt: string; actor?: { email: string } }>
  >([]);
  const [assets, setAssets] = useState<
    Array<{ _id: string; title: string; fileFormat: string; fileSizeBytes: number }>
  >([]);
  const [grants, setGrants] = useState<
    Array<{ _id: string; isRevoked: boolean; downloadsUsed: number; maxDownloads: number; user?: { email: string }; order?: { orderNumber: string } }>
  >([]);

  const [newStaff, setNewStaff] = useState({
    name: '',
    email: '',
    mobile: '',
    password: '',
    role: 'product_manager',
  });

  const [assetTitle, setAssetTitle] = useState('');
  const [assetFile, setAssetFile] = useState<File | null>(null);

  const canReadSettings =
    user?.role === 'super_admin' || Boolean(user?.permissions?.includes('settings:read'));
  const canReadDigitalAssets =
    user?.role === 'super_admin' || Boolean(user?.permissions?.includes('digital_assets:read'));
  const canWriteDigitalAssets =
    user?.role === 'super_admin' || Boolean(user?.permissions?.includes('digital_assets:write'));

  const loadAll = useCallback(() => {
    if (user?.role === 'super_admin') {
      apiFetch<typeof staff>('/admin/roles')
        .then((res) => setStaff(res.data))
        .catch(() => undefined);
      apiFetch<typeof auditLogs>('/admin/audit-logs')
        .then((res) => setAuditLogs(res.data))
        .catch(() => undefined);
    }
    if (canReadSettings) {
      apiFetch<{
        settings: Array<{ key: string; value: unknown }>;
      }>('/admin/settings')
        .then((res) => {
          const list = res.data.settings || [];
          const map = new Map(list.map((item) => [item.key, String(item.value ?? '')]));
          setPlatformSettings({
            brand_name: map.get('brand_name') ?? '',
            brand_tagline: map.get('brand_tagline') ?? '',
            studio_legal_name: map.get('studio_legal_name') ?? '',
            studio_gstin: map.get('studio_gstin') ?? '',
            studio_hsn_code: map.get('studio_hsn_code') ?? '',
            whatsapp_number: map.get('whatsapp_number') ?? '',
            tax_rate_percent: map.get('tax_rate_percent') ?? '',
            free_shipping_threshold: map.get('free_shipping_threshold') ?? '',
            default_shipping_fee: map.get('default_shipping_fee') ?? '',
            cod_max_order_amount: map.get('cod_max_order_amount') ?? '',
            auction_payment_deadline_hours: map.get('auction_payment_deadline_hours') ?? '',
          });
          setSettingsLoaded(true);
        })
        .catch(() => setSettingsLoaded(true));
    }
    if (canReadDigitalAssets) {
      apiFetch<{ assets: typeof assets; grants: typeof grants }>('/admin/digital-assets')
        .then((res) => {
          setAssets(res.data.assets);
          setGrants(res.data.grants);
        })
        .catch(() => undefined);
    }
  }, [user?.role, canReadSettings, canReadDigitalAssets]);

  useEffect(() => {
    if (user) {
      setCredName(user.name || '');
      setCredEmail(user.email || '');
      setCredUsername(user.username || '');
    }
  }, [user]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const handleUpdateCredentials = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newPassword && newPassword !== confirmPassword) {
      pushToast({ title: 'New passwords do not match', variant: 'error' });
      return;
    }

    setSavingCreds(true);
    try {
      const payload: Record<string, string> = { currentPassword };
      if (credName.trim() && credName.trim() !== user?.name) payload.name = credName.trim();
      if (credEmail.trim().toLowerCase() !== (user?.email || '').toLowerCase()) {
        payload.email = credEmail.trim().toLowerCase();
      }
      if (credUsername.trim().toLowerCase() && credUsername.trim().toLowerCase() !== (user?.username || '').toLowerCase()) {
        payload.username = credUsername.trim().toLowerCase();
      }
      if (newPassword) payload.newPassword = newPassword;

      if (Object.keys(payload).length === 1) {
        pushToast({ title: 'No credential changes detected', variant: 'default' });
        setSavingCreds(false);
        return;
      }

      const res = await apiFetch<{ user: User; accessToken?: string; refreshToken?: string }>(
        '/admin/account/credentials',
        {
          method: 'PATCH',
          body: JSON.stringify(payload),
        }
      );

      if (res.data.accessToken || res.data.refreshToken) {
        setStoredAuthTokens(res.data.accessToken, res.data.refreshToken, res.data.user.role);
      }
      setUser(res.data.user);
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      loadAll();
      pushToast({
        title: 'Admin email & security updated',
        description: `Signed in as ${res.data.user.email}`,
        variant: 'success',
      });
    } catch (err) {
      pushToast({
        title: 'Credential update failed',
        description: err instanceof Error ? err.message : undefined,
        variant: 'error',
      });
    } finally {
      setSavingCreds(false);
    }
  };

  const handleAddStaff = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch('/admin/staff', {
        method: 'POST',
        body: JSON.stringify(newStaff),
      });
      setNewStaff({ name: '', email: '', mobile: '+91 98000 00000', password: '', role: 'product_manager' });
      loadAll();
      pushToast({ title: 'Admin staff member created', variant: 'success' });
    } catch (err) {
      pushToast({
        title: 'Failed to create staff',
        description: err instanceof Error ? err.message : undefined,
        variant: 'error',
      });
    }
  };

  const handleSavePlatformSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingPlatform(true);
    try {
      await apiFetch('/admin/settings', {
        method: 'PATCH',
        body: JSON.stringify({
          settings: [
            {
              key: 'brand_name',
              group: 'general',
              value: platformSettings.brand_name.trim() || 'STORY ART',
              description: 'Brand display title',
            },
            {
              key: 'brand_tagline',
              group: 'general',
              value: platformSettings.brand_tagline.trim(),
              description: 'Official tagline',
            },
            {
              key: 'studio_legal_name',
              group: 'general',
              value: platformSettings.studio_legal_name.trim() || 'Story Art Studio',
              description: 'Legal registered business name on invoices',
            },
            {
              key: 'studio_gstin',
              group: 'tax',
              value: platformSettings.studio_gstin.trim().toUpperCase(),
              description: 'Registered Indian GSTIN printed on Tax Invoices',
            },
            {
              key: 'studio_hsn_code',
              group: 'tax',
              value: platformSettings.studio_hsn_code.trim(),
              description: 'Default HSN/SAC code for artworks & blinds',
            },
            {
              key: 'whatsapp_number',
              group: 'general',
              value: platformSettings.whatsapp_number.replace(/[^0-9]/g, ''),
              description: 'Curator WhatsApp inquiry phone number',
            },
            {
              key: 'tax_rate_percent',
              group: 'tax',
              value: Math.max(0, Number(platformSettings.tax_rate_percent) || 0),
              description: 'Default GST percentage',
            },
            {
              key: 'free_shipping_threshold',
              group: 'shipping',
              value: Math.max(0, Number(platformSettings.free_shipping_threshold) || 0),
              description: 'Free standard shipping threshold (INR)',
            },
            {
              key: 'default_shipping_fee',
              group: 'shipping',
              value: Math.max(0, Number(platformSettings.default_shipping_fee) || 0),
              description: 'Standard shipping fee (INR)',
            },
            {
              key: 'cod_max_order_amount',
              group: 'shipping',
              value: Math.max(0, Number(platformSettings.cod_max_order_amount) || 0),
              description: 'Maximum eligible order total for COD (0 = unlimited)',
            },
            {
              key: 'auction_payment_deadline_hours',
              group: 'auction',
              value: Math.max(1, Number(platformSettings.auction_payment_deadline_hours) || 24),
              description: 'Winner payment window hours',
            },
          ],
        }),
      });
      loadAll();
      pushToast({
        title: 'Storefront tax & shipping settings saved',
        description: 'Cart & Checkout calculations updated immediately.',
        variant: 'success',
      });
    } catch (err) {
      pushToast({
        title: 'Could not save storefront settings',
        description: err instanceof Error ? err.message : undefined,
        variant: 'error',
      });
    } finally {
      setSavingPlatform(false);
    }
  };

  const handleUploadAsset = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!assetFile) return;
    const fd = new FormData();
    fd.append('title', assetTitle || assetFile.name);
    fd.append('file', assetFile);
    await apiFetch('/admin/digital-assets', { method: 'POST', body: fd });
    setAssetTitle('');
    setAssetFile(null);
    loadAll();
    pushToast({ title: 'Digital master stored in private vault', variant: 'success' });
  };

  const handleRevokeGrant = async (id: string) => {
    await apiFetch(`/admin/download-grants/${id}/revoke`, {
      method: 'POST',
      body: JSON.stringify({ reason: 'Revoked by admin' }),
    });
    loadAll();
    pushToast({ title: 'Download grant revoked' });
  };

  return (
    <div className="space-y-8">
      {/* Admin Account Credentials (Email, Login ID & Password) */}
      <div className="space-y-5 rounded-[4px] border border-border bg-white p-5 shadow-card sm:p-6">
        <div className="border-b border-border/70 pb-3">
          <h2 className="flex items-center gap-2 font-serif text-xl font-medium text-brown sm:text-2xl">
            <LockKeyhole className="h-5 w-5 text-terracotta" /> Administrator Email &amp; Password
          </h2>
          <p className="mt-1 text-xs text-brown-muted">
            Change your Administrator login email, short login ID, or password. Existing sessions refresh automatically upon save.
          </p>
        </div>

        <form onSubmit={handleUpdateCredentials} className="grid gap-4 text-xs sm:grid-cols-2 lg:grid-cols-3">
          <div>
            <label className="mb-1 block font-medium text-brown">Display Name</label>
            <Input
              required
              minLength={2}
              value={credName}
              onChange={(e) => setCredName(e.target.value)}
              placeholder="Administrator Name"
            />
          </div>
          <div>
            <label className="mb-1 block font-medium text-brown">Admin Login Email</label>
            <Input
              type="email"
              required
              value={credEmail}
              onChange={(e) => setCredEmail(e.target.value)}
              placeholder="jone@gmail.com"
            />
          </div>
          <div>
            <label className="mb-1 block font-medium text-brown">Admin Login ID (optional)</label>
            <Input
              minLength={3}
              maxLength={32}
              pattern="^[a-zA-Z0-9._-]+$"
              value={credUsername}
              onChange={(e) => setCredUsername(e.target.value)}
              placeholder="e.g. curator.admin"
            />
          </div>
          <div>
            <label className="mb-1 block font-medium text-brown">Current Password *</label>
            <Input
              type="password"
              required
              autoComplete="current-password"
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              placeholder="Required to confirm changes"
            />
          </div>
          <div>
            <label className="mb-1 block font-medium text-brown">New Password (min 8 chars)</label>
            <Input
              type="password"
              minLength={8}
              autoComplete="new-password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              placeholder="Leave blank to keep current password"
            />
          </div>
          <div>
            <label className="mb-1 block font-medium text-brown">Confirm New Password</label>
            <Input
              type="password"
              minLength={8}
              autoComplete="new-password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder="Repeat new password"
            />
          </div>
          <div className="sm:col-span-2 lg:col-span-3">
            <Button type="submit" disabled={savingCreds} size="sm">
              {savingCreds ? 'Updating Credentials...' : 'Save Admin Credentials'}
            </Button>
          </div>
        </form>
      </div>

      {/* Storefront Tax, Shipping & Auction Policy Settings */}
      {canReadSettings && (
      <div className="space-y-5 rounded-[4px] border border-border bg-white p-5 shadow-card sm:p-6">
        <div className="border-b border-border/70 pb-3">
          <h2 className="flex items-center gap-2 font-serif text-xl font-medium text-brown sm:text-2xl">
            <Sliders className="h-5 w-5 text-terracotta" /> Storefront, GST Tax &amp; Shipping Settings
          </h2>
          <p className="mt-1 text-xs text-brown-muted">
            Values saved here apply immediately across Shopping Bag estimates, Checkout shipping rules, and Tax Invoices.
          </p>
        </div>

        <form onSubmit={handleSavePlatformSettings} className="grid gap-4 text-xs sm:grid-cols-2 lg:grid-cols-3">
          <div>
            <label className="mb-1 block font-medium text-brown">Brand Display Name</label>
            <Input
              required
              value={platformSettings.brand_name}
              onChange={(e) =>
                setPlatformSettings((prev) => ({ ...prev, brand_name: e.target.value }))
              }
            />
          </div>
          <div>
            <label className="mb-1 block font-medium text-brown">Legal Business Name (Invoice)</label>
            <Input
              placeholder="Story Art Studio"
              value={platformSettings.studio_legal_name}
              onChange={(e) =>
                setPlatformSettings((prev) => ({ ...prev, studio_legal_name: e.target.value }))
              }
            />
          </div>
          <div>
            <label className="mb-1 block font-medium text-brown">Brand Tagline</label>
            <Input
              value={platformSettings.brand_tagline}
              onChange={(e) =>
                setPlatformSettings((prev) => ({ ...prev, brand_tagline: e.target.value }))
              }
            />
          </div>
          <div>
            <label className="mb-1 block font-medium text-brown">Studio GSTIN (Optional)</label>
            <Input
              maxLength={15}
              placeholder="e.g. 24XXXXX0000X1ZX (Gujarat)"
              value={platformSettings.studio_gstin}
              onChange={(e) =>
                setPlatformSettings((prev) => ({ ...prev, studio_gstin: e.target.value.toUpperCase() }))
              }
            />
          </div>
          <div>
            <label className="mb-1 block font-medium text-brown">Default HSN Code</label>
            <Input
              maxLength={12}
              placeholder="e.g. 9701 or 4911"
              value={platformSettings.studio_hsn_code}
              onChange={(e) =>
                setPlatformSettings((prev) => ({ ...prev, studio_hsn_code: e.target.value }))
              }
            />
          </div>
          <div>
            <label className="mb-1 block font-medium text-brown">Curator WhatsApp Number</label>
            <Input
              maxLength={15}
              placeholder="e.g. 919924440196"
              value={platformSettings.whatsapp_number}
              onChange={(e) =>
                setPlatformSettings((prev) => ({ ...prev, whatsapp_number: e.target.value }))
              }
            />
          </div>
          <div>
            <label className="mb-1 block font-medium text-brown">GST Tax Rate (%)</label>
            <Input
              type="number"
              min={0}
              max={40}
              step={0.5}
              value={platformSettings.tax_rate_percent}
              onChange={(e) =>
                setPlatformSettings((prev) => ({ ...prev, tax_rate_percent: e.target.value }))
              }
            />
          </div>
          <div>
            <label className="mb-1 block font-medium text-brown">Free Shipping Above (₹)</label>
            <Input
              type="number"
              min={0}
              step={50}
              value={platformSettings.free_shipping_threshold}
              onChange={(e) =>
                setPlatformSettings((prev) => ({
                  ...prev,
                  free_shipping_threshold: e.target.value,
                }))
              }
            />
          </div>
          <div>
            <label className="mb-1 block font-medium text-brown">Standard Shipping Fee (₹)</label>
            <Input
              type="number"
              min={0}
              step={10}
              value={platformSettings.default_shipping_fee}
              onChange={(e) =>
                setPlatformSettings((prev) => ({ ...prev, default_shipping_fee: e.target.value }))
              }
            />
          </div>
          <div>
            <label className="mb-1 block font-medium text-brown">Max COD Limit (₹, 0 = Unlimited)</label>
            <Input
              type="number"
              min={0}
              step={500}
              value={platformSettings.cod_max_order_amount}
              onChange={(e) =>
                setPlatformSettings((prev) => ({ ...prev, cod_max_order_amount: e.target.value }))
              }
            />
          </div>
          <div>
            <label className="mb-1 block font-medium text-brown">Auction Payment Window (Hours)</label>
            <Input
              type="number"
              min={1}
              max={168}
              value={platformSettings.auction_payment_deadline_hours}
              onChange={(e) =>
                setPlatformSettings((prev) => ({
                  ...prev,
                  auction_payment_deadline_hours: e.target.value,
                }))
              }
            />
          </div>
          <div className="flex items-end">
            <Button
              type="submit"
              size="sm"
              disabled={savingPlatform || !settingsLoaded || user?.role !== 'super_admin'}
            >
              {savingPlatform ? 'Saving Storefront Rules...' : 'Save Storefront Settings'}
            </Button>
          </div>
        </form>
      </div>
      )}

      {/* Digital Asset Vault Management */}
      {canReadDigitalAssets && (
      <div className="rounded-[4px] border border-border bg-white p-6 shadow-card space-y-5">
        <h2 className="flex items-center gap-2 font-serif text-2xl font-medium text-brown">
          <FileLock2 className="h-5 w-5 text-terracotta" /> Digital Asset Vault &amp; Access Grants
        </h2>

        {canWriteDigitalAssets && (
        <form onSubmit={handleUploadAsset} className="flex flex-wrap items-center gap-3 text-xs">
          <Input
            placeholder="Asset Title"
            value={assetTitle}
            onChange={(e) => setAssetTitle(e.target.value)}
            className="max-w-xs"
          />
          <input
            type="file"
            onChange={(e) => setAssetFile(e.target.files?.[0] || null)}
            className="w-full max-w-full text-xs text-brown file:mr-3 file:rounded-[3px] file:border file:border-border file:bg-ivory file:px-3 file:py-1.5 file:text-xs file:font-medium file:text-brown sm:w-auto"
          />
          <Button type="submit" size="sm" disabled={!assetFile}>
            <Upload className="h-3.5 w-3.5" /> Upload Private Master
          </Button>
        </form>
        )}

        <div className="grid gap-6 md:grid-cols-2 text-xs">
          <div>
            <h3 className="font-semibold text-brown mb-2">Protected Master Files ({assets.length})</h3>
            <div className="space-y-2">
              {assets.map((a) => (
                <div key={a._id} className="flex justify-between rounded-[3px] border border-border p-3">
                  <div>
                    <div className="font-semibold text-brown">{a.title}</div>
                    <div className="text-brown-muted">{a.fileFormat}</div>
                  </div>
                  <span>{formatBytes(a.fileSizeBytes)}</span>
                </div>
              ))}
            </div>
          </div>

          <div>
            <h3 className="font-semibold text-brown mb-2">Recent Customer Download Grants ({grants.length})</h3>
            <div className="space-y-2">
              {grants.map((g) => (
                <div key={g._id} className="flex items-center justify-between rounded-[3px] border border-border p-3">
                  <div>
                    <div className="font-semibold text-brown">{g.user?.email}</div>
                    <div className="text-brown-muted">
                      Order {g.order?.orderNumber} · Used {g.downloadsUsed}/{g.maxDownloads}
                    </div>
                  </div>
                  {g.isRevoked ? (
                    <Badge variant="danger">Revoked</Badge>
                  ) : (
                    <Button size="sm" variant="outline" onClick={() => void handleRevokeGrant(g._id)}>
                      Revoke
                    </Button>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
      )}

      {/* Super Admin Roles & Audit Logs */}
      {user?.role === 'super_admin' && (
        <>
          <div className="rounded-[4px] border border-border bg-white p-6 shadow-card space-y-5">
            <h2 className="flex items-center gap-2 font-serif text-2xl font-medium text-brown">
              <KeyRound className="h-5 w-5 text-terracotta" /> Admin Roles &amp; Staff Permissions
            </h2>

            <form onSubmit={handleAddStaff} className="grid grid-cols-1 gap-3 text-xs sm:grid-cols-2 lg:grid-cols-6">
              <Input
                required
                placeholder="Staff Name"
                value={newStaff.name}
                onChange={(e) => setNewStaff({ ...newStaff, name: e.target.value })}
              />
              <Input
                type="email"
                required
                placeholder="Staff Email"
                value={newStaff.email}
                onChange={(e) => setNewStaff({ ...newStaff, email: e.target.value })}
              />
              <Input
                type="tel"
                required
                minLength={8}
                placeholder="Mobile (+91 ...)"
                value={newStaff.mobile}
                onChange={(e) => setNewStaff({ ...newStaff, mobile: e.target.value })}
              />
              <Input
                type="password"
                required
                minLength={8}
                placeholder="Password"
                value={newStaff.password}
                onChange={(e) => setNewStaff({ ...newStaff, password: e.target.value })}
              />
              <GallerySelect
                value={newStaff.role}
                onChange={(val) => setNewStaff({ ...newStaff, role: val })}
                ariaLabel="Staff Role"
                options={[
                  { value: 'product_manager', label: 'Product Manager' },
                  { value: 'order_manager', label: 'Order Manager' },
                  { value: 'inventory_manager', label: 'Inventory Manager' },
                  { value: 'super_admin', label: 'Super Admin' },
                ]}
              />
              <Button type="submit">Add Staff</Button>
            </form>

            <div className="divide-y divide-border text-xs">
              {staff.map((s) => (
                <div key={s._id} className="flex items-center justify-between py-2.5">
                  <div>
                    <span className="font-semibold text-brown">{s.name}</span> ·{' '}
                    <span className="text-brown-muted">{s.email}</span>
                  </div>
                  <Badge variant="champagne">{s.role}</Badge>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-[4px] border border-border bg-white p-6 shadow-card">
            <h2 className="flex items-center gap-2 font-serif text-2xl font-medium text-brown">
              <Shield className="h-5 w-5 text-terracotta" /> Immutable Admin Audit Logs
            </h2>
            <div className="mt-4 space-y-2 text-xs">
              {auditLogs.map((log) => (
                <div key={log._id} className="flex flex-wrap justify-between border-b border-border/60 pb-2">
                  <div>
                    <Badge variant="outline">{log.action}</Badge>{' '}
                    <span className="font-medium text-brown">{log.resourceType}</span> by{' '}
                    <span className="text-brown-muted">{log.actor?.email || log.actorRole}</span>
                  </div>
                  <span className="text-brown-soft">
                    {formatDateTime(log.createdAt)}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
