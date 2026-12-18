'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { AnimatePresence, motion } from 'framer-motion';
import {
  BarChart3,
  Bell,
  Box,
  ChevronLeft,
  ChevronRight,
  CreditCard,
  FolderTree,
  Gavel,
  LayoutDashboard,
  LayoutTemplate,
  LogOut,
  Menu,
  MessageSquareQuote,
  Package,
  Settings,
  ShoppingBag,
  TicketPercent,
  Truck,
  Users,
  X,
  ExternalLink,
} from 'lucide-react';
import { StoryArtLogo } from '@/components/brand/StoryArtLogo';
import { Badge, Skeleton } from '@/components/ui/primitives';
import { apiFetch } from '@/lib/api';
import { cn, formatStatusLabel } from '@/lib/utils';
import { useStoryArtStore } from '@/store/useStore';
import { NotificationItem } from '@/types';

const ADMIN_NAV = [
  { href: '/admin/dashboard', label: 'Overview', icon: LayoutDashboard, perm: 'dashboard:read' },
  { href: '/admin/products', label: 'Products', icon: ShoppingBag, perm: 'products:read' },
  { href: '/admin/categories', label: 'Categories', icon: FolderTree, perm: 'categories:read' },
  { href: '/admin/inventory', label: 'Inventory', icon: Box, perm: 'inventory:read' },
  { href: '/admin/orders', label: 'Orders', icon: Package, perm: 'orders:read' },
  { href: '/admin/payments', label: 'Payments', icon: CreditCard, perm: 'payments:read' },
  { href: '/admin/shipping', label: 'Shipping', icon: Truck, perm: 'shipping:read' },
  { href: '/admin/auctions', label: 'Canvas Auctions', icon: Gavel, perm: 'auctions:read' },
  { href: '/admin/customers', label: 'Customers', icon: Users, perm: 'customers:read' },
  { href: '/admin/coupons', label: 'Coupons', icon: TicketPercent, perm: 'coupons:read' },
  { href: '/admin/reviews', label: 'Reviews', icon: MessageSquareQuote, perm: 'reviews:read' },
  { href: '/admin/homepage', label: 'Homepage CMS', icon: LayoutTemplate, perm: 'homepage:read' },
  { href: '/admin/reports', label: 'Reports & Export', icon: BarChart3, perm: 'reports:read' },
  { href: '/admin/settings', label: 'Settings & Roles', icon: Settings, perm: 'dashboard:read' },
];

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const user = useStoryArtStore((s) => s.user);
  const authLoaded = useStoryArtStore((s) => s.authLoaded);
  const logout = useStoryArtStore((s) => s.logout);

  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const isLoginPage = pathname === '/admin/login';

  useEffect(() => {
    if (!isLoginPage && authLoaded && !user) {
      router.replace(`/admin/login?redirect=${encodeURIComponent(pathname)}`);
    }
  }, [isLoginPage, authLoaded, user, pathname, router]);

  useEffect(() => {
    if (!isLoginPage && user && user.role !== 'customer') {
      apiFetch<{ items: NotificationItem[] }>('/notifications')
        .then((res) => setNotifications(res.data.items))
        .catch(() => undefined);
    }
  }, [isLoginPage, user]);

  if (isLoginPage) {
    return <>{children}</>;
  }

  if (!authLoaded) {
    return (
      <div className="min-h-screen bg-ivory p-8">
        <Skeleton className="h-14 w-full" />
        <div className="mt-6 grid gap-6 md:grid-cols-4">
          <Skeleton className="h-32" />
          <Skeleton className="h-32" />
          <Skeleton className="h-32" />
          <Skeleton className="h-32" />
        </div>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-ivory p-8 text-sm text-brown-muted">
        Redirecting to Administrator Sign In...
      </div>
    );
  }

  if (user.role === 'customer') {
    return (
      <div className="flex min-h-screen items-center justify-center bg-ivory px-4 py-12">
        <div className="w-full max-w-md rounded-[4px] border border-border bg-white p-8 text-center shadow-elevated">
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-terracotta">
            Restricted Studio Access
          </p>
          <h1 className="mt-2 font-serif text-3xl font-medium text-brown">
            Administrator Role Required
          </h1>
          <p className="mt-3 text-sm text-brown-muted">
            You are currently signed in as Collector <strong>{user.email}</strong>. Sign in with an
            authorized Administrator or Curator account to access the Admin Portal.
          </p>
          <div className="mt-6 flex flex-col gap-2.5 sm:flex-row sm:justify-center">
            <Link
              href="/"
              className="inline-flex h-10 items-center justify-center rounded-[3px] border border-border px-4 text-xs font-semibold text-brown hover:bg-ivory"
            >
              Return to Gallery
            </Link>
            <button
              type="button"
              onClick={async () => {
                await logout();
                router.push(`/admin/login?redirect=${encodeURIComponent(pathname)}`);
              }}
              className="inline-flex h-10 items-center justify-center rounded-[3px] bg-brown px-4 text-xs font-semibold text-white hover:bg-brown-deep"
            >
              Switch to Admin Account
            </button>
          </div>
        </div>
      </div>
    );
  }

  const permittedNav = ADMIN_NAV.filter(
    (item) =>
      user.role === 'super_admin' ||
      user.permissions?.includes(item.perm) ||
      item.href === '/admin/dashboard'
  );

  const pageTitle =
    ADMIN_NAV.find((n) => pathname.startsWith(n.href))?.label || 'Administration';

  const SidebarContent = ({ isMobile = false }: { isMobile?: boolean }) => (
    <div className="flex h-full flex-col bg-white">
      <div className="flex h-16 items-center justify-between border-b border-border px-4">
        <Link
          href="/admin/dashboard"
          onClick={() => setMobileOpen(false)}
          aria-label="Story Art Admin home"
        >
          <StoryArtLogo
            compact={collapsed && !isMobile}
            iconOnly={collapsed && !isMobile}
            showTagline={false}
          />
        </Link>
        {!isMobile && (
          <button
            type="button"
            onClick={() => setCollapsed((c) => !c)}
            className="rounded-[3px] p-1.5 text-brown-muted hover:bg-champagne/50 hover:text-brown"
            aria-label="Toggle sidebar"
          >
            {collapsed ? <ChevronRight className="h-4 w-4" /> : <ChevronLeft className="h-4 w-4" />}
          </button>
        )}
        {isMobile && (
          <button type="button" onClick={() => setMobileOpen(false)} aria-label="Close drawer">
            <X className="h-5 w-5 text-brown" />
          </button>
        )}
      </div>

      <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-4">
        {permittedNav.map((item) => {
          const Icon = item.icon;
          const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={() => setMobileOpen(false)}
              title={item.label}
              className={cn(
                'flex items-center gap-3 rounded-[3px] px-3 py-2.5 text-xs font-medium transition-colors',
                active
                  ? 'bg-brown text-white shadow-xs'
                  : 'text-brown-muted hover:bg-champagne/40 hover:text-brown'
              )}
            >
              <Icon className="h-4 w-4 shrink-0" />
              {(!collapsed || isMobile) && <span className="truncate">{item.label}</span>}
            </Link>
          );
        })}
      </nav>

      <div className="safe-pb border-t border-border p-3 space-y-2">
        <Link
          href="/"
          className="flex items-center gap-2.5 rounded-[3px] px-3 py-2 text-xs text-brown-muted hover:bg-ivory hover:text-brown"
        >
          <ExternalLink className="h-4 w-4 shrink-0" />
          {(!collapsed || isMobile) && <span>View Storefront</span>}
        </Link>
        <button
          type="button"
          onClick={async () => {
            await logout();
            router.push('/login');
          }}
          className="flex w-full items-center gap-2.5 rounded-[3px] px-3 py-2 text-xs text-[#9E4747] hover:bg-[#F8E4E4]/60"
        >
          <LogOut className="h-4 w-4 shrink-0" />
          {(!collapsed || isMobile) && <span>Sign Out</span>}
        </button>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-ivory print:block print:bg-white">
      {/* Desktop Sidebar */}
      <aside
        className={cn(
          'hidden shrink-0 border-r border-border bg-white transition-all duration-200 lg:block print:hidden',
          collapsed ? 'w-[72px]' : 'w-64'
        )}
      >
        <div className="sticky top-0 h-screen">
          <SidebarContent />
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-4 border-b border-border bg-white/95 px-4 backdrop-blur-sm sm:px-6 print:hidden">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="rounded-[3px] p-2 text-brown hover:bg-champagne/40 lg:hidden"
              aria-label="Open admin menu"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div>
              <div className="text-[10px] uppercase tracking-widest text-brown-muted">
                Admin Portal / {pageTitle}
              </div>
              <div className="font-serif text-lg font-medium text-brown sm:text-xl">
                {pageTitle}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div className="relative">
              <button
                type="button"
                onClick={() => setNotifOpen((v) => !v)}
                className="relative rounded-[3px] border border-border bg-ivory/60 p-2 text-brown hover:bg-champagne/40"
                aria-label="Admin notifications"
              >
                <Bell className="h-4 w-4" />
                {notifications.some((n) => !n.isRead) && (
                  <span className="absolute right-1.5 top-1.5 h-2 w-2 rounded-full bg-terracotta" />
                )}
              </button>
              {notifOpen && (
                <div className="absolute right-0 z-50 mt-2 w-[calc(100vw-2rem)] max-w-80 rounded-[4px] border border-border bg-white p-4 shadow-elevated">
                  <div className="flex items-center justify-between border-b border-border pb-2 text-xs font-semibold text-brown">
                    <span>Notifications</span>
                    <button
                      type="button"
                      onClick={() => setNotifOpen(false)}
                      className="text-brown-muted"
                    >
                      Close
                    </button>
                  </div>
                  <div className="mt-2 max-h-60 space-y-2 overflow-y-auto text-xs">
                    {notifications.length === 0 ? (
                      <p className="py-3 text-brown-muted">No recent alerts.</p>
                    ) : (
                      notifications.slice(0, 6).map((n) => (
                        <div key={n._id} className="border-b border-border/50 pb-2">
                          <div className="font-medium text-brown">{n.title}</div>
                          <div className="text-brown-muted">{n.message}</div>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>

            <div className="hidden items-center gap-2 border-l border-border pl-3 sm:flex">
              <div className="text-right">
                <div className="text-xs font-semibold text-brown">{user.name}</div>
                <Badge variant="champagne">{formatStatusLabel(user.role)}</Badge>
              </div>
            </div>
          </div>
        </header>

        <main className="min-w-0 flex-1 p-4 sm:p-6 lg:p-8 print:p-0">{children}</main>
      </div>

      {/* Mobile Drawer */}
      <AnimatePresence>
        {mobileOpen && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setMobileOpen(false)}
              className="fixed inset-0 z-50 bg-brown/40 lg:hidden print:hidden"
            />
            <motion.aside
              initial={{ x: '-100%' }}
              animate={{ x: 0 }}
              exit={{ x: '-100%' }}
              className="fixed bottom-0 left-0 top-0 z-50 w-72 shadow-elevated lg:hidden print:hidden"
            >
              <SidebarContent isMobile />
            </motion.aside>
          </>
        )}
      </AnimatePresence>
    </div>
  );
}
