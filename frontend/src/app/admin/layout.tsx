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
  { href: '/admin/dashboard', label: 'Overview', shortLabel: 'Overview', icon: LayoutDashboard, perm: 'dashboard:read' },
  { href: '/admin/products', label: 'Products', shortLabel: 'Products', icon: ShoppingBag, perm: 'products:read' },
  { href: '/admin/categories', label: 'Categories', shortLabel: 'Categories', icon: FolderTree, perm: 'categories:read' },
  { href: '/admin/inventory', label: 'Inventory', shortLabel: 'Stock', icon: Box, perm: 'inventory:read' },
  { href: '/admin/orders', label: 'Orders', shortLabel: 'Orders', icon: Package, perm: 'orders:read' },
  { href: '/admin/payments', label: 'Payments', shortLabel: 'Payments', icon: CreditCard, perm: 'payments:read' },
  { href: '/admin/shipping', label: 'Shipping', shortLabel: 'Shipping', icon: Truck, perm: 'shipping:read' },
  { href: '/admin/auctions', label: 'Canvas Auctions', shortLabel: 'Auctions', icon: Gavel, perm: 'auctions:read' },
  { href: '/admin/customers', label: 'Customers', shortLabel: 'Patrons', icon: Users, perm: 'customers:read' },
  { href: '/admin/coupons', label: 'Coupons', shortLabel: 'Coupons', icon: TicketPercent, perm: 'coupons:read' },
  { href: '/admin/reviews', label: 'Reviews', shortLabel: 'Reviews', icon: MessageSquareQuote, perm: 'reviews:read' },
  { href: '/admin/homepage', label: 'Homepage CMS', shortLabel: 'Homepage', icon: LayoutTemplate, perm: 'homepage:read' },
  { href: '/admin/reports', label: 'Reports & Export', shortLabel: 'Reports', icon: BarChart3, perm: 'reports:read' },
  { href: '/admin/settings', label: 'Settings & Roles', shortLabel: 'Settings', icon: Settings, perm: 'dashboard:read' },
];

const PRIORITY_MOBILE_TAB_ROUTES = [
  '/admin/dashboard',
  '/admin/products',
  '/admin/orders',
  '/admin/auctions',
  '/admin/inventory',
  '/admin/customers',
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

  const mobileBottomTabs = [
    ...PRIORITY_MOBILE_TAB_ROUTES.map((href) => permittedNav.find((item) => item.href === href)).filter(
      (item): item is (typeof ADMIN_NAV)[number] => Boolean(item)
    ),
    ...permittedNav.filter((item) => !PRIORITY_MOBILE_TAB_ROUTES.includes(item.href)),
  ].slice(0, 4);

  const isBottomTabRoute = mobileBottomTabs.some(
    (t) => pathname === t.href || pathname.startsWith(`${t.href}/`)
  );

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
          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            aria-label="Close drawer"
            className="flex h-9 w-9 items-center justify-center rounded-[3px] text-brown hover:bg-champagne/40"
          >
            <X className="h-5 w-5" />
          </button>
        )}
      </div>

      {isMobile && (
        <div className="border-b border-border bg-ivory/70 px-4 py-3.5">
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0">
              <div className="truncate text-xs font-semibold text-brown">{user.name}</div>
              <div className="truncate text-[11px] text-brown-muted">{user.email}</div>
            </div>
            <Badge variant="champagne" className="shrink-0">
              {formatStatusLabel(user.role)}
            </Badge>
          </div>
        </div>
      )}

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
                'flex min-h-[42px] items-center gap-3 rounded-[3px] px-3 py-2 text-xs font-medium transition-colors',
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

      <div className="safe-pb space-y-2 border-t border-border p-3">
        <Link
          href="/"
          onClick={() => setMobileOpen(false)}
          className="flex min-h-[40px] items-center gap-2.5 rounded-[3px] px-3 py-2 text-xs text-brown-muted hover:bg-ivory hover:text-brown"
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
          className="flex min-h-[40px] w-full items-center gap-2.5 rounded-[3px] px-3 py-2 text-xs text-[#9E4747] hover:bg-[#F8E4E4]/60"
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
        <header className="sticky top-0 z-30 border-b border-border bg-white/95 backdrop-blur-md print:hidden">
          <div className="flex h-16 items-center justify-between gap-2 px-3.5 sm:px-6">
            <div className="flex min-w-0 items-center gap-2.5 sm:gap-3">
              <button
                type="button"
                onClick={() => setMobileOpen(true)}
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[3px] border border-border/70 bg-ivory/70 text-brown hover:bg-champagne/40 lg:hidden"
                aria-label="Open admin menu"
              >
                <Menu className="h-5 w-5" />
              </button>
              <div className="min-w-0">
                <div className="truncate text-[9px] uppercase tracking-[0.2em] text-brown-muted sm:text-[10px]">
                  Story Art Admin
                </div>
                <div className="truncate font-serif text-lg font-medium text-brown sm:text-xl">
                  {pageTitle}
                </div>
              </div>
            </div>

            <div className="flex shrink-0 items-center gap-2 sm:gap-3">
              <Link
                href="/"
                className="inline-flex h-9 items-center gap-1.5 rounded-[3px] border border-border bg-ivory/70 px-2.5 text-[11px] font-medium text-brown hover:bg-champagne/50 lg:hidden"
                title="View Storefront"
              >
                <ExternalLink className="h-3.5 w-3.5" />
                <span className="hidden min-[380px]:inline">Store</span>
              </Link>

              <div className="relative">
                <button
                  type="button"
                  onClick={() => setNotifOpen((v) => !v)}
                  className="relative flex h-9 w-9 items-center justify-center rounded-[3px] border border-border bg-ivory/60 text-brown hover:bg-champagne/40 sm:h-10 sm:w-10"
                  aria-label="Admin notifications"
                >
                  <Bell className="h-4 w-4" />
                  {notifications.some((n) => !n.isRead) && (
                    <span className="absolute right-1.5 top-1.5 h-2 w-2 rounded-full bg-terracotta" />
                  )}
                </button>
                {notifOpen && (
                  <div className="fixed inset-x-3 top-[68px] z-50 rounded-[4px] border border-border bg-white p-4 shadow-elevated sm:absolute sm:inset-x-auto sm:right-0 sm:top-full sm:mt-2 sm:w-80">
                    <div className="flex items-center justify-between border-b border-border pb-2 text-xs font-semibold text-brown">
                      <span>Notifications</span>
                      <button
                        type="button"
                        onClick={() => setNotifOpen(false)}
                        className="text-brown-muted hover:text-brown"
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
          </div>

          {/* Mobile & Tablet Horizontal Quick-Jump Module Pills */}
          <nav
            aria-label="Admin quick modules"
            className="flex gap-1.5 overflow-x-auto border-t border-border/70 bg-ivory/90 px-3.5 py-2 no-scrollbar lg:hidden"
          >
            {permittedNav.map((item) => {
              const Icon = item.icon;
              const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={cn(
                    'inline-flex shrink-0 items-center gap-1.5 rounded-[3px] border px-3 py-1.5 text-[11px] font-medium whitespace-nowrap transition-colors',
                    active
                      ? 'border-brown bg-brown text-ivory'
                      : 'border-border bg-white text-brown hover:bg-champagne/50'
                  )}
                >
                  <Icon className="h-3.5 w-3.5" />
                  <span>{item.shortLabel}</span>
                </Link>
              );
            })}
          </nav>
        </header>

        <main className="min-w-0 flex-1 p-3.5 pb-24 sm:p-6 sm:pb-24 lg:p-8 lg:pb-8 print:p-0">
          {children}
        </main>
      </div>

      {/* App-Like Mobile Bottom Navigation Bar matching Storefront */}
      <nav
        aria-label="Mobile admin app navigation"
        className="safe-pb fixed inset-x-0 bottom-0 z-40 border-t border-border bg-white/95 backdrop-blur-md shadow-[0_-4px_20px_rgba(24,61,52,0.06)] lg:hidden print:hidden"
      >
        <div
          className="grid"
          style={{ gridTemplateColumns: `repeat(${mobileBottomTabs.length + 1}, minmax(0, 1fr))` }}
        >
          {mobileBottomTabs.map((tab) => {
            const Icon = tab.icon;
            const active = pathname === tab.href || pathname.startsWith(`${tab.href}/`);
            return (
              <Link
                key={tab.href}
                href={tab.href}
                className={cn(
                  'relative flex min-h-[54px] flex-col items-center justify-center gap-0.5 px-1 py-1.5 text-[10px] transition-transform active:scale-95',
                  active ? 'font-semibold text-brown' : 'font-medium text-brown-muted hover:text-brown'
                )}
              >
                {active && (
                  <span
                    aria-hidden="true"
                    className="absolute top-0 h-[2.5px] w-7 rounded-b-full bg-brown"
                  />
                )}
                <Icon
                  className={cn(
                    'h-[18px] w-[18px] transition-colors',
                    active ? 'text-terracotta' : 'text-brown-muted'
                  )}
                />
                <span className="truncate leading-tight">{tab.shortLabel}</span>
              </Link>
            );
          })}

          <button
            type="button"
            onClick={() => setMobileOpen(true)}
            className={cn(
              'relative flex min-h-[54px] flex-col items-center justify-center gap-0.5 px-1 py-1.5 text-[10px] transition-transform active:scale-95',
              !isBottomTabRoute ? 'font-semibold text-brown' : 'font-medium text-brown-muted hover:text-brown'
            )}
          >
            {!isBottomTabRoute && (
              <span
                aria-hidden="true"
                className="absolute top-0 h-[2.5px] w-7 rounded-b-full bg-brown"
              />
            )}
            <Menu
              className={cn(
                'h-[18px] w-[18px] transition-colors',
                !isBottomTabRoute ? 'text-terracotta' : 'text-brown-muted'
              )}
            />
            <span className="truncate leading-tight">More</span>
          </button>
        </div>
      </nav>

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
