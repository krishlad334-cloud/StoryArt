'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowUpRight,
  Gavel,
  Heart,
  HelpCircle,
  Home,
  Info,
  Layers,
  LayoutGrid,
  Mail,
  Menu,
  Package,
  Search,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Truck,
  User as UserIcon,
  X,
} from 'lucide-react';
import { StoryArtLogo } from '@/components/brand/StoryArtLogo';
import { NotificationBellMenu } from './NotificationBellMenu';
import { Badge } from '@/components/ui/primitives';
import { cn, formatStatusLabel } from '@/lib/utils';
import { useStoryArtStore } from '@/store/useStore';

const NAV_LINKS_LANDING = [
  { href: '/', label: 'Home' },
  { href: '/shop', label: 'Shop' },
  { href: '/collections', label: 'Collections' },
  { href: '/about', label: 'About Us' },
];

const NAV_LINKS_INNER = [
  { href: '/shop', label: 'Shop' },
  { href: '/collections', label: 'Collections' },
  { href: '/shop?category=roller-blinds', label: 'Roller Blinds' },
  { href: '/auction', label: 'Live Auction' },
  { href: '/about', label: 'Our Story' },
  { href: '/contact', label: 'Contact' },
];

export function StoreHeader() {
  const pathname = usePathname() || '/';
  const router = useRouter();
  const [searchOpen, setSearchOpen] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [scrolledPastHero, setScrolledPastHero] = useState(false);

  const isLandingPage = pathname === '/' || pathname === '/landing';
  const navLinks = isLandingPage ? NAV_LINKS_LANDING : NAV_LINKS_INNER;

  useEffect(() => {
    setMobileMenuOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!mobileMenuOpen) return undefined;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMobileMenuOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKey);
    };
  }, [mobileMenuOpen]);

  useEffect(() => {
    if (!isLandingPage) {
      setScrolledPastHero(false);
      return undefined;
    }
    const onScroll = () => {
      setScrolledPastHero(window.scrollY > 40);
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, [isLandingPage]);

  const user = useStoryArtStore((s) => s.user);
  const cart = useStoryArtStore((s) => s.cart);
  const wishlistIds = useStoryArtStore((s) => s.wishlistIds);
  const setCartDrawerOpen = useStoryArtStore((s) => s.setCartDrawerOpen);

  const totalItems = cart.items.reduce((sum, item) => sum + item.quantity, 0);
  const isAdminUser =
    user?.role === 'super_admin' ||
    user?.role === 'product_manager' ||
    user?.role === 'order_manager';
  const userInitial = user?.name?.trim()?.charAt(0)?.toUpperCase() || 'S';

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const q = searchQuery.trim();
    setSearchOpen(false);
    setNotificationsOpen(false);
    router.push(q ? `/shop?search=${encodeURIComponent(q)}` : '/shop');
  };

  return (
    <>
      <header
        className={cn(
          'z-50 transition-colors duration-300 print:hidden',
          isLandingPage
            ? scrolledPastHero || searchOpen
              ? 'fixed inset-x-0 top-0 border-b border-border bg-ivory/95 backdrop-blur-md'
              : 'fixed inset-x-0 top-0 border-b border-[#183D34]/10 bg-[#FAF6EE]/50 backdrop-blur-md'
            : 'sticky top-0 border-b border-border bg-ivory/95 backdrop-blur-md'
        )}
      >
        <a
          href="#main-content"
          className="sr-only fixed left-3 top-3 z-[70] rounded-[3px] bg-brown px-4 py-2 text-xs font-semibold uppercase tracking-wider text-white focus:not-sr-only"
        >
          Skip to content
        </a>
        {/* Main Navigation */}
        <div className="gallery-container flex h-16 items-center justify-between gap-1 min-[360px]:gap-1.5 sm:h-20 sm:gap-4">
          {/* Left: Mobile Menu Trigger + Calligraphic Brush Logo */}
          <div className="flex shrink-0 items-center gap-1 min-[360px]:gap-1.5">
            <button
              type="button"
              onClick={() => {
                setSearchOpen(false);
                setNotificationsOpen(false);
                setMobileMenuOpen(true);
              }}
              aria-label="Open mobile menu"
              className="inline-flex h-8 w-8 items-center justify-center rounded-[3px] text-brown hover:bg-champagne/60 min-[360px]:h-9 min-[360px]:w-9 lg:hidden"
            >
              <Menu className="h-[18px] w-[18px]" />
            </button>
            <Link href="/" aria-label="Story Art Studio Home" className="inline-flex items-center">
              <StoryArtLogo compact className="sm:hidden" />
              <StoryArtLogo className="hidden sm:inline-flex" />
            </Link>
          </div>

          {/* Center: Clean Editorial Nav Links */}
          <nav className="hidden items-center gap-4 lg:flex xl:gap-6 2xl:gap-8" aria-label="Main navigation">
            {navLinks.map((link) => {
              const active =
                link.href === '/'
                  ? pathname === '/'
                  : pathname === link.href || pathname.startsWith(`${link.href}/`);
              return (
                <Link
                  key={link.href}
                  href={link.href}
                  prefetch={
                    user ||
                    link.href === '/' ||
                    link.href.startsWith('/shop') ||
                    link.href === '/collections' ||
                    link.href === '/auction' ||
                    link.href === '/about' ||
                    link.href === '/contact'
                      ? undefined
                      : false
                  }
                  className={cn(
                    'relative whitespace-nowrap py-1 text-[13px] font-medium tracking-[0.02em] transition-colors',
                    active
                      ? 'text-brown'
                      : 'text-brown-muted hover:text-brown'
                  )}
                >
                  <span>{link.label}</span>
                  {active && (
                    <motion.span
                      layoutId="nav-underline"
                      className="absolute bottom-0 left-0 right-0 h-[1.5px] bg-brown"
                    />
                  )}
                </Link>
              );
            })}
          </nav>

          {/* Right: Utility Icons + Canvas CTA */}
          <div className="flex shrink-0 items-center gap-0 min-[360px]:gap-0.5 sm:gap-1.5">
            <button
              type="button"
              onClick={() => {
                setNotificationsOpen(false);
                setSearchOpen((v) => !v);
              }}
              className="inline-flex h-8 w-8 items-center justify-center rounded-[3px] text-brown hover:bg-champagne/60 min-[360px]:h-9 min-[360px]:w-9 sm:h-10 sm:w-10"
              aria-label="Search artworks"
            >
              <Search className="h-4 w-4 sm:h-[18px] sm:w-[18px]" />
            </button>

            <Link
              href={user ? '/account/wishlist' : '/login'}
              prefetch={user ? undefined : false}
              className="relative hidden h-9 w-9 items-center justify-center rounded-[3px] text-brown hover:bg-champagne/60 sm:inline-flex sm:h-10 sm:w-10"
              aria-label="Wishlist"
            >
              <Heart className="h-4 w-4 sm:h-[18px] sm:w-[18px]" />
              {wishlistIds.length > 0 && (
                <span className="absolute right-1 top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-brown px-1 text-[10px] font-semibold text-ivory">
                  {wishlistIds.length}
                </span>
              )}
            </Link>

            <NotificationBellMenu
              isOpen={notificationsOpen}
              onOpenChange={(open) => {
                if (open) setSearchOpen(false);
                setNotificationsOpen(open);
              }}
            />

            <Link
              href={user ? '/account/profile' : '/login'}
              prefetch={user ? undefined : false}
              className="hidden h-10 w-10 items-center justify-center rounded-[3px] text-brown hover:bg-champagne/60 lg:inline-flex"
              aria-label={user ? 'My Account' : 'Sign In'}
            >
              <UserIcon className="h-[18px] w-[18px]" />
            </Link>

            <Link
              href={isAdminUser ? '/admin/dashboard' : '/admin/login'}
              prefetch={false}
              className="inline-flex h-8 w-8 items-center justify-center rounded-[3px] text-brown transition-colors hover:bg-champagne/60 min-[360px]:h-9 min-[360px]:w-9 sm:h-10 sm:w-10"
              aria-label={isAdminUser ? 'Admin Dashboard' : 'Admin Portal Login'}
              title={isAdminUser ? 'Admin Dashboard' : 'Admin Portal Login'}
            >
              <ShieldCheck className="h-4 w-4 sm:h-[18px] sm:w-[18px]" />
            </Link>

            <button
              type="button"
              onClick={() => {
                setNotificationsOpen(false);
                if (!user) {
                  setSearchOpen(false);
                  router.push('/login?redirect=%2Fcart');
                  return;
                }
                setCartDrawerOpen(true);
              }}
              className="relative inline-flex h-8 items-center gap-0.5 rounded-[3px] px-1 text-brown hover:bg-champagne/60 min-[360px]:h-9 min-[360px]:gap-1 min-[360px]:px-1.5 sm:h-10 sm:gap-1.5 sm:px-2.5"
              aria-label="Shopping Bag"
            >
              <ShoppingBag className="h-4 w-4 sm:h-[18px] sm:w-[18px]" />
              <span className="text-xs font-semibold tabular-nums">{totalItems}</span>
            </button>

            <Link
              href="/shop"
              className="ml-1.5 hidden items-center gap-1.5 whitespace-nowrap rounded-[2px] border border-brown/40 px-3 py-2 text-xs font-medium text-brown transition-colors hover:border-brown hover:bg-champagne/60 lg:inline-flex xl:px-3.5"
            >
              <span>Shop Canvas Art</span>
              <ArrowUpRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>

        {/* Expandable Search Bar */}
        <AnimatePresence>
          {searchOpen && (
            <motion.div
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: 'auto', opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              className="overflow-hidden border-t border-border bg-white"
            >
              <form
                onSubmit={handleSearchSubmit}
                className="gallery-container flex items-center gap-3 py-3.5"
              >
                <Search className="h-4 w-4 text-brown-muted" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search canvas art, abstract prints, landscapes..."
                  className="w-full bg-transparent text-sm text-brown placeholder:text-brown-soft focus:outline-none"
                  autoFocus
                />
                <button
                  type="submit"
                  className="rounded-[3px] bg-brown px-4 py-2 text-xs font-medium uppercase tracking-wider text-white hover:bg-brown-deep"
                >
                  Search
                </button>
                <button
                  type="button"
                  onClick={() => setSearchOpen(false)}
                  className="p-1 text-brown-muted hover:text-brown"
                  aria-label="Close search"
                >
                  <X className="h-4 w-4" />
                </button>
              </form>
            </motion.div>
          )}
        </AnimatePresence>

      </header>

      {/* Mobile App-Style Studio Menu Bottom Sheet (< lg) */}
      <AnimatePresence>
        {mobileMenuOpen && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.18 }}
              onClick={() => setMobileMenuOpen(false)}
              className="fixed inset-0 z-[70] bg-brown/45 backdrop-blur-[2px] lg:hidden print:hidden"
            />
            <motion.aside
              id="mobile-store-menu-sheet"
              role="dialog"
              aria-modal="true"
              aria-label="Mobile menu"
              initial={{ y: '100%' }}
              animate={{ y: 0 }}
              exit={{ y: '100%' }}
              transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
              className="fixed inset-x-0 bottom-0 z-[75] flex max-h-[85dvh] flex-col overflow-hidden rounded-t-2xl border-t border-border bg-ivory shadow-[0_-16px_44px_-8px_rgba(24,61,52,0.28)] lg:hidden print:hidden"
            >
              {/* Drag indicator & studio header */}
              <div className="shrink-0 border-b border-border bg-white px-4 pb-3 pt-2">
                <div
                  aria-hidden="true"
                  className="mx-auto mb-2.5 h-1 w-10 rounded-full bg-brown/20"
                />
                <div className="flex items-center justify-between gap-2">
                  <div className="flex min-w-0 items-center gap-2.5">
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-brown text-xs font-semibold text-ivory">
                      {userInitial}
                    </span>
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className="font-serif text-base font-medium leading-none text-brown">
                          Studio Menu
                        </span>
                        <Badge variant="champagne" className="shrink-0 text-[9px]">
                          {user
                            ? isAdminUser
                              ? formatStatusLabel(user.role)
                              : 'Collector'
                            : 'Guest'}
                        </Badge>
                      </div>
                      <p className="mt-0.5 truncate text-[11px] text-brown-muted">
                        {user ? user.name : 'Sign in for cart, orders & auctions'}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setMobileMenuOpen(false)}
                    aria-label="Close mobile menu"
                    className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-border bg-ivory/70 text-brown transition-colors hover:bg-champagne/60"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              </div>

              {/* Grouped App Tile Grid */}
              <nav
                aria-label="Studio navigation"
                className="flex-1 space-y-3 overflow-y-auto overscroll-contain px-3.5 py-3"
              >
                {[
                  {
                    title: 'Explore Studio',
                    items: [
                      { href: '/', matchPath: '/', label: '3D Showroom', icon: Home },
                      { href: '/shop', matchPath: '/shop', label: 'Shop Canvas', icon: LayoutGrid },
                      { href: '/collections', matchPath: '/collections', label: 'Collections', icon: Sparkles },
                      {
                        href: '/shop?category=roller-blinds',
                        matchPath: '',
                        label: 'Roller Blinds',
                        icon: Layers,
                      },
                      { href: '/auction', matchPath: '/auction', label: 'Live Auction', icon: Gavel },
                      {
                        href: user ? '/cart' : '/login?redirect=%2Fcart',
                        matchPath: '/cart',
                        label: totalItems > 0 ? `Bag (${totalItems})` : 'Shopping Bag',
                        icon: ShoppingBag,
                      },
                    ],
                  },
                  {
                    title: 'Patron & Studio',
                    items: [
                      {
                        href: user ? '/account/wishlist' : '/login',
                        matchPath: '/account/wishlist',
                        label: wishlistIds.length > 0 ? `Wishlist (${wishlistIds.length})` : 'Wishlist',
                        icon: Heart,
                      },
                      {
                        href: user ? '/account/orders' : '/login?redirect=%2Faccount%2Forders',
                        matchPath: '/account/orders',
                        label: 'My Orders',
                        icon: Package,
                      },
                      {
                        href: '/track-order',
                        matchPath: '/track-order',
                        label: 'Track Order',
                        icon: Truck,
                      },
                      { href: '/about', matchPath: '/about', label: 'Our Story', icon: Info },
                      { href: '/faq', matchPath: '/faq', label: 'FAQ', icon: HelpCircle },
                      { href: '/contact', matchPath: '/contact', label: 'Contact Studio', icon: Mail },
                    ],
                  },
                ].map((group) => (
                  <div key={group.title} className="space-y-1.5">
                    <p className="px-0.5 text-[10px] font-semibold uppercase tracking-[0.18em] text-brown-muted">
                      {group.title}
                    </p>
                    <div className="grid grid-cols-2 gap-2">
                      {group.items.map((item) => {
                        const Icon = item.icon;
                        const active = item.matchPath
                          ? item.matchPath === '/'
                            ? pathname === '/' || pathname === '/landing'
                            : pathname === item.matchPath || pathname.startsWith(`${item.matchPath}/`)
                          : false;
                        return (
                          <Link
                            key={item.label}
                            href={item.href}
                            prefetch={user || !item.href.startsWith('/account') ? undefined : false}
                            onClick={() => setMobileMenuOpen(false)}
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
                  href={user ? '/account/profile' : '/login'}
                  prefetch={user ? undefined : false}
                  onClick={() => setMobileMenuOpen(false)}
                  className="inline-flex h-11 items-center justify-center gap-2 rounded-xl border border-border bg-ivory/80 px-3 text-xs font-semibold text-brown transition-colors hover:bg-champagne/50"
                >
                  <UserIcon className="h-4 w-4 shrink-0" />
                  <span className="truncate">{user ? 'My Account' : 'Sign In'}</span>
                </Link>
                <Link
                  href={isAdminUser ? '/admin/dashboard' : '/admin/login'}
                  prefetch={false}
                  onClick={() => setMobileMenuOpen(false)}
                  className="inline-flex h-11 items-center justify-center gap-2 rounded-xl border border-brown bg-brown px-3 text-xs font-semibold text-ivory transition-colors hover:bg-brown-deep"
                >
                  <ShieldCheck className="h-4 w-4 shrink-0 text-champagne" />
                  <span className="truncate">{isAdminUser ? 'Admin Studio' : 'Admin Portal'}</span>
                </Link>
              </div>
            </motion.aside>
          </>
        )}
      </AnimatePresence>
    </>
  );
}
