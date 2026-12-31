'use client';

import { create } from 'zustand';
import {
  apiFetch,
  clearStoredAccessToken,
  broadcastAuthEvent,
  syncStoredAuthRole,
  getStoredRefreshToken,
  hasStoredSessionTokens,
  tryRefreshSession,
} from '@/lib/api';
import { getOrCreateGuestSessionId } from '@/lib/utils';
import { CartSummary, CustomFrameConfig, NotificationItem, Product, User } from '@/types';

export interface ToastMessage {
  id: string;
  title: string;
  description?: string;
  variant?: 'default' | 'success' | 'error';
}

const emptyCart: CartSummary = {
  items: [],
  appliedCouponCode: null,
  couponError: null,
  hasPhysicalItems: false,
  hasDigitalItems: false,
  codEligible: false,
  pricing: {
    subtotal: 0,
    discountTotal: 0,
    shippingFee: 0,
    freeShippingThreshold: 2500,
    taxRatePercent: 12,
    taxTotal: 0,
    grandTotal: 0,
    currency: 'INR',
  },
};

interface StoryArtState {
  user: User | null;
  authLoaded: boolean;
  cart: CartSummary;
  cartLoading: boolean;
  wishlistIds: string[];
  isCartDrawerOpen: boolean;
  quickViewProduct: Product | null;
  toasts: ToastMessage[];
  recentlyViewed: Product[];
  notifications: NotificationItem[];
  unreadNotificationsCount: number;
  notificationsLoading: boolean;
  notificationsError: string | null;

  setUser: (user: User | null) => void;
  setAuthLoaded: (loaded: boolean) => void;
  fetchMe: () => Promise<User | null>;
  logout: () => Promise<void>;

  fetchCart: () => Promise<void>;
  addToCart: (params: {
    productId: string;
    variantId?: string;
    quantity?: number;
    customConfig?: CustomFrameConfig;
    openDrawer?: boolean;
  }) => Promise<boolean>;
  updateCartItem: (itemId: string, quantity: number) => Promise<void>;
  removeCartItem: (itemId: string) => Promise<void>;
  applyCoupon: (code: string) => Promise<void>;
  removeCoupon: () => Promise<void>;
  mergeGuestCart: () => Promise<void>;

  fetchWishlist: () => Promise<void>;
  toggleWishlist: (productId: string) => Promise<void>;

  setCartDrawerOpen: (open: boolean) => void;
  setQuickViewProduct: (product: Product | null) => void;
  addRecentlyViewed: (product: Product) => void;

  pushToast: (toast: Omit<ToastMessage, 'id'>) => void;
  dismissToast: (id: string) => void;

  fetchNotifications: () => Promise<void>;
  markNotificationRead: (id: string) => Promise<void>;
  markAllNotificationsRead: () => Promise<void>;
  prependNotification: (item: NotificationItem) => void;
}

let authMutationEpoch = 0;

export const useStoryArtStore = create<StoryArtState>((set, get) => ({
  user: null,
  authLoaded: false,
  cart: emptyCart,
  cartLoading: false,
  wishlistIds: [],
  isCartDrawerOpen: false,
  quickViewProduct: null,
  toasts: [],
  recentlyViewed: [],
  notifications: [],
  unreadNotificationsCount: 0,
  notificationsLoading: false,
  notificationsError: null,

  setUser: (user) => {
    authMutationEpoch += 1;
    set({ user, authLoaded: true });
  },
  setAuthLoaded: (authLoaded) => set({ authLoaded }),

  fetchMe: async () => {
    const startEpoch = authMutationEpoch;
    const hasLocalTokens = hasStoredSessionTokens();
    if (!hasLocalTokens) {
      if (authMutationEpoch !== startEpoch) return get().user;
      set({
        user: null,
        authLoaded: true,
        notifications: [],
        unreadNotificationsCount: 0,
        notificationsError: null,
      });
      return null;
    }

    try {
      let res = await apiFetch<{
        authenticated: boolean;
        user: User | null;
        hasRefreshCookie?: boolean;
      }>('/auth/session', {
        skipAuthRefresh: true,
      });

      if (authMutationEpoch !== startEpoch) return get().user;

      if (!res.data.authenticated && (res.data.hasRefreshCookie || getStoredRefreshToken())) {
        const refreshed = await tryRefreshSession();
        if (authMutationEpoch !== startEpoch) return get().user;
        if (refreshed) {
          res = await apiFetch<{
            authenticated: boolean;
            user: User | null;
            hasRefreshCookie?: boolean;
          }>('/auth/session', { skipAuthRefresh: true });
          if (authMutationEpoch !== startEpoch) return get().user;
        }
      }

      if (res.data.authenticated && res.data.user) {
        syncStoredAuthRole(res.data.user.role);
        set({ user: res.data.user, authLoaded: true });
        return res.data.user;
      }

      clearStoredAccessToken();
      set({
        user: null,
        authLoaded: true,
        notifications: [],
        unreadNotificationsCount: 0,
        notificationsError: null,
      });
      return null;
    } catch (err) {
      if (authMutationEpoch !== startEpoch) return get().user;
      const status =
        typeof err === 'object' && err !== null && 'status' in err
          ? Number((err as { status?: number }).status)
          : undefined;
      if (status === 401 || status === 403 || !get().user) {
        if (status === 401 || status === 403) {
          clearStoredAccessToken();
        }
        set({
          user: null,
          authLoaded: true,
          notifications: [],
          unreadNotificationsCount: 0,
          notificationsError: null,
        });
        return null;
      }
      set({ authLoaded: true });
      return get().user;
    }
  },

  logout: async () => {
    authMutationEpoch += 1;
    const refreshToken = getStoredRefreshToken();
    try {
      await apiFetch('/auth/logout', {
        method: 'POST',
        body: refreshToken ? JSON.stringify({ refreshToken }) : undefined,
      });
    } catch {
      // Ignore logout network error
    }
    clearStoredAccessToken();
    broadcastAuthEvent('logout');
    set({
      user: null,
      authLoaded: true,
      wishlistIds: [],
      cart: emptyCart,
      notifications: [],
      unreadNotificationsCount: 0,
      notificationsError: null,
    });
    get().pushToast({ title: 'Signed out', variant: 'default' });
  },

  fetchCart: async () => {
    set({ cartLoading: true });
    try {
      const res = await apiFetch<CartSummary>('/cart');
      set({ cart: res.data, cartLoading: false });
    } catch {
      set({ cartLoading: false });
    }
  },

  addToCart: async ({ productId, variantId, quantity = 1, customConfig, openDrawer = true }) => {
    try {
      const res = await apiFetch<CartSummary>('/cart/items', {
        method: 'POST',
        body: JSON.stringify({ productId, variantId, quantity, customConfig }),
      });
      set({ cart: res.data, ...(openDrawer ? { isCartDrawerOpen: true } : {}) });
      get().pushToast({
        title: 'Added to your gallery bag',
        variant: 'success',
      });
      return true;
    } catch (err) {
      get().pushToast({
        title: 'Could not add item',
        description: err instanceof Error ? err.message : 'Please try again',
        variant: 'error',
      });
      return false;
    }
  },

  updateCartItem: async (itemId, quantity) => {
    try {
      const res = await apiFetch<CartSummary>(`/cart/items/${itemId}`, {
        method: 'PATCH',
        body: JSON.stringify({ quantity }),
      });
      set({ cart: res.data });
    } catch (err) {
      get().pushToast({
        title: 'Quantity update failed',
        description: err instanceof Error ? err.message : undefined,
        variant: 'error',
      });
    }
  },

  removeCartItem: async (itemId) => {
    try {
      const res = await apiFetch<CartSummary>(`/cart/items/${itemId}`, {
        method: 'DELETE',
      });
      set({ cart: res.data });
      get().pushToast({ title: 'Removed from bag' });
    } catch (err) {
      get().pushToast({
        title: 'Failed to remove item',
        description: err instanceof Error ? err.message : undefined,
        variant: 'error',
      });
    }
  },

  applyCoupon: async (code) => {
    const res = await apiFetch<CartSummary>('/cart/coupon', {
      method: 'POST',
      body: JSON.stringify({ code }),
    });
    set({ cart: res.data });
    get().pushToast({ title: `Coupon ${code.toUpperCase()} applied`, variant: 'success' });
  },

  removeCoupon: async () => {
    const res = await apiFetch<CartSummary>('/cart/coupon', { method: 'DELETE' });
    set({ cart: res.data });
    get().pushToast({ title: 'Coupon removed' });
  },

  mergeGuestCart: async () => {
    try {
      const guestSessionId = getOrCreateGuestSessionId();
      const res = await apiFetch<CartSummary>('/cart/merge', {
        method: 'POST',
        body: JSON.stringify({ guestSessionId }),
      });
      set({ cart: res.data });
    } catch {
      await get().fetchCart();
    }
  },

  fetchWishlist: async () => {
    if (!get().user) {
      set({ wishlistIds: [] });
      return;
    }
    try {
      const res = await apiFetch<Array<{ product: { _id: string } }>>('/wishlist');
      set({ wishlistIds: res.data.map((i) => i.product._id) });
    } catch {
      // Ignore
    }
  },

  toggleWishlist: async (productId) => {
    if (!get().user) {
      get().pushToast({
        title: 'Sign in to save artworks',
        description: 'Create or sign into your STORY ART collector account to save favorites.',
        variant: 'default',
      });
      return;
    }
    const exists = get().wishlistIds.includes(productId);
    try {
      if (exists) {
        await apiFetch(`/wishlist/${productId}`, { method: 'DELETE' });
        set((state) => ({
          wishlistIds: state.wishlistIds.filter((id) => id !== productId),
        }));
        get().pushToast({ title: 'Removed from wishlist' });
      } else {
        await apiFetch('/wishlist', {
          method: 'POST',
          body: JSON.stringify({ productId }),
        });
        set((state) => ({
          wishlistIds: [...state.wishlistIds, productId],
        }));
        get().pushToast({ title: 'Saved to your wishlist', variant: 'success' });
      }
    } catch (err) {
      get().pushToast({
        title: 'Wishlist update failed',
        description: err instanceof Error ? err.message : undefined,
        variant: 'error',
      });
    }
  },

  setCartDrawerOpen: (isCartDrawerOpen) => set({ isCartDrawerOpen }),
  setQuickViewProduct: (quickViewProduct) => set({ quickViewProduct }),

  addRecentlyViewed: (product) => {
    set((state) => {
      const filtered = state.recentlyViewed.filter((p) => p._id !== product._id);
      const next = [product, ...filtered].slice(0, 6);
      if (typeof window !== 'undefined') {
        try {
          window.localStorage.setItem('story_art_recent', JSON.stringify(next));
        } catch {
          // Ignore storage quota errors
        }
      }
      return { recentlyViewed: next };
    });
  },

  pushToast: (toast) => {
    const existing = get().toasts.find(
      (t) =>
        t.title === toast.title &&
        (t.description || '') === (toast.description || '') &&
        (t.variant || 'default') === (toast.variant || 'default')
    );
    if (existing) return;

    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    set((state) => ({ toasts: [{ ...toast, id }, ...state.toasts.slice(0, 3)] }));
    setTimeout(() => {
      get().dismissToast(id);
    }, 4200);
  },

  dismissToast: (id) => {
    set((state) => ({ toasts: state.toasts.filter((t) => t.id !== id) }));
  },

  fetchNotifications: async () => {
    if (!get().user) {
      set({
        notifications: [],
        unreadNotificationsCount: 0,
        notificationsLoading: false,
        notificationsError: null,
      });
      return;
    }

    set({ notificationsLoading: true, notificationsError: null });
    try {
      const res = await apiFetch<{ items: NotificationItem[]; unreadCount?: number }>('/notifications');
      const items = Array.isArray(res.data?.items) ? res.data.items : [];
      const unreadCount =
        typeof res.data?.unreadCount === 'number'
          ? res.data.unreadCount
          : items.filter((n) => !n.isRead).length;
      set({
        notifications: items,
        unreadNotificationsCount: unreadCount,
        notificationsLoading: false,
        notificationsError: null,
      });
    } catch (err) {
      set({
        notificationsLoading: false,
        notificationsError: err instanceof Error ? err.message : 'Unable to load notifications',
      });
    }
  },

  markNotificationRead: async (id) => {
    const target = get().notifications.find((n) => n._id === id);
    if (!target || target.isRead) return;

    set((state) => ({
      notifications: state.notifications.map((n) => (n._id === id ? { ...n, isRead: true } : n)),
      unreadNotificationsCount: Math.max(0, state.unreadNotificationsCount - 1),
    }));

    try {
      await apiFetch(`/notifications/${id}/read`, { method: 'PATCH' });
    } catch {
      await get().fetchNotifications();
    }
  },

  markAllNotificationsRead: async () => {
    if (get().unreadNotificationsCount === 0 && !get().notifications.some((n) => !n.isRead)) {
      return;
    }
    try {
      await apiFetch('/notifications/read-all', { method: 'PATCH' });
      set((state) => ({
        notifications: state.notifications.map((n) => ({ ...n, isRead: true })),
        unreadNotificationsCount: 0,
      }));
    } catch (err) {
      get().pushToast({
        title: 'Could not mark notifications as read',
        description: err instanceof Error ? err.message : undefined,
        variant: 'error',
      });
    }
  },

  prependNotification: (item) => {
    if (!item?._id) return;
    set((state) => {
      if (state.notifications.some((n) => n._id === item._id)) {
        return state;
      }
      return {
        notifications: [item, ...state.notifications].slice(0, 40),
        unreadNotificationsCount: item.isRead
          ? state.unreadNotificationsCount
          : state.unreadNotificationsCount + 1,
      };
    });
  },
}));
