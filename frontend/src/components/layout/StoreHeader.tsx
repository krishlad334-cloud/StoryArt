'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowUpRight,
  Heart,
  Search,
  ShieldCheck,
  ShoppingBag,
  User as UserIcon,
  X,
} from 'lucide-react';
import { StoryArtLogo } from '@/components/brand/StoryArtLogo';
import { NotificationBellMenu } from './NotificationBellMenu';
import { cn } from '@/lib/utils';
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
  const [searchQuery, setSearchQuery] = useState('');
  const [scrolledPastHero, setScrolledPastHero] = useState(false);

  const isLandingPage = pathname === '/' || pathname === '/landing';
  const navLinks = isLandingPage ? NAV_LINKS_LANDING : NAV_LINKS_INNER;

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
          {/* Left: Calligraphic Brush Logo */}
          <div className="flex shrink-0 items-center">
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
    </>
  );
}
