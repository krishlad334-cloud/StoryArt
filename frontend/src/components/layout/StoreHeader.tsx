'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowUpRight,
  Heart,
  Menu,
  Search,
  ShoppingBag,
  User as UserIcon,
  X,
} from 'lucide-react';
import { StoryArtLogo } from '@/components/brand/StoryArtLogo';
import { NotificationBellMenu } from './NotificationBellMenu';
import { cn } from '@/lib/utils';
import { useStoryArtStore } from '@/store/useStore';

const NAV_LINKS = [
  { href: '/shop', label: 'Shop' },
  { href: '/collections', label: 'Collections' },
  { href: '/shop?category=roller-blinds', label: 'Roller Blinds' },
  { href: '/auction', label: 'Live Auction' },
  { href: '/about', label: 'Our Story' },
  { href: '/contact', label: 'Contact' },
];

export function StoreHeader() {
  const pathname = usePathname();
  const router = useRouter();
  const [searchOpen, setSearchOpen] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const mobileMenuButtonRef = useRef<HTMLButtonElement>(null);
  const mobileMenuCloseButtonRef = useRef<HTMLButtonElement>(null);
  const mobileNavigationRef = useRef<HTMLElement>(null);

  const user = useStoryArtStore((s) => s.user);
  const cart = useStoryArtStore((s) => s.cart);
  const wishlistIds = useStoryArtStore((s) => s.wishlistIds);
  const isMobileMenuOpen = useStoryArtStore((s) => s.isMobileMenuOpen);
  const setMobileMenuOpen = useStoryArtStore((s) => s.setMobileMenuOpen);
  const setCartDrawerOpen = useStoryArtStore((s) => s.setCartDrawerOpen);

  const totalItems = cart.items.reduce((sum, item) => sum + item.quantity, 0);

  useEffect(() => {
    if (!isMobileMenuOpen) return;

    const previousOverflow = document.body.style.overflow;
    const menuButton = mobileMenuButtonRef.current;
    const handleMenuKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        setMobileMenuOpen(false);
        return;
      }

      if (event.key !== 'Tab') return;
      const focusableElements =
        mobileNavigationRef.current?.querySelectorAll<HTMLElement>(
          'a[href], button:not([disabled]), input:not([disabled])'
        );
      if (!focusableElements?.length) return;

      const firstElement = focusableElements[0];
      const lastElement = focusableElements[focusableElements.length - 1];
      if (event.shiftKey && document.activeElement === firstElement) {
        event.preventDefault();
        lastElement.focus();
      } else if (!event.shiftKey && document.activeElement === lastElement) {
        event.preventDefault();
        firstElement.focus();
      }
    };

    document.body.style.overflow = 'hidden';
    mobileMenuCloseButtonRef.current?.focus();
    window.addEventListener('keydown', handleMenuKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', handleMenuKeyDown);
      menuButton?.focus();
    };
  }, [isMobileMenuOpen, setMobileMenuOpen]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const q = searchQuery.trim();
    setSearchOpen(false);
    setNotificationsOpen(false);
    router.push(q ? `/shop?search=${encodeURIComponent(q)}` : '/shop');
  };

  return (
    <>
      <header className="sticky top-0 z-50 border-b border-border bg-ivory/95 backdrop-blur-md print:hidden">
        <a
          href="#main-content"
          className="sr-only fixed left-3 top-3 z-[70] rounded-[3px] bg-brown px-4 py-2 text-xs font-semibold uppercase tracking-wider text-white focus:not-sr-only"
        >
          Skip to content
        </a>
        {/* Main Navigation */}
        <div className="gallery-container flex h-16 items-center justify-between gap-1 min-[360px]:gap-1.5 sm:h-20 sm:gap-4">
          {/* Left: Mobile Menu Button + Calligraphic Brush Logo */}
          <div className="flex shrink-0 items-center gap-1 min-[360px]:gap-2 sm:gap-3">
            <button
              ref={mobileMenuButtonRef}
              type="button"
              onClick={() => {
                setNotificationsOpen(false);
                setMobileMenuOpen(true);
              }}
              aria-expanded={isMobileMenuOpen}
              aria-controls="mobile-navigation"
              className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-[3px] text-brown hover:bg-champagne/70 min-[360px]:h-9 min-[360px]:w-9 lg:hidden"
              aria-label="Open navigation menu"
            >
              <Menu className="h-5 w-5" />
            </button>

            <Link href="/" aria-label="STORY ART Home" className="inline-flex items-center">
              <StoryArtLogo compact className="sm:hidden" />
              <StoryArtLogo className="hidden sm:inline-flex" />
            </Link>
          </div>

          {/* Center: Clean Editorial Nav Links */}
          <nav className="hidden items-center gap-4 lg:flex xl:gap-7 2xl:gap-8" aria-label="Main navigation">
            {NAV_LINKS.map((link) => {
              const active = pathname === link.href || pathname.startsWith(`${link.href}/`);
              return (
                <Link
                  key={link.href}
                  href={link.href}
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
              className="inline-flex h-8 w-8 items-center justify-center rounded-[3px] text-brown hover:bg-champagne/60 min-[360px]:h-9 min-[360px]:w-9 sm:h-10 sm:w-10"
              aria-label={user ? 'My Account' : 'Sign In'}
            >
              <UserIcon className="h-4 w-4 sm:h-[18px] sm:w-[18px]" />
            </Link>

            <button
              type="button"
              onClick={() => {
                setNotificationsOpen(false);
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
      <AnimatePresence>
        {isMobileMenuOpen && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setMobileMenuOpen(false)}
              aria-hidden="true"
              className="fixed inset-0 z-[60] bg-brown/35 backdrop-blur-xs lg:hidden print:hidden"
            />
            <motion.aside
              ref={mobileNavigationRef}
              id="mobile-navigation"
              role="dialog"
              aria-modal="true"
              aria-label="Mobile navigation"
              initial={{ x: '-100%' }}
              animate={{ x: 0 }}
              exit={{ x: '-100%' }}
              transition={{ type: 'spring', damping: 28, stiffness: 260 }}
              className="fixed inset-y-0 left-0 z-[61] flex w-[85vw] max-w-sm flex-col bg-ivory shadow-elevated lg:hidden print:hidden"
            >
              <div className="flex items-center justify-between border-b border-border px-5 py-4">
                <Link
                  href="/"
                  onClick={() => setMobileMenuOpen(false)}
                  aria-label="STORY ART Home"
                >
                  <StoryArtLogo compact />
                </Link>
                <button
                  ref={mobileMenuCloseButtonRef}
                  type="button"
                  onClick={() => setMobileMenuOpen(false)}
                  className="p-2 text-brown"
                  aria-label="Close menu"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 py-6">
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
                    </Link>
                  ))}
                  <Link
                    href="/track-order"
                    onClick={() => setMobileMenuOpen(false)}
                    className="border-b border-border/60 py-3.5 text-sm font-medium uppercase tracking-[0.14em] text-brown"
                  >
                    Track Order
                  </Link>
                  <Link
                    href={user ? '/account/wishlist' : '/login'}
                    onClick={() => setMobileMenuOpen(false)}
                    className="flex items-center justify-between border-b border-border/60 py-3.5 text-sm font-medium uppercase tracking-[0.14em] text-brown"
                  >
                    <span className="inline-flex items-center gap-2.5">
                      <Heart className="h-4 w-4" />
                      Wishlist
                    </span>
                    {wishlistIds.length > 0 && (
                      <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-brown px-1.5 text-[10px] font-semibold text-ivory">
                        {wishlistIds.length}
                      </span>
                    )}
                  </Link>
                </div>

                <div className="mt-6 space-y-3">
                  <Link
                    href="/shop"
                    onClick={() => setMobileMenuOpen(false)}
                    className="flex items-center justify-center gap-2 rounded-[3px] bg-champagne px-4 py-3 text-xs font-semibold uppercase tracking-wider text-brown"
                  >
                    Shop Canvas Art
                  </Link>
                </div>
              </div>

              <div className="safe-pb border-t border-border bg-white px-5 pt-4">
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
    </>
  );
}
