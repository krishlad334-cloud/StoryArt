'use client';

import React, { useEffect, useRef } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Bell,
  CheckCheck,
  Download,
  Gavel,
  PackageCheck,
  ShieldCheck,
  Truck,
  X,
} from 'lucide-react';
import { cn, formatDateTime } from '@/lib/utils';
import { useStoryArtStore } from '@/store/useStore';
import { NotificationItem } from '@/types';

interface NotificationBellMenuProps {
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
}

function getNotificationIcon(type: NotificationItem['type']) {
  switch (type) {
    case 'auction_outbid':
    case 'auction_won':
    case 'auction_info':
      return Gavel;
    case 'shipping':
      return Truck;
    case 'digital_download':
      return Download;
    case 'order':
    case 'payment':
      return PackageCheck;
    default:
      return Bell;
  }
}

export function NotificationBellMenu({ isOpen, onOpenChange }: NotificationBellMenuProps) {
  const pathname = usePathname();
  const router = useRouter();
  const containerRef = useRef<HTMLDivElement>(null);
  const onOpenChangeRef = useRef(onOpenChange);
  onOpenChangeRef.current = onOpenChange;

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
  const accountActivityHref = user?.role === 'customer' ? '/account/profile' : '/admin/dashboard';

  return (
    <div ref={containerRef} className="sm:relative">
      <button
        type="button"
        onClick={() => onOpenChange(!isOpen)}
        className={cn(
          'relative inline-flex h-8 w-8 items-center justify-center rounded-[3px] text-brown transition-colors hover:bg-champagne/60 min-[360px]:h-9 min-[360px]:w-9 sm:h-10 sm:w-10',
          isOpen && 'bg-champagne/60'
        )}
        aria-label={unreadLabel}
        aria-expanded={isOpen}
        aria-haspopup="dialog"
      >
        <Bell className="h-4 w-4 sm:h-[18px] sm:w-[18px]" />
        {user && unreadCount > 0 && (
          <span
            aria-hidden="true"
            className="absolute right-0.5 top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-terracotta px-1 text-[10px] font-semibold leading-none text-white ring-2 ring-ivory"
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
            initial={{ opacity: 0, y: -6, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -4, scale: 0.98 }}
            transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
            className="absolute inset-x-3 top-full z-[60] mt-2 overflow-hidden rounded-[4px] border border-border bg-white shadow-elevated sm:inset-x-auto sm:right-0 sm:w-[390px]"
          >
            {user ? (
              <>
                <div className="flex items-center justify-between border-b border-border bg-ivory/70 px-4 py-3">
                  <div className="flex items-center gap-2">
                    <Bell className="h-4 w-4 text-terracotta" />
                    <span className="text-xs font-semibold uppercase tracking-[0.14em] text-brown">
                      Notifications
                    </span>
                    {unreadCount > 0 && (
                      <span className="rounded-full bg-terracotta/15 px-2 py-0.5 text-[11px] font-semibold text-terracotta">
                        {unreadCount} new
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-2">
                    {unreadCount > 0 && (
                      <button
                        type="button"
                        onClick={() => void markAllNotificationsRead()}
                        className="inline-flex items-center gap-1 text-[11px] font-semibold text-terracotta transition-colors hover:text-brown"
                      >
                        <CheckCheck className="h-3.5 w-3.5" />
                        Mark all read
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => onOpenChange(false)}
                      className="rounded-[3px] p-1 text-brown-muted hover:bg-champagne/50 hover:text-brown sm:hidden"
                      aria-label="Close notifications"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>
                </div>

                <div className="max-h-[min(62vh,360px)] divide-y divide-border/70 overflow-y-auto">
                  {loading && notifications.length === 0 ? (
                    <div className="space-y-3 p-4">
                      {[1, 2, 3].map((row) => (
                        <div key={row} className="animate-pulse space-y-2">
                          <div className="h-3 w-2/3 rounded bg-champagne/70" />
                          <div className="h-2.5 w-full rounded bg-champagne/40" />
                        </div>
                      ))}
                    </div>
                  ) : error && notifications.length === 0 ? (
                    <div className="p-6 text-center">
                      <p className="text-sm font-medium text-brown">Could not load updates</p>
                      <p className="mt-1 text-xs text-brown-muted">{error}</p>
                      <button
                        type="button"
                        onClick={() => void fetchNotifications()}
                        className="mt-3 inline-flex items-center rounded-[3px] border border-brown px-3 py-1.5 text-xs font-medium text-brown hover:bg-champagne/40"
                      >
                        Retry
                      </button>
                    </div>
                  ) : notifications.length === 0 ? (
                    <div className="px-5 py-8 text-center">
                      <div className="mx-auto flex h-10 w-10 items-center justify-center rounded-full bg-champagne/60 text-brown">
                        <Bell className="h-4 w-4" />
                      </div>
                      <p className="mt-3 font-serif text-base font-medium text-brown">
                        You&apos;re all caught up
                      </p>
                      <p className="mt-1 text-xs leading-relaxed text-brown-muted">
                        Order milestones, live auction outbid alerts, and digital releases will appear here.
                      </p>
                      <Link
                        href="/auction"
                        onClick={() => onOpenChange(false)}
                        className="mt-4 inline-flex items-center rounded-[3px] border border-brown px-3.5 py-1.5 text-[11px] font-medium uppercase tracking-[0.12em] text-brown transition-colors hover:bg-brown hover:text-ivory"
                      >
                        Explore Live Auction
                      </Link>
                    </div>
                  ) : (
                    notifications.slice(0, 15).map((item) => {
                      const ItemIcon = getNotificationIcon(item.type);
                      return (
                        <div
                          key={item._id}
                          className={cn(
                            'group flex items-start gap-3 px-4 py-3 text-left transition-colors',
                            !item.isRead ? 'bg-ivory/80 hover:bg-champagne/35' : 'bg-white hover:bg-ivory/50'
                          )}
                        >
                          <div
                            className={cn(
                              'mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full border',
                              !item.isRead
                                ? 'border-terracotta/30 bg-terracotta/10 text-terracotta'
                                : 'border-border bg-ivory text-brown-muted'
                            )}
                          >
                            <ItemIcon className="h-3.5 w-3.5" />
                          </div>

                          <button
                            type="button"
                            onClick={() => void handleNotificationClick(item)}
                            className="min-w-0 flex-1 text-left"
                          >
                            <div className="flex items-center gap-1.5">
                              {!item.isRead && (
                                <span
                                  aria-label="Unread"
                                  className="h-1.5 w-1.5 shrink-0 rounded-full bg-terracotta"
                                />
                              )}
                              <p className="truncate text-xs font-semibold text-brown group-hover:underline">
                                {item.title}
                              </p>
                            </div>
                            <p className="mt-0.5 line-clamp-2 text-xs leading-relaxed text-brown-muted">
                              {item.message}
                            </p>
                            <p className="mt-1 text-[10px] font-medium text-brown-muted/80">
                              {formatDateTime(item.createdAt)}
                            </p>
                          </button>
                        </div>
                      );
                    })
                  )}
                </div>

                <div className="flex items-center justify-between border-t border-border bg-ivory/50 px-4 py-2.5 text-xs">
                  <Link
                    href={accountActivityHref}
                    onClick={() => onOpenChange(false)}
                    className="font-medium text-brown underline-offset-4 hover:underline"
                  >
                    View all activity
                  </Link>
                  <Link
                    href="/auction"
                    onClick={() => onOpenChange(false)}
                    className="text-brown-muted hover:text-brown"
                  >
                    7-Day Live Auction →
                  </Link>
                </div>
              </>
            ) : (
              <div>
                <div className="flex items-center justify-between border-b border-border bg-ivory/70 px-4 py-3">
                  <div className="flex items-center gap-2">
                    <Bell className="h-4 w-4 text-terracotta" />
                    <span className="text-xs font-semibold uppercase tracking-[0.14em] text-brown">
                      Collector Alerts
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => onOpenChange(false)}
                    className="rounded-[3px] p-1 text-brown-muted hover:bg-champagne/50 hover:text-brown"
                    aria-label="Close notifications"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>

                <div className="space-y-3 p-4">
                  <p className="text-xs leading-relaxed text-brown-muted">
                    Sign in to receive real-time Story Art notifications right in your gallery header:
                  </p>
                  <ul className="space-y-2 rounded-[3px] border border-border bg-ivory/60 p-3 text-xs text-brown">
                    <li className="flex items-center gap-2">
                      <Gavel className="h-3.5 w-3.5 shrink-0 text-terracotta" />
                      <span>Instant Seven-Day Auction outbid & winning alerts</span>
                    </li>
                    <li className="flex items-center gap-2">
                      <Truck className="h-3.5 w-3.5 shrink-0 text-terracotta" />
                      <span>Canvas & roller blind dispatch tracking updates</span>
                    </li>
                    <li className="flex items-center gap-2">
                      <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-terracotta" />
                      <span>Payment confirmations & digital download grants</span>
                    </li>
                  </ul>

                  <div className="grid grid-cols-2 gap-2 pt-1">
                    <Link
                      href="/login"
                      onClick={() => onOpenChange(false)}
                      className="inline-flex h-9 items-center justify-center rounded-[3px] bg-brown px-3 text-xs font-medium text-ivory transition-colors hover:bg-brown-dark"
                    >
                      Sign In
                    </Link>
                    <Link
                      href="/auction"
                      onClick={() => onOpenChange(false)}
                      className="inline-flex h-9 items-center justify-center rounded-[3px] border border-brown px-3 text-xs font-medium text-brown transition-colors hover:bg-champagne/50"
                    >
                      Live Auction
                    </Link>
                  </div>
                </div>
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
