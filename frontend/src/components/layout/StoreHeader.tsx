'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Gavel,
  Heart,
  Menu,
  Search,
  ShoppingBag,
  User as UserIcon,
  X,
  ShieldCheck,
  Frame,
} from 'lucide-react';
import { StoryArtLogo } from '@/components/brand/StoryArtLogo';
import { cn } from '@/lib/utils';
import { useStoryArtStore } from '@/store/useStore';

const NAV_LINKS = [
  { href: '/shop', label: 'Shop' },
  { href: '/collections', label: 'Collections' },
  { href: '/customize', label: 'Custom Frame' },
  { href: '/auction', label: '7-Day Auction', accent: true },
  { href: '/about', label: 'Our Story' },
  { href: '/contact', label: 'Contact' },
];

export function StoreHeader({ announcementText }: { announcementText?: string }) {
  const pathname = usePathname();
  const router = useRouter();
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  const user = useStoryArtStore((s) => s.user);
  const cart = useStoryArtStore((s) => s.cart);
  const wishlistIds = useStoryArtStore((s) => s.wishlistIds);
  const isMobileMenuOpen = useStoryArtStore((s) => s.isMobileMenuOpen);
  const setMobileMenuOpen = useStoryArtStore((s) => s.setMobileMenuOpen);
  const setCartDrawerOpen = useStoryArtStore((s) => s.setCartDrawerOpen);

  const totalItems = cart.items.reduce((sum, item) => sum + item.quantity, 0);
  const isAdminUser = user && user.role !== 'customer';

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const q = searchQuery.trim();
    setSearchOpen(false);
    router.push(q ? `/shop?search=${encodeURIComponent(q)}` : '/shop');
  };

  return (
    <header className="sticky top-0 z-50 border-b border-border/80 bg-ivory/95 backdrop-blur-md">
      {/* 1. Announcement Bar */}
      <div className="bg-brown px-4 py-2 text-center text-[11px] tracking-[0.12em] text-ivory sm:text-xs">
        <div className="gallery-container flex flex-wrap items-center justify-center gap-x-3 gap-y-1">
          <span>
            {announcementText ||
              'Complimentary Insured Delivery Above ₹2,999 · Code STORY10 for 10% Collector Privilege'}
          </span>
          <Link
            href="/auction"
            className="inline-flex items-center gap-1 font-semibold text-terracotta underline-offset-4 hover:underline"
          >
            <Gavel className="h-3 w-3" />
            Live Auction Open
          </Link>
        </div>
      </div>

      {/* 2. Main Navigation */}
      <div className="gallery-container flex h-16 items-center justify-between gap-2 sm:h-20 sm:gap-4">
        {/* Left: Mobile Menu Button + Logo */}
        <div className="flex shrink-0 items-center gap-1 min-[360px]:gap-1.5 sm:gap-3">
          <button
            type="button"
            onClick={() => setMobileMenuOpen(true)}
            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-[3px] text-brown hover:bg-champagne/60 min-[360px]:h-9 min-[360px]:w-9 lg:hidden"
            aria-label="Open navigation menu"
          >
            <Menu className="h-5 w-5" />
          </button>

          <Link href="/" aria-label="STORY ART Home">
            <StoryArtLogo compact className="sm:hidden" />
            <StoryArtLogo className="hidden sm:inline-flex" />
          </Link>
        </div>

        {/* Center: Desktop Nav Links */}
        <nav className="hidden items-center gap-7 lg:flex" aria-label="Main navigation">
          {NAV_LINKS.map((link) => {
            const active = pathname === link.href || pathname.startsWith(`${link.href}/`);
            return (
              <Link
                key={link.href}
                href={link.href}
                className={cn(
                  'relative py-1 text-xs font-medium uppercase tracking-[0.14em] transition-colors',
                  link.accent
                    ? 'inline-flex items-center gap-1.5 text-brown hover:text-terracotta'
                    : active
                    ? 'text-brown'
                    : 'text-brown-muted hover:text-brown'
                )}
              >
                {link.accent && (
                  <span className="h-1.5 w-1.5 rounded-full bg-terracotta animate-pulse" />
                )}
                {link.label}
                {active && (
                  <motion.span
                    layoutId="nav-underline"
                    className="absolute bottom-0 left-0 right-0 h-[1.5px] bg-terracotta"
                  />
                )}
              </Link>
            );
          })}
        </nav>

        {/* Right: Utility Icons */}
        <div className="flex shrink-0 items-center gap-0.5 sm:gap-2">
          <button
            type="button"
            onClick={() => setSearchOpen((v) => !v)}
            className="inline-flex h-7 w-7 items-center justify-center rounded-[3px] text-brown hover:bg-champagne/50 min-[360px]:h-8 min-[360px]:w-8 sm:h-10 sm:w-10"
            aria-label="Search artworks"
          >
            <Search className="h-4 w-4 sm:h-[18px] sm:w-[18px]" />
          </button>

          {isAdminUser && (
            <Link
              href="/admin/dashboard"
              className="hidden items-center gap-1.5 rounded-[3px] border border-terracotta/50 bg-champagne/50 px-3 py-1.5 text-[11px] font-semibold uppercase tracking-wider text-brown hover:bg-champagne md:inline-flex"
            >
              <ShieldCheck className="h-3.5 w-3.5 text-terracotta" />
              Admin
            </Link>
          )}

          <Link
            href={user ? '/account/wishlist' : '/login'}
            className="relative inline-flex h-7 w-7 items-center justify-center rounded-[3px] text-brown hover:bg-champagne/50 min-[360px]:h-8 min-[360px]:w-8 sm:h-10 sm:w-10"
            aria-label="Wishlist"
          >
            <Heart className="h-4 w-4 sm:h-[18px] sm:w-[18px]" />
            {wishlistIds.length > 0 && (
              <span className="absolute right-1 top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-sage px-1 text-[10px] font-semibold text-white">
                {wishlistIds.length}
              </span>
            )}
          </Link>

          <Link
            href={user ? '/account/profile' : '/login'}
            className="inline-flex h-7 w-7 items-center justify-center rounded-[3px] text-brown hover:bg-champagne/50 min-[360px]:h-8 min-[360px]:w-8 sm:h-10 sm:w-10"
            aria-label={user ? 'My Account' : 'Sign In'}
          >
            <UserIcon className="h-4 w-4 sm:h-[18px] sm:w-[18px]" />
          </Link>

          <button
            type="button"
            onClick={() => setCartDrawerOpen(true)}
            className="relative inline-flex h-7 items-center gap-1 rounded-[3px] px-1 text-brown hover:bg-champagne/50 min-[360px]:h-8 min-[360px]:px-1.5 sm:h-10 sm:gap-1.5 sm:px-2.5"
            aria-label="Shopping Bag"
          >
            <ShoppingBag className="h-4 w-4 sm:h-[18px] sm:w-[18px]" />
            <span className="text-xs font-semibold tabular-nums">{totalItems}</span>
          </button>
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
                placeholder="Search impasto canvases, solid oak frames, botanical prints, digital templates..."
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

      {/* Mobile Navigation Drawer */}
      <AnimatePresence>
        {isMobileMenuOpen && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setMobileMenuOpen(false)}
              className="fixed inset-0 z-50 bg-brown/35 backdrop-blur-xs lg:hidden"
            />
            <motion.aside
              initial={{ x: '-100%' }}
              animate={{ x: 0 }}
              exit={{ x: '-100%' }}
              transition={{ type: 'spring', damping: 28, stiffness: 260 }}
              className="fixed bottom-0 left-0 top-0 z-50 flex w-[85vw] max-w-sm flex-col bg-ivory shadow-elevated lg:hidden"
            >
              <div className="flex items-center justify-between border-b border-border px-5 py-4">
                <StoryArtLogo compact />
                <button
                  type="button"
                  onClick={() => setMobileMenuOpen(false)}
                  className="p-2 text-brown"
                  aria-label="Close menu"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              <div className="flex-1 overflow-y-auto px-5 py-6">
                <div className="flex flex-col gap-1">
                  {NAV_LINKS.map((link) => (
                    <Link
                      key={link.href}
                      href={link.href}
                      onClick={() => setMobileMenuOpen(false)}
                      className={cn(
                        'flex items-center justify-between border-b border-border/60 py-3.5 text-sm font-medium uppercase tracking-[0.14em]',
                        pathname === link.href ? 'text-terracotta' : 'text-brown'
                      )}
                    >
                      <span>{link.label}</span>
                      {link.accent && (
                        <span className="rounded-[2px] bg-terracotta/20 px-2 py-0.5 text-[10px] text-brown">
                          Live
                        </span>
                      )}
                    </Link>
                  ))}
                  <Link
                    href="/track-order"
                    onClick={() => setMobileMenuOpen(false)}
                    className="border-b border-border/60 py-3.5 text-sm font-medium uppercase tracking-[0.14em] text-brown"
                  >
                    Track Order
                  </Link>
                </div>

                <div className="mt-6 space-y-3">
                  <Link
                    href="/customize"
                    onClick={() => setMobileMenuOpen(false)}
                    className="flex items-center justify-center gap-2 rounded-[3px] bg-champagne px-4 py-3 text-xs font-semibold uppercase tracking-wider text-brown"
                  >
                    <Frame className="h-4 w-4" />
                    Custom Frame Builder
                  </Link>
                  {isAdminUser && (
                    <Link
                      href="/admin/dashboard"
                      onClick={() => setMobileMenuOpen(false)}
                      className="flex items-center justify-center gap-2 rounded-[3px] border border-brown px-4 py-3 text-xs font-semibold uppercase tracking-wider text-brown"
                    >
                      <ShieldCheck className="h-4 w-4" />
                      Admin Dashboard
                    </Link>
                  )}
                </div>
              </div>

              <div className="border-t border-border bg-white px-5 py-4">
                {user ? (
                  <Link
                    href="/account/profile"
                    onClick={() => setMobileMenuOpen(false)}
                    className="flex items-center justify-between text-sm font-medium text-brown"
                  >
                    <span>Signed in as {user.name}</span>
                    <span className="text-xs uppercase tracking-wider text-terracotta">Account</span>
                  </Link>
                ) : (
                  <div className="grid grid-cols-2 gap-3">
                    <Link
                      href="/login"
                      onClick={() => setMobileMenuOpen(false)}
                      className="rounded-[3px] bg-brown py-2.5 text-center text-xs font-medium uppercase tracking-wider text-white"
                    >
                      Sign In
                    </Link>
                    <Link
                      href="/register"
                      onClick={() => setMobileMenuOpen(false)}
                      className="rounded-[3px] border border-brown py-2.5 text-center text-xs font-medium uppercase tracking-wider text-brown"
                    >
                      Register
                    </Link>
                  </div>
                )}
              </div>
            </motion.aside>
          </>
        )}
      </AnimatePresence>
    </header>
  );
}
