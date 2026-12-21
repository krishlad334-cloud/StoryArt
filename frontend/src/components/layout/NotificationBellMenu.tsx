'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowRight,
  ArrowUpRight,
  Bell,
  CheckCheck,
  Download,
  Gavel,
  PackageCheck,
  ShieldCheck,
  Sparkles,
  Truck,
  X,
} from 'lucide-react';
import { cn, formatDateTime } from '@/lib/utils';
import { useStoryArtStore } from '@/store/useStore';
import { NotificationItem } from '@/types';

interface NotificationBellMenuProps {
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
  variant?: 'store' | 'admin';
}

function getNotificationMeta(type: NotificationItem['type']) {
  switch (type) {
    case 'auction_outbid':
    case 'auction_won':
    case 'auction_info':
      return {
        Icon: Gavel,
        label: 'Auction',
        badgeClass: 'border-[#E5CFA2] bg-[#FBF3E0] text-[#8B5D14]',
      };
    case 'shipping':
      return {
        Icon: Truck,
        label: 'Delivery',
        badgeClass: 'border-[#C1D7DA] bg-[#ECF5F6] text-[#22515A]',
      };
    case 'digital_download':
      return {
        Icon: Download,
        label: 'Digital',
        badgeClass: 'border-[#D1CBE7] bg-[#F2F0FA] text-[#453978]',
      };
    case 'order':
    case 'payment':
      return {
        Icon: PackageCheck,
        label: 'Order',
        badgeClass: 'border-[#C1DCCD] bg-[#EAF5EE] text-[#183D34]',
      };
    case 'auth':
      return {
        Icon: Sparkles,
        label: 'Welcome',
        badgeClass: 'border-[#DDD2BE] bg-[#F7F1E4] text-[#675548]',
      };
    default:
      return {
        Icon: Bell,
        label: 'Update',
        badgeClass: 'border-border bg-ivory text-brown-muted',
      };
  }
}

export function NotificationBellMenu({
  isOpen,
  onOpenChange,
  variant = 'store',
}: NotificationBellMenuProps) {
  const pathname = usePathname();
  const router = useRouter();
  const containerRef = useRef<HTMLDivElement>(null);
  const onOpenChangeRef = useRef(onOpenChange);
  onOpenChangeRef.current = onOpenChange;

  const [filterTab, setFilterTab] = useState<'all' | 'unread'>('all');

  const user = useStoryArtStore((s) => s.user);
  const notifications = useStoryArtStore((s) => s.notifications);
  const unreadCount = useStoryArtStore((s) => s.unreadNotificationsCount);
  const loading = useStoryArtStore((s) => s.notificationsLoading);
  const error = useStoryArtStore((s) => s.notificationsError);
  const fetchNotifications = useStoryArtStore((s) => s.fetchNotifications);
  const markNotificationRead = useStoryArtStore((s) => s.markNotificationRead);
  const markAllNotificationsRead = useStoryArtStore((s) => s.markAllNotificationsRead);

  // Close menu only on route change
  useEffect(() => {
    onOpenChangeRef.current(false);
  }, [pathname]);

  // Refresh notifications when menu opens while authenticated
  useEffect(() => {
    if (isOpen && user) {
      void fetchNotifications();
    }
  }, [isOpen, user, fetchNotifications]);

  // Reset to All tab when all unread notifications are cleared
  useEffect(() => {
    if (unreadCount === 0 && filterTab === 'unread') {
      setFilterTab('all');
    }
  }, [unreadCount, filterTab]);

  // Close on Escape or outside pointer event
  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onOpenChange(false);
      }
    };

    const handlePointerDown = (event: MouseEvent | TouchEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        onOpenChange(false);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('touchstart', handlePointerDown, { passive: true });
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('touchstart', handlePointerDown);
    };
  }, [isOpen, onOpenChange]);

  const handleNotificationClick = async (item: NotificationItem) => {
    if (!item.isRead) {
      await markNotificationRead(item._id);
    }
    onOpenChange(false);
    if (item.link) {
      router.push(item.link);
    }
  };

  const unreadLabel = user && unreadCount > 0 ? `Notifications (${unreadCount} unread)` : 'Notifications';
  const isAdmin = variant === 'admin' || (user && user.role !== 'customer');
  const accountActivityHref = isAdmin ? '/admin/dashboard' : '/account/profile';
  const secondaryActionHref = isAdmin ? '/admin/orders' : '/auction';
  const secondaryActionLabel = isAdmin ? 'Manage Orders' : '7-Day Live Auction';

  const visibleNotifications = (
    filterTab === 'unread' ? notifications.filter((n) => !n.isRead) : notifications
  ).slice(0, 15);

  return (
    <div ref={containerRef} className="sm:relative">
      <button
        type="button"
        onClick={() => onOpenChange(!isOpen)}
        className={cn(
          'relative inline-flex h-8 w-8 items-center justify-center rounded-lg text-brown transition-all duration-150 hover:bg-champagne/70 focus:outline-none focus-visible:ring-2 focus-visible:ring-brown/30 min-[360px]:h-9 min-[360px]:w-9 sm:h-10 sm:w-10',
          isOpen && 'bg-champagne/85 text-brown-deep shadow-inner'
        )}
        aria-label={unreadLabel}
        aria-expanded={isOpen}
        aria-haspopup="dialog"
      >
        <Bell className="h-4 w-4 sm:h-[18px] sm:w-[18px]" />
        {user && unreadCount > 0 && (
          <span
            aria-hidden="true"
            className="absolute right-0.5 top-0.5 flex h-[17px] min-w-[17px] items-center justify-center rounded-full bg-terracotta px-1 text-[10px] font-semibold leading-none text-white shadow-sm ring-2 ring-ivory"
          >
            {unreadCount > 9 ? '9+' : unreadCount}
          </span>
        )}
      </button>

      <AnimatePresence>
        {isOpen && (
          <motion.div
            role="dialog"
            aria-label="Collector notifications"
            initial={{ opacity: 0, y: -6, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -4, scale: 0.98 }}
            transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
            className="absolute inset-x-3 top-full z-[60] mt-2.5 overflow-visible rounded-xl border border-[#DFD5C2] bg-white shadow-[0_24px_56px_-12px_rgba(24,61,52,0.22),0_4px_16px_-4px_rgba(24,61,52,0.06)] sm:inset-x-auto sm:right-0 sm:mt-3 sm:w-[416px]"
          >
            {/* Subtle desktop caret aligned directly under the bell */}
            <span
              aria-hidden="true"
              className="pointer-events-none absolute -top-[6px] right-3.5 hidden h-3 w-3 rotate-45 border-l border-t border-[#DFD5C2] bg-[#FAF6ED] sm:block"
            />

            <div className="overflow-hidden rounded-xl bg-white">
              {user ? (
                <>
                  {/* Header */}
                  <div className="border-b border-[#EAE2D3] bg-[#FAF6ED] px-4 py-3.5">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2.5">
                        <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-brown/10 text-brown">
                          <Bell className="h-3.5 w-3.5" />
                        </span>
                        <div>
                          <div className="flex items-center gap-2">
                            <h2 className="font-serif text-[17px] font-medium leading-none text-brown">
                              Notifications
                            </h2>
                            {unreadCount > 0 ? (
                              <span className="rounded-full bg-brown px-2 py-0.5 text-[10px] font-semibold tracking-wide text-ivory">
                                {unreadCount} new
                              </span>
                            ) : (
                              <span className="rounded-full bg-champagne/80 px-2 py-0.5 text-[10px] font-medium text-brown-muted">
                                Caught up
                              </span>
                            )}
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5">
                        {unreadCount > 0 && (
                          <button
                            type="button"
                            onClick={() => void markAllNotificationsRead()}
                            className="inline-flex items-center gap-1 rounded-full border border-border bg-white px-2.5 py-1 text-[11px] font-medium text-brown shadow-sm transition-colors hover:border-brown/35 hover:bg-champagne/40"
                          >
                            <CheckCheck className="h-3 w-3 text-terracotta" />
                            <span>Mark all read</span>
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => onOpenChange(false)}
                          className="rounded-lg p-1.5 text-brown-muted transition-colors hover:bg-champagne/60 hover:text-brown sm:hidden"
                          aria-label="Close notifications"
                        >
                          <X className="h-4 w-4" />
                        </button>
                      </div>
                    </div>

                    {/* All / Unread filter pills */}
                    {notifications.length > 0 && (
                      <div className="mt-3 flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => setFilterTab('all')}
                          className={cn(
                            'rounded-full px-3 py-1 text-[11px] font-medium transition-colors',
                            filterTab === 'all'
                              ? 'bg-brown text-ivory'
                              : 'bg-white/80 text-brown-muted hover:bg-champagne/60 hover:text-brown'
                          )}
                        >
                          All ({notifications.length})
                        </button>
                        <button
                          type="button"
                          onClick={() => setFilterTab('unread')}
                          className={cn(
                            'rounded-full px-3 py-1 text-[11px] font-medium transition-colors',
                            filterTab === 'unread'
                              ? 'bg-brown text-ivory'
                              : 'bg-white/80 text-brown-muted hover:bg-champagne/60 hover:text-brown'
                          )}
                        >
                          Unread ({unreadCount})
                        </button>
                      </div>
                    )}
                  </div>

                  {/* Body */}
                  <div className="max-h-[min(60vh,380px)] overflow-y-auto bg-[#FCFBF7] p-2.5">
                    {loading && notifications.length === 0 ? (
                      <div className="space-y-2.5 p-2">
                        {[1, 2, 3].map((row) => (
                          <div
                            key={row}
                            className="flex animate-pulse items-start gap-3 rounded-lg border border-border/60 bg-white p-3"
                          >
                            <div className="h-9 w-9 shrink-0 rounded-lg bg-champagne/70" />
                            <div className="flex-1 space-y-2">
                              <div className="h-3 w-1/2 rounded bg-champagne/70" />
                              <div className="h-2.5 w-full rounded bg-champagne/45" />
                              <div className="h-2 w-1/3 rounded bg-champagne/30" />
                            </div>
                          </div>
                        ))}
                      </div>
                    ) : error && notifications.length === 0 ? (
                      <div className="rounded-lg border border-border bg-white p-6 text-center">
                        <p className="text-sm font-medium text-brown">Could not load updates</p>
                        <p className="mt-1 text-xs text-brown-muted">{error}</p>
                        <button
                          type="button"
                          onClick={() => void fetchNotifications()}
                          className="mt-3 inline-flex items-center rounded-full border border-brown px-3.5 py-1.5 text-xs font-medium text-brown transition-colors hover:bg-champagne/40"
                        >
                          Retry
                        </button>
                      </div>
                    ) : visibleNotifications.length === 0 ? (
                      <div className="rounded-lg border border-dashed border-border bg-white px-5 py-8 text-center">
                        <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-xl bg-[#FAF4E8] text-brown">
                          <Bell className="h-5 w-5" />
                        </div>
                        <p className="mt-3 font-serif text-lg font-medium text-brown">
                          {filterTab === 'unread' ? 'No unread notifications' : "You're all caught up"}
                        </p>
                        <p className="mt-1 text-xs leading-relaxed text-brown-muted">
                          {filterTab === 'unread'
                            ? 'Switch back to All to review recent gallery and order updates.'
                            : 'Order milestones, live auction outbid alerts, and digital releases will appear here.'}
                        </p>
                        {filterTab === 'unread' ? (
                          <button
                            type="button"
                            onClick={() => setFilterTab('all')}
                            className="mt-4 inline-flex items-center rounded-full border border-brown px-4 py-1.5 text-[11px] font-medium text-brown transition-colors hover:bg-brown hover:text-ivory"
                          >
                            Show All Updates
                          </button>
                        ) : (
                          <Link
                            href="/auction"
                            onClick={() => onOpenChange(false)}
                            className="mt-4 inline-flex items-center rounded-full border border-brown px-4 py-1.5 text-[11px] font-medium uppercase tracking-[0.1em] text-brown transition-colors hover:bg-brown hover:text-ivory"
                          >
                            Explore Live Auction
                          </Link>
                        )}
                      </div>
                    ) : (
                      <div className="space-y-2">
                        {visibleNotifications.map((item) => {
                          const meta = getNotificationMeta(item.type);
                          const ItemIcon = meta.Icon;
                          return (
                            <button
                              key={item._id}
                              type="button"
                              onClick={() => void handleNotificationClick(item)}
                              className={cn(
                                'group flex w-full items-start gap-3 rounded-lg border p-3 text-left transition-all duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-brown/25',
                                !item.isRead
                                  ? 'border-terracotta/25 bg-[#F6EFE0]/85 shadow-[0_1px_3px_rgba(24,61,52,0.05)] hover:border-brown/30 hover:bg-[#F2E8D3]'
                                  : 'border-border/60 bg-white hover:border-border hover:bg-ivory/40'
                              )}
                            >
                              <span
                                className={cn(
                                  'mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border',
                                  meta.badgeClass
                                )}
                              >
                                <ItemIcon className="h-4 w-4" />
                              </span>

                              <div className="min-w-0 flex-1">
                                <div className="flex items-center justify-between gap-2">
                                  <span className="text-[10px] font-semibold uppercase tracking-[0.12em] text-brown-muted">
                                    {meta.label}
                                  </span>
                                  <div className="flex items-center gap-1.5">
                                    <span className="text-[10px] font-medium text-brown-soft">
                                      {formatDateTime(item.createdAt)}
                                    </span>
                                    {!item.isRead && (
                                      <span
                                        aria-label="Unread"
                                        className="h-2 w-2 shrink-0 rounded-full bg-terracotta"
                                      />
                                    )}
                                  </div>
                                </div>

                                <div className="mt-1 flex items-start justify-between gap-2">
                                  <p className="text-[13px] font-semibold leading-snug text-brown">
                                    {item.title}
                                  </p>
                                  {item.link && (
                                    <ArrowUpRight className="mt-0.5 h-3.5 w-3.5 shrink-0 text-brown-soft opacity-60 transition-all group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-brown group-hover:opacity-100" />
                                  )}
                                </div>

                                <p className="mt-1 line-clamp-3 text-xs leading-relaxed text-brown-muted">
                                  {item.message}
                                </p>
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>

                  {/* Footer */}
                  <div className="flex items-center justify-between border-t border-[#EAE2D3] bg-[#FAF6ED] px-4 py-2.5 text-xs">
                    <Link
                      href={accountActivityHref}
                      onClick={() => onOpenChange(false)}
                      className="inline-flex items-center gap-1 font-medium text-brown-muted transition-colors hover:text-brown"
                    >
                      <span>View all activity</span>
                      <ArrowRight className="h-3 w-3" />
                    </Link>
                    <Link
                      href={secondaryActionHref}
                      onClick={() => onOpenChange(false)}
                      className="inline-flex items-center gap-1 rounded-full bg-champagne px-3 py-1 text-[11px] font-semibold text-brown transition-colors hover:bg-brown hover:text-ivory"
                    >
                      <span>{secondaryActionLabel}</span>
                      <ArrowRight className="h-3 w-3" />
                    </Link>
                  </div>
                </>
              ) : (
                <div>
                  <div className="flex items-center justify-between border-b border-[#EAE2D3] bg-[#FAF6ED] px-4 py-3.5">
                    <div className="flex items-center gap-2.5">
                      <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-brown/10 text-brown">
                        <Bell className="h-3.5 w-3.5" />
                      </span>
                      <span className="font-serif text-[17px] font-medium text-brown">
                        Collector Alerts
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => onOpenChange(false)}
                      className="rounded-lg p-1.5 text-brown-muted transition-colors hover:bg-champagne/60 hover:text-brown"
                      aria-label="Close notifications"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>

                  <div className="space-y-3.5 p-4">
                    <p className="text-xs leading-relaxed text-brown-muted">
                      Sign in to receive real-time Story Art notifications right in your gallery header:
                    </p>
                    <ul className="space-y-2 rounded-lg border border-border/80 bg-[#FAF7F0] p-3 text-xs text-brown">
                      <li className="flex items-center gap-2.5">
                        <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md border border-[#E5CFA2] bg-[#FBF3E0] text-[#8B5D14]">
                          <Gavel className="h-3.5 w-3.5" />
                        </span>
                        <span>Instant Seven-Day Auction outbid & winning alerts</span>
                      </li>
                      <li className="flex items-center gap-2.5">
                        <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md border border-[#C1D7DA] bg-[#ECF5F6] text-[#22515A]">
                          <Truck className="h-3.5 w-3.5" />
                        </span>
                        <span>Canvas & roller blind dispatch tracking updates</span>
                      </li>
                      <li className="flex items-center gap-2.5">
                        <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md border border-[#C1DCCD] bg-[#EAF5EE] text-[#183D34]">
                          <ShieldCheck className="h-3.5 w-3.5" />
                        </span>
                        <span>Payment confirmations & digital download grants</span>
                      </li>
                    </ul>

                    <div className="grid grid-cols-2 gap-2.5 pt-0.5">
                      <Link
                        href="/login"
                        onClick={() => onOpenChange(false)}
                        className="inline-flex h-9 items-center justify-center rounded-lg bg-brown px-3 text-xs font-medium text-ivory transition-colors hover:bg-brown-deep"
                      >
                        Sign In
                      </Link>
                      <Link
                        href="/auction"
                        onClick={() => onOpenChange(false)}
                        className="inline-flex h-9 items-center justify-center rounded-lg border border-brown/50 px-3 text-xs font-medium text-brown transition-colors hover:border-brown hover:bg-champagne/50"
                      >
                        Live Auction
                      </Link>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
