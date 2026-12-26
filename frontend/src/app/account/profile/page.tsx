'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { Bell, CreditCard, KeyRound, Star, User as UserIcon } from 'lucide-react';
import { Badge, Button, Input } from '@/components/ui/primitives';
import { apiFetch } from '@/lib/api';
import { formatDate, formatINR } from '@/lib/utils';
import { useStoryArtStore } from '@/store/useStore';

export default function AccountProfilePage() {
  const user = useStoryArtStore((s) => s.user);
  const setUser = useStoryArtStore((s) => s.setUser);
  const pushToast = useStoryArtStore((s) => s.pushToast);

  const [name, setName] = useState(user?.name || '');
  const [mobile, setMobile] = useState(user?.mobile || '');
  const [savingProfile, setSavingProfile] = useState(false);

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [changingPass, setChangingPass] = useState(false);

  const notifications = useStoryArtStore((s) => s.notifications);
  const markAllNotificationsRead = useStoryArtStore((s) => s.markAllNotificationsRead);
  const [payments, setPayments] = useState<
    Array<{
      _id: string;
      amount: number;
      gateway: string;
      paymentMethod: string;
      status: string;
      createdAt: string;
      order?: { orderNumber: string };
    }>
  >([]);
  const [myReviews, setMyReviews] = useState<
    Array<{
      _id: string;
      rating: number;
      title: string;
      comment: string;
      createdAt: string;
      product?: { title: string; slug: string };
    }>
  >([]);

  useEffect(() => {
    if (!user?._id) return;
    setName(user.name);
    setMobile(user.mobile);
    if (useStoryArtStore.getState().notifications.length === 0) {
      void useStoryArtStore.getState().fetchNotifications();
    }
    apiFetch<typeof payments>('/payments/my-history')
      .then((res) => setPayments(res.data))
      .catch(() => undefined);
    apiFetch<typeof myReviews>('/reviews/my-reviews')
      .then((res) => setMyReviews(res.data))
      .catch(() => undefined);
    // Load profile history once per signed-in user ID
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?._id]);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingProfile(true);
    try {
      const res = await apiFetch<{ user: NonNullable<typeof user> }>('/auth/profile', {
        method: 'PATCH',
        body: JSON.stringify({ name, mobile }),
      });
      setUser(res.data.user);
      pushToast({ title: 'Profile updated', variant: 'success' });
    } catch (err) {
      pushToast({
        title: 'Update failed',
        description: err instanceof Error ? err.message : undefined,
        variant: 'error',
      });
    } finally {
      setSavingProfile(false);
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setChangingPass(true);
    try {
      await apiFetch('/auth/change-password', {
        method: 'POST',
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      setCurrentPassword('');
      setNewPassword('');
      pushToast({ title: 'Password updated successfully', variant: 'success' });
    } catch (err) {
      pushToast({
        title: 'Password change failed',
        description: err instanceof Error ? err.message : undefined,
        variant: 'error',
      });
    } finally {
      setChangingPass(false);
    }
  };

  const handleMarkAllRead = async () => {
    await markAllNotificationsRead();
  };

  return (
    <div className="w-full min-w-0 space-y-6 sm:space-y-8">
      <div className="grid min-w-0 grid-cols-1 gap-6 md:grid-cols-2">
        {/* Edit Profile */}
        <form
          onSubmit={handleSaveProfile}
          className="min-w-0 space-y-4 rounded-[4px] border border-border bg-white p-4 shadow-card sm:p-6"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h1 className="flex items-center gap-2 font-serif text-xl font-medium text-brown sm:text-2xl">
              <UserIcon className="h-5 w-5 shrink-0 text-terracotta" /> Profile Details
            </h1>
            <div className="flex flex-wrap gap-1.5 text-[10px] font-semibold uppercase tracking-wider">
              {user?.emailVerified && (
                <span className="rounded-[2px] border border-sage/50 bg-sage/20 px-2 py-0.5 text-brown-deep">
                  Email Verified
                </span>
              )}
              {user?.mobileVerified && (
                <span className="rounded-[2px] border border-sage/50 bg-sage/20 px-2 py-0.5 text-brown-deep">
                  Mobile Verified
                </span>
              )}
            </div>
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-brown">Full Name</label>
            <Input required value={name} onChange={(e) => setName(e.target.value)} />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-brown">Email Address</label>
            <Input value={user?.email || ''} disabled />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-brown">Mobile Number</label>
            <Input required value={mobile} onChange={(e) => setMobile(e.target.value)} />
          </div>
          <Button type="submit" disabled={savingProfile} size="sm">
            {savingProfile ? 'Saving...' : 'Save Profile'}
          </Button>
        </form>

        {/* Change Password */}
        <form
          onSubmit={handleChangePassword}
          className="min-w-0 space-y-4 rounded-[4px] border border-border bg-white p-4 shadow-card sm:p-6"
        >
          <h2 className="flex items-center gap-2 font-serif text-xl font-medium text-brown sm:text-2xl">
            <KeyRound className="h-5 w-5 shrink-0 text-terracotta" /> Change Password
          </h2>
          <div>
            <label className="mb-1 block text-xs font-medium text-brown">Current Password</label>
            <Input
              type="password"
              required
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-brown">
              New Password (min 8 characters)
            </label>
            <Input
              type="password"
              required
              minLength={8}
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
            />
          </div>
          <Button type="submit" variant="outline" disabled={changingPass} size="sm">
            {changingPass ? 'Updating...' : 'Update Password'}
          </Button>
        </form>
      </div>

      {/* Notifications */}
      <div className="min-w-0 rounded-xl border border-border bg-white p-4 shadow-card sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border/70 pb-3.5">
          <div className="flex min-w-0 items-center gap-2.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#FAF4E8] text-brown">
              <Bell className="h-4 w-4" />
            </span>
            <h2 className="font-serif text-xl font-medium text-brown sm:text-2xl">
              Notifications ({notifications.length})
            </h2>
          </div>
          {notifications.some((n) => !n.isRead) && (
            <button
              type="button"
              onClick={handleMarkAllRead}
              className="rounded-full border border-border bg-[#FAF6ED] px-3 py-1 text-xs font-medium text-brown transition-colors hover:border-brown/40 hover:bg-champagne/60"
            >
              Mark all read
            </button>
          )}
        </div>
        {notifications.length === 0 ? (
          <p className="mt-4 text-sm text-brown-muted">No notifications yet.</p>
        ) : (
          <div className="mt-4 space-y-2.5">
            {notifications.slice(0, 8).map((n) => (
              <div
                key={n._id}
                className={
                  !n.isRead
                    ? 'flex min-w-0 flex-wrap items-start justify-between gap-3 rounded-lg border border-terracotta/25 bg-[#F6EFE0]/75 p-3.5 text-sm sm:flex-nowrap sm:gap-4'
                    : 'flex min-w-0 flex-wrap items-start justify-between gap-3 rounded-lg border border-border/70 bg-ivory/25 p-3.5 text-sm sm:flex-nowrap sm:gap-4'
                }
              >
                <div className="min-w-0 flex-1">
                  <p className="flex min-w-0 items-center gap-2 font-semibold text-brown">
                    {!n.isRead && (
                      <span className="inline-block h-2 w-2 shrink-0 rounded-full bg-terracotta" />
                    )}
                    <span className="min-w-0 truncate">{n.title}</span>
                  </p>
                  <p className="mt-1 break-words [overflow-wrap:anywhere] text-xs leading-relaxed text-brown-muted">{n.message}</p>
                </div>
                {n.link && (
                  <Link
                    href={n.link}
                    prefetch={false}
                    className="shrink-0 rounded-full border border-border bg-white px-3 py-1 text-xs font-medium text-brown transition-colors hover:border-brown hover:bg-champagne/40"
                  >
                    Open
                  </Link>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Payment History & My Reviews */}
      <div className="grid min-w-0 grid-cols-1 gap-6 md:grid-cols-2">
        <div className="min-w-0 rounded-[4px] border border-border bg-white p-4 shadow-card sm:p-6">
          <h2 className="flex items-center gap-2 font-serif text-xl font-medium text-brown sm:text-2xl">
            <CreditCard className="h-5 w-5 shrink-0 text-terracotta" /> Payment History
          </h2>
          {payments.length === 0 ? (
            <p className="mt-3 text-sm text-brown-muted">No recorded payments yet.</p>
          ) : (
            <div className="mt-4 space-y-3">
              {payments.map((p) => (
                <div
                  key={p._id}
                  className="flex min-w-0 flex-wrap items-center justify-between gap-3 border-b border-border/60 pb-2.5 text-xs"
                >
                  <div>
                    <div className="font-semibold text-brown">
                      {p.order?.orderNumber || 'Order'} ({p.gateway.toUpperCase()})
                    </div>
                    <div className="text-brown-muted">
                      {formatDate(p.createdAt)}
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="font-semibold text-brown">{formatINR(p.amount)}</div>
                    <Badge variant={p.status === 'captured' ? 'sage' : 'champagne'}>
                      {p.status}
                    </Badge>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="min-w-0 rounded-[4px] border border-border bg-white p-4 shadow-card sm:p-6">
          <h2 className="flex items-center gap-2 font-serif text-xl font-medium text-brown sm:text-2xl">
            <Star className="h-5 w-5 shrink-0 text-terracotta" /> My Product Reviews
          </h2>
          {myReviews.length === 0 ? (
            <p className="mt-3 text-sm text-brown-muted">You have not posted any reviews yet.</p>
          ) : (
            <div className="mt-4 space-y-3">
              {myReviews.map((r) => (
                <div key={r._id} className="border-b border-border/60 pb-3 text-xs">
                  <div className="break-words [overflow-wrap:anywhere] font-semibold text-brown">{r.product?.title || 'Artwork'}</div>
                  <div className="mt-0.5 text-terracotta">{'★'.repeat(r.rating)}</div>
                  <div className="mt-1 break-words [overflow-wrap:anywhere] font-medium text-brown">{r.title}</div>
                  <p className="break-words [overflow-wrap:anywhere] text-brown-muted">{r.comment}</p>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
