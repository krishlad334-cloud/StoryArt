'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { Upload, Shield, KeyRound, FileLock2 } from 'lucide-react';
import { Badge, Button, Input } from '@/components/ui/primitives';
import { apiFetch } from '@/lib/api';
import { formatBytes, formatDateTime } from '@/lib/utils';
import { useStoryArtStore } from '@/store/useStore';

export default function AdminSettingsPage() {
  const user = useStoryArtStore((s) => s.user);
  const pushToast = useStoryArtStore((s) => s.pushToast);

  const [staff, setStaff] = useState<
    Array<{ _id: string; name: string; email: string; role: string }>
  >([]);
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
    mobile: '+91 98000 00000',
    password: '',
    role: 'product_manager',
  });

  const [assetTitle, setAssetTitle] = useState('');
  const [assetFile, setAssetFile] = useState<File | null>(null);

  const loadAll = useCallback(() => {
    if (user?.role === 'super_admin') {
      apiFetch<typeof staff>('/admin/roles')
        .then((res) => setStaff(res.data))
        .catch(() => undefined);
      apiFetch<typeof auditLogs>('/admin/audit-logs')
        .then((res) => setAuditLogs(res.data))
        .catch(() => undefined);
    }
    apiFetch<{ assets: typeof assets; grants: typeof grants }>('/admin/digital-assets')
      .then((res) => {
        setAssets(res.data.assets);
        setGrants(res.data.grants);
      })
      .catch(() => undefined);
  }, [user?.role]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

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
      {/* Digital Asset Vault Management */}
      <div className="rounded-[4px] border border-border bg-white p-6 shadow-card space-y-5">
        <h2 className="flex items-center gap-2 font-serif text-2xl font-medium text-brown">
          <FileLock2 className="h-5 w-5 text-terracotta" /> Digital Asset Vault &amp; Access Grants
        </h2>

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

      {/* Super Admin Roles & Audit Logs */}
      {user?.role === 'super_admin' && (
        <>
          <div className="rounded-[4px] border border-border bg-white p-6 shadow-card space-y-5">
            <h2 className="flex items-center gap-2 font-serif text-2xl font-medium text-brown">
              <KeyRound className="h-5 w-5 text-terracotta" /> Admin Roles &amp; Staff Permissions
            </h2>

            <form onSubmit={handleAddStaff} className="grid gap-3 sm:grid-cols-5 text-xs">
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
                type="password"
                required
                minLength={8}
                placeholder="Password"
                value={newStaff.password}
                onChange={(e) => setNewStaff({ ...newStaff, password: e.target.value })}
              />
              <select
                value={newStaff.role}
                onChange={(e) => setNewStaff({ ...newStaff, role: e.target.value })}
                className="h-11 rounded-[3px] border border-border bg-white px-2"
              >
                <option value="product_manager">Product Manager</option>
                <option value="order_manager">Order Manager</option>
                <option value="inventory_manager">Inventory Manager</option>
                <option value="super_admin">Super Admin</option>
              </select>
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
