'use client';

import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { AnimatePresence, MotionConfig, motion, useReducedMotion } from 'framer-motion';
import { CheckCircle2, Info, X, AlertCircle } from 'lucide-react';
import {
  clearStoredAccessToken,
  getSocketBaseUrl,
  getStoredAccessToken,
  hasStoredSessionTokens,
  purgeLegacyAuthLocalStorage,
  subscribeAuthEvents,
  subscribeUnauthorizedSession,
  warmBackendOnce,
} from '@/lib/api';
import { detectDevicePerformanceTier } from '@/lib/devicePerformance';
import { useStoryArtStore } from '@/store/useStore';
import { Product } from '@/types';

export function AppProviders({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            staleTime: 30_000,
            refetchOnWindowFocus: false,
            retry: 1,
          },
        },
      })
  );

  const user = useStoryArtStore((s) => s.user);
  const fetchMe = useStoryArtStore((s) => s.fetchMe);
  const fetchCart = useStoryArtStore((s) => s.fetchCart);
  const fetchWishlist = useStoryArtStore((s) => s.fetchWishlist);
  const toasts = useStoryArtStore((s) => s.toasts);
  const dismissToast = useStoryArtStore((s) => s.dismissToast);
  const pushToast = useStoryArtStore((s) => s.pushToast);
  const prefersReducedMotion = useReducedMotion();

  useEffect(() => {
    purgeLegacyAuthLocalStorage();
    const unsubBroadcast = subscribeAuthEvents(() => {
      clearStoredAccessToken();
      useStoryArtStore.setState({
        user: null,
        authLoaded: true,
        wishlistIds: [],
        notifications: [],
        unreadNotificationsCount: 0,
        notificationsError: null,
      });
      if (typeof window !== 'undefined') {
        const pathname = window.location.pathname || '/';
        const publicAuthPaths = ['/login', '/register', '/forgot-password', '/reset-password', '/admin/login'];
        if (!publicAuthPaths.some((prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`))) {
          const target = pathname.startsWith('/admin')
            ? `/admin/login?redirect=${encodeURIComponent(pathname)}`
            : `/login?redirect=${encodeURIComponent(pathname)}`;
          window.location.replace(target);
        }
      }
    });

    const unsubUnauthorized = subscribeUnauthorizedSession(() => {
      const hadUser = Boolean(useStoryArtStore.getState().user);
      clearStoredAccessToken();
      if (hadUser) {
        useStoryArtStore.setState({
          user: null,
          authLoaded: true,
          wishlistIds: [],
          notifications: [],
          unreadNotificationsCount: 0,
          notificationsError: null,
        });
      }
      if (typeof window !== 'undefined') {
        const pathname = window.location.pathname || '/';
        const isProtectedAdmin =
          pathname === '/admin' ||
          (pathname.startsWith('/admin/') && pathname !== '/admin/login');
        const isProtectedCustomer =
          pathname === '/account' ||
          pathname.startsWith('/account/') ||
          pathname === '/checkout' ||
          pathname === '/cart';
        if (isProtectedAdmin) {
          router.replace(`/admin/login?redirect=${encodeURIComponent(pathname)}`);
        } else if (isProtectedCustomer) {
          router.replace(`/login?redirect=${encodeURIComponent(pathname)}`);
        }
      }
    });

    return () => {
      unsubBroadcast();
      unsubUnauthorized();
    };
  }, [router]);

  useEffect(() => {
    const hydrate = async () => {
      const me = await fetchMe();
      if (me) {
        void Promise.all([fetchCart(), fetchWishlist()]);
      }
      if (typeof window !== 'undefined') {
        try {
          const raw = window.localStorage.getItem('story_art_recent');
          if (raw) {
            const parsed = JSON.parse(raw) as Product[];
            if (Array.isArray(parsed)) {
              useStoryArtStore.setState({ recentlyViewed: parsed.slice(0, 6) });
            }
          }
        } catch {
          // Ignore malformed local storage
        }
      }
    };
    void hydrate();

    if (!hasStoredSessionTokens() && typeof window !== 'undefined') {
      // Warm up backend TLS & DB pool after critical paint/JS without contending on boot
      const w = window as Window & {
        requestIdleCallback?: (cb: () => void, opts?: { timeout?: number }) => number;
        cancelIdleCallback?: (id: number) => void;
      };
      if (w.requestIdleCallback) {
        const idleId = w.requestIdleCallback(() => warmBackendOnce(), { timeout: 2500 });
        return () => w.cancelIdleCallback?.(idleId);
      }
      const timerId = window.setTimeout(() => warmBackendOnce(), 1800);
      return () => window.clearTimeout(timerId);
    }
    return undefined;
  }, [fetchCart, fetchMe, fetchWishlist]);

  // Apply hardware-adaptive performance tier (4GB/lite vs 8GB/standard vs 12GB+/ultra)
  useEffect(() => {
    const tier = detectDevicePerformanceTier();
    document.documentElement.dataset.perfTier = tier;

    if (tier === 'ultra') {
      const w = window as Window & {
        requestIdleCallback?: (cb: () => void, opts?: { timeout?: number }) => number;
        cancelIdleCallback?: (id: number) => void;
      };
      const warmRoutes = () => {
        if (!useStoryArtStore.getState().user) return;
        router.prefetch('/shop');
        router.prefetch('/checkout');
      };
      if (w.requestIdleCallback) {
        const idleId = w.requestIdleCallback(warmRoutes, { timeout: 2500 });
        return () => w.cancelIdleCallback?.(idleId);
      }
      const timerId = window.setTimeout(warmRoutes, 1200);
      return () => window.clearTimeout(timerId);
    }
    return undefined;
  }, [router]);

  // Lazy-load Socket.IO client slightly after auth transitions so navigation renders instantaneously
  useEffect(() => {
    if (!user) return;
    let active = true;
    let disconnectSocket: (() => void) | undefined;

    const timerId = window.setTimeout(() => {
      if (!active) return;
      void useStoryArtStore.getState().fetchNotifications();

      void import('socket.io-client').then(({ io }) => {
        if (!active) return;
        const token = getStoredAccessToken();
        const socket = io(getSocketBaseUrl(), {
          withCredentials: true,
          auth: token ? { token } : undefined,
          transports: ['websocket', 'polling'],
        });

        socket.on(
          'notification:new',
          (notif: Parameters<ReturnType<typeof useStoryArtStore.getState>['prependNotification']>[0]) => {
            useStoryArtStore.getState().prependNotification(notif);
            pushToast({
              title: notif.title || 'New Gallery Notification',
              description: notif.message,
              variant: 'default',
            });
          }
        );

        disconnectSocket = () => socket.disconnect();
      });
    }, 1400);

    return () => {
      active = false;
      window.clearTimeout(timerId);
      disconnectSocket?.();
    };
  }, [user, pushToast]);

  return (
    <QueryClientProvider client={queryClient}>
      <MotionConfig reducedMotion="user">
        {children}

      {/* Toast Notifications Viewport — anchored at upper side across all viewports */}
      <div
        aria-live="polite"
        data-testid="toast-viewport"
        className="pointer-events-none fixed inset-x-0 top-[calc(0.75rem+env(safe-area-inset-top))] z-[95] mx-auto flex w-full max-w-sm flex-col gap-2.5 px-3 sm:left-auto sm:right-5 sm:top-[4.5rem] sm:mx-0 sm:px-0 print:hidden"
      >
        <AnimatePresence initial={false}>
          {toasts.map((toast) => {
            const isSuccess = toast.variant === 'success';
            const isError = toast.variant === 'error';
            const accentClass = isSuccess
              ? 'border-l-[#2F6B57]'
              : isError
              ? 'border-l-[#A83B3B]'
              : 'border-l-terracotta';
            const iconWrapClass = isSuccess
              ? 'bg-[#EDF4F0] text-[#2F6B57]'
              : isError
              ? 'bg-[#FCECEC] text-[#A83B3B]'
              : 'bg-champagne/55 text-[#9C6635]';

            return (
              <motion.div
                key={toast.id}
                layout
                role="status"
                initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: -6, scale: 0.98 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: -6, scale: 0.98 }}
                transition={{ duration: 0.16 }}
                className={`pointer-events-auto flex items-start gap-3 rounded-[6px] border border-border/90 border-l-[3px] ${accentClass} bg-white/95 p-3.5 shadow-elevated backdrop-blur-md sm:p-4`}
              >
                <span
                  className={`mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full ${iconWrapClass}`}
                  aria-hidden="true"
                >
                  {isSuccess && <CheckCircle2 className="h-4 w-4" />}
                  {isError && <AlertCircle className="h-4 w-4" />}
                  {!isSuccess && !isError && <Info className="h-4 w-4" />}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium leading-snug text-brown">{toast.title}</p>
                  {toast.description && (
                    <p className="mt-0.5 text-xs leading-relaxed text-brown-muted">
                      {toast.description}
                    </p>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => dismissToast(toast.id)}
                  className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-[4px] text-brown-muted transition-colors hover:bg-champagne/40 hover:text-brown"
                  aria-label="Dismiss notification"
                >
                  <X className="h-4 w-4" />
                </button>
              </motion.div>
            );
          })}
        </AnimatePresence>
      </div>
      </MotionConfig>
    </QueryClientProvider>
  );
}
