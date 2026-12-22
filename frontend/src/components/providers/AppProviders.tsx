'use client';

import React, { useEffect, useState } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import Lenis from 'lenis';
import { CheckCircle2, Info, X, AlertCircle } from 'lucide-react';
import { io } from 'socket.io-client';
import { RouteProgressBar } from '@/components/layout/RouteProgressBar';
import { getSocketBaseUrl, getStoredAccessToken } from '@/lib/api';
import { useStoryArtStore } from '@/store/useStore';
import { Product } from '@/types';

export function AppProviders({ children }: { children: React.ReactNode }) {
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
    const hydrate = async () => {
      const [me] = await Promise.all([fetchMe(), fetchCart()]);
      if (me) {
        void fetchWishlist();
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
  }, [fetchCart, fetchMe, fetchWishlist]);

  // Lenis optional smooth scrolling respecting reduced motion
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) return;

    const lenis = new Lenis({
      duration: 1.05,
      smoothWheel: true,
      wheelMultiplier: 0.9,
    });

    let rafId = 0;
    const raf = (time: number) => {
      lenis.raf(time);
      rafId = requestAnimationFrame(raf);
    };
    rafId = requestAnimationFrame(raf);

    return () => {
      cancelAnimationFrame(rafId);
      lenis.destroy();
    };
  }, []);

  // Real-time Socket.IO notification stream for authenticated collectors
  useEffect(() => {
    if (!user) return;
    void useStoryArtStore.getState().fetchNotifications();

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

    return () => {
      socket.disconnect();
    };
  }, [user, pushToast]);

  return (
    <QueryClientProvider client={queryClient}>
      <RouteProgressBar />
      {children}

      {/* Toast Notifications Viewport — anchored at upper side across all viewports */}
      <div
        aria-live="polite"
        data-testid="toast-viewport"
        className="pointer-events-none fixed inset-x-0 top-[calc(0.75rem+env(safe-area-inset-top))] z-[95] mx-auto flex w-full max-w-sm flex-col gap-2.5 px-3 sm:left-auto sm:right-5 sm:top-5 sm:mx-0 sm:px-0 print:hidden"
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
    </QueryClientProvider>
  );
}
