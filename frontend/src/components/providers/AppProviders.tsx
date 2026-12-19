'use client';

import React, { useEffect, useState } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { AnimatePresence, motion } from 'framer-motion';
import Lenis from 'lenis';
import { CheckCircle2, Info, X, AlertCircle } from 'lucide-react';
import { io } from 'socket.io-client';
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

  useEffect(() => {
    const hydrate = async () => {
      const me = await fetchMe();
      await fetchCart();
      if (me) {
        await fetchWishlist();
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
      {children}

      {/* Toast Notifications Viewport */}
      <div
        aria-live="polite"
        className="pointer-events-none fixed bottom-20 right-0 z-[90] flex w-full max-w-sm flex-col gap-2.5 px-3.5 sm:right-4 sm:px-0 lg:bottom-5 print:hidden"
      >
        <AnimatePresence>
          {toasts.map((toast) => (
            <motion.div
              key={toast.id}
              initial={{ opacity: 0, y: 16, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 12, scale: 0.96 }}
              transition={{ duration: 0.2 }}
              className="pointer-events-auto flex items-start gap-3 rounded-[4px] border border-border bg-white p-4 shadow-elevated"
            >
              {toast.variant === 'success' && (
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-terracotta" />
              )}
              {toast.variant === 'error' && (
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#9E4747]" />
              )}
              {(!toast.variant || toast.variant === 'default') && (
                <Info className="mt-0.5 h-4 w-4 shrink-0 text-terracotta" />
              )}
              <div className="min-w-0 flex-1">
                <p className="text-sm font-medium text-brown">{toast.title}</p>
                {toast.description && (
                  <p className="mt-0.5 text-xs text-brown-muted">{toast.description}</p>
                )}
              </div>
              <button
                type="button"
                onClick={() => dismissToast(toast.id)}
                className="text-brown-muted hover:text-brown"
                aria-label="Dismiss notification"
              >
                <X className="h-4 w-4" />
              </button>
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
    </QueryClientProvider>
  );
}
