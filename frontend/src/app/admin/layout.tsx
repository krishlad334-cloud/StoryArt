'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { AnimatePresence, motion } from 'framer-motion';
import {
  BarChart3,
  Box,
  ChevronLeft,
  ChevronRight,
  CreditCard,
  FolderTree,
  Gavel,
  Images,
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
import { NotificationBellMenu } from '@/components/layout/NotificationBellMenu';
import { StoryArtLoader } from '@/components/ui/StoryArtLoader';
import { Badge } from '@/components/ui/primitives';
import { cn, formatStatusLabel } from '@/lib/utils';
import { useStoryArtStore } from '@/store/useStore';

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
  { href: '/admin/gallery', label: '3D Luxury Gallery', shortLabel: '3D Gallery', icon: Images, perm: 'homepage:read' },
  { href: '/admin/homepage', label: 'Homepage CMS', shortLabel: 'Homepage', icon: LayoutTemplate, perm: 'homepage:read' },
  { href: '/admin/reports', label: 'Reports & Export', shortLabel: 'Reports', icon: BarChart3, perm: 'reports:read' },
  { href: '/admin/settings', label: 'Settings & Roles', shortLabel: 'Settings', icon: Settings, perm: 'dashboard:read' },
];

const MOBILE_NAV_GROUPS: Array<{ title: string; hrefs: string[] }> = [
  {
    title: 'Overview & Catalog',
    hrefs: ['/admin/dashboard', '/admin/products', '/admin/categories', '/admin/inventory'],
  },
  {
    title: 'Orders & Patrons',
    hrefs: ['/admin/orders', '/admin/payments', '/admin/shipping', '/admin/customers'],
  },
  {
    title: 'Studio & Growth',
    hrefs: [
      '/admin/auctions',
      '/admin/coupons',
      '/admin/reviews',
      '/admin/gallery',
      '/admin/homepage',
      '/admin/reports',
      '/admin/settings',
    ],
  },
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
  const isSigningOutRef = useRef(false);
  useEffect(() => {
    if (!mobileOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setMobileOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [mobileOpen]);

  const isLoginPage = pathname === '/admin/login';

  useEffect(() => {
    if (!isLoginPage) {
      router.prefetch('/admin/login');
    }
  }, [isLoginPage, router]);

  useEffect(() => {
    if (!isLoginPage && authLoaded && !user && !isSigningOutRef.current) {
      const target =
        pathname && pathname !== '/admin'
          ? `/admin/login?redirect=${encodeURIComponent(pathname)}`
          : '/admin/login';
      router.replace(target);
    }
  }, [isLoginPage, authLoaded, user, pathname, router]);

  if (isLoginPage) {
    return <>{children}</>;
  }

  if (!authLoaded) {
    return (
      <StoryArtLoader
        fullScreen
        label="Verifying Studio Session..."
        sublabel="Checking authorized administrator credentials"
      />
    );
  }

  if (!user) {
    return (
      <StoryArtLoader
        fullScreen
        label="Opening Administrator Sign In..."
        sublabel="Taking you to the Story Art Studio Portal"
        actionHref="/admin/login"
        actionLabel="Go to Admin Login"
      />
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
                isSigningOutRef.current = true;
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

  const handleSignOut = async () => {
    isSigningOutRef.current = true;
    setMobileOpen(false);
    await logout();
    router.replace('/admin/login');
  };

  const SidebarContent = () => (
    <div className="flex h-full flex-col bg-white">
      <div
        className={cn(
          'flex h-16 items-center border-b border-border',
          collapsed ? 'justify-center px-2' : 'justify-between gap-2 px-3.5'
        )}
      >
        {!collapsed && (
          <Link
            href="/admin/dashboard"
            className="min-w-0 shrink overflow-hidden"
            aria-label="Story Art Admin home"
          >
            <StoryArtLogo compact showTagline={false} />
          </Link>
        )}
        <button
          type="button"
          onClick={() => setCollapsed((c) => !c)}
          className="flex h-7 w-7 shrink-0 items-center justify-center rounded-[3px] border border-border bg-ivory/80 text-brown-muted transition-colors hover:border-brown/40 hover:bg-champagne/60 hover:text-brown"
          aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
        >
          {collapsed ? <ChevronRight className="h-4 w-4" /> : <ChevronLeft className="h-4 w-4" />}
        </button>
      </div>

      <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-4">
        {permittedNav.map((item) => {
          const Icon = item.icon;
          const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
          return (
            <Link
              key={item.href}
              href={item.href}
              title={item.label}
              className={cn(
                'flex min-h-[42px] items-center rounded-[3px] py-2 text-xs font-medium transition-colors',
                collapsed ? 'justify-center px-0' : 'gap-3 px-3',
                active
                  ? 'bg-brown text-white shadow-xs'
                  : 'text-brown-muted hover:bg-champagne/40 hover:text-brown'
              )}
            >
              <Icon className="h-4 w-4 shrink-0" />
              {!collapsed && <span className="truncate">{item.label}</span>}
            </Link>
          );
        })}
      </nav>

      <div className="safe-pb space-y-2 border-t border-border p-3">
        <Link
          href="/"
          title="View Storefront"
          className={cn(
            'flex min-h-[40px] items-center rounded-[3px] py-2 text-xs text-brown-muted hover:bg-ivory hover:text-brown',
            collapsed ? 'justify-center px-0' : 'gap-2.5 px-3'
          )}
        >
          <ExternalLink className="h-4 w-4 shrink-0" />
          {!collapsed && <span>View Storefront</span>}
        </Link>
        <button
          type="button"
          onClick={() => void handleSignOut()}
          title="Sign Out"
          className={cn(
            'flex min-h-[40px] w-full items-center rounded-[3px] py-2 text-xs text-[#9E4747] hover:bg-[#F8E4E4]/60',
            collapsed ? 'justify-center px-0' : 'gap-2.5 px-3'
          )}
        >
          <LogOut className="h-4 w-4 shrink-0" />
          {!collapsed && <span>Sign Out</span>}
        </button>
      </div>
    </div>
  );

  const groupedMobileNav = MOBILE_NAV_GROUPS.map((group) => ({
    title: group.title,
    items: group.hrefs
      .map((href) => permittedNav.find((item) => item.href === href))
      .filter((item): item is (typeof ADMIN_NAV)[number] => Boolean(item)),
  })).filter((group) => group.items.length > 0);

  const curatorInitial = (user.name || 'S').trim().charAt(0).toUpperCase();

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
              <Link
                href="/admin/dashboard"
                className="shrink-0 lg:hidden"
                aria-label="Story Art Admin home"
              >
                <StoryArtLogo compact showTagline={false} />
              </Link>
              <span
                className="h-6 w-px shrink-0 bg-border lg:hidden"
                aria-hidden="true"
              />
              <div className="min-w-0">
                <div className="hidden truncate text-[10px] uppercase tracking-[0.2em] text-brown-muted lg:block">
                  Story Art Admin
                </div>
                <h1 className="truncate font-serif text-base font-medium text-brown sm:text-xl">
                  {pageTitle}
                </h1>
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

              <NotificationBellMenu
                isOpen={notifOpen}
                onOpenChange={setNotifOpen}
                variant="admin"
              />

              <div className="hidden items-center gap-2 border-l border-border pl-3 sm:flex">
                <div className="text-right">
                  <div className="text-xs font-semibold text-brown">{user.name}</div>
                  <Badge variant="champagne">{formatStatusLabel(user.role)}</Badge>
                </div>
              </div>
            </div>
          </div>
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
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-expanded={mobileOpen}
            aria-controls="mobile-studio-menu-sheet"
            className={cn(
              'relative flex min-h-[54px] flex-col items-center justify-center gap-0.5 px-1 py-1.5 text-[10px] transition-transform active:scale-95',
              !isBottomTabRoute || mobileOpen
                ? 'font-semibold text-brown'
                : 'font-medium text-brown-muted hover:text-brown'
            )}
          >
            {(!isBottomTabRoute || mobileOpen) && (
              <span
                aria-hidden="true"
                className="absolute top-0 h-[2.5px] w-7 rounded-b-full bg-brown"
              />
            )}
            <Menu
              className={cn(
                'h-[18px] w-[18px] transition-colors',
                !isBottomTabRoute || mobileOpen ? 'text-terracotta' : 'text-brown-muted'
              )}
            />
            <span className="truncate leading-tight">More</span>
          </button>
        </div>
      </nav>

      {/* Mobile App-Style Studio Menu Bottom Sheet */}
      <AnimatePresence>
        {mobileOpen && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.18 }}
              onClick={() => setMobileOpen(false)}
              className="fixed inset-0 z-50 bg-brown/45 backdrop-blur-[2px] lg:hidden print:hidden"
            />
            <motion.aside
              id="mobile-studio-menu-sheet"
              role="dialog"
              aria-modal="true"
              aria-label="Studio Menu"
              initial={{ y: '100%' }}
              animate={{ y: 0 }}
              exit={{ y: '100%' }}
              transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
              className="fixed inset-x-0 bottom-0 z-50 flex max-h-[85dvh] flex-col overflow-hidden rounded-t-2xl border-t border-border bg-ivory shadow-[0_-16px_44px_-8px_rgba(24,61,52,0.28)] lg:hidden print:hidden"
            >
              {/* Drag indicator & curator header */}
              <div className="shrink-0 border-b border-border bg-white px-4 pb-3 pt-2">
                <div
                  aria-hidden="true"
                  className="mx-auto mb-2.5 h-1 w-10 rounded-full bg-brown/20"
                />
                <div className="flex items-center justify-between gap-2">
                  <div className="flex min-w-0 items-center gap-2.5">
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-brown text-xs font-semibold text-ivory">
                      {curatorInitial}
                    </span>
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className="font-serif text-base font-medium leading-none text-brown">
                          Studio Menu
                        </span>
                        <Badge variant="champagne" className="shrink-0 text-[9px]">
                          {formatStatusLabel(user.role)}
                        </Badge>
                      </div>
                      <p className="mt-0.5 truncate text-[11px] text-brown-muted">
                        {user.name}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setMobileOpen(false)}
                    aria-label="Close drawer"
                    className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-border bg-ivory/70 text-brown transition-colors hover:bg-champagne/60"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              </div>

              {/* Grouped App Tile Grid */}
              <nav
                aria-label="Studio sections"
                className="flex-1 space-y-3 overflow-y-auto overscroll-contain px-3.5 py-3"
              >
                {groupedMobileNav.map((group) => (
                  <div key={group.title} className="space-y-1.5">
                    <p className="px-0.5 text-[10px] font-semibold uppercase tracking-[0.18em] text-brown-muted">
                      {group.title}
                    </p>
                    <div className="grid grid-cols-2 gap-2">
                      {group.items.map((item) => {
                        const Icon = item.icon;
                        const active =
                          pathname === item.href || pathname.startsWith(`${item.href}/`);
                        return (
                          <Link
                            key={item.href}
                            href={item.href}
                            onClick={() => setMobileOpen(false)}
                            className={cn(
                              'flex min-h-[42px] items-center gap-2 rounded-xl border px-2.5 py-1.5 transition-all active:scale-[0.98]',
                              active
                                ? 'border-brown bg-brown text-white shadow-sm'
                                : 'border-border bg-white text-brown hover:border-brown/35'
                            )}
                          >
                            <span
                              className={cn(
                                'flex h-7 w-7 shrink-0 items-center justify-center rounded-lg',
                                active
                                  ? 'bg-white/15 text-champagne'
                                  : 'bg-champagne/65 text-brown'
                              )}
                            >
                              <Icon className="h-3.5 w-3.5" />
                            </span>
                            <span className="min-w-0 truncate text-xs font-medium">
                              {item.label}
                            </span>
                          </Link>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </nav>

              {/* Balanced Dual Action Footer */}
              <div className="grid shrink-0 grid-cols-2 gap-2.5 border-t border-border bg-white px-4 pt-3 pb-[max(1rem,env(safe-area-inset-bottom))]">
                <Link
                  href="/"
                  onClick={() => setMobileOpen(false)}
                  className="inline-flex h-11 items-center justify-center gap-2 rounded-xl border border-border bg-ivory/80 px-3 text-xs font-semibold text-brown transition-colors hover:bg-champagne/50"
                >
                  <ExternalLink className="h-4 w-4 shrink-0" />
                  <span className="truncate">View Storefront</span>
                </Link>
                <button
                  type="button"
                  onClick={() => void handleSignOut()}
                  className="inline-flex h-11 items-center justify-center gap-2 rounded-xl border border-[#C66B6B]/40 bg-[#F8E4E4]/65 px-3 text-xs font-semibold text-[#9E4747] transition-colors hover:bg-[#F8E4E4]"
                >
                  <LogOut className="h-4 w-4 shrink-0" />
                  <span>Sign Out</span>
                </button>
              </div>
            </motion.aside>
          </>
        )}
      </AnimatePresence>
    </div>
  );
}
