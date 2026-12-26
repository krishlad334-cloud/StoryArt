'use client';

import React, { useEffect, useRef } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  FileDown,
  Gavel,
  Heart,
  LogOut,
  MapPin,
  Package,
  User as UserIcon,
} from 'lucide-react';
import { StoreHeader } from '@/components/layout/StoreHeader';
import { MobileBottomNav } from '@/components/layout/MobileBottomNav';
import { StoryArtLoader } from '@/components/ui/StoryArtLoader';
import { cn } from '@/lib/utils';
import { useStoryArtStore } from '@/store/useStore';

const ACCOUNT_LINKS = [
  { href: '/account/profile', label: 'Profile & Activity', mobileLabel: 'Profile', icon: UserIcon },
  { href: '/account/orders', label: 'My Orders', mobileLabel: 'Orders', icon: Package },
  { href: '/account/my-auctions', label: 'My Auctions & Bids', mobileLabel: 'Auctions', icon: Gavel },
  { href: '/account/downloads', label: 'Digital Downloads', mobileLabel: 'Downloads', icon: FileDown },
  { href: '/account/wishlist', label: 'Wishlist', mobileLabel: 'Wishlist', icon: Heart },
  { href: '/account/addresses', label: 'Saved Addresses', mobileLabel: 'Addresses', icon: MapPin },
];

export default function AccountLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const user = useStoryArtStore((s) => s.user);
  const authLoaded = useStoryArtStore((s) => s.authLoaded);
  const logout = useStoryArtStore((s) => s.logout);
  const isSigningOutRef = useRef(false);

  useEffect(() => {
    router.prefetch('/login');
  }, [router]);

  useEffect(() => {
    if (authLoaded && !user && !isSigningOutRef.current) {
      const target =
        pathname && pathname !== '/account'
          ? `/login?redirect=${encodeURIComponent(pathname)}`
          : '/login';
      router.replace(target);
    }
  }, [authLoaded, user, pathname, router]);

  if (!authLoaded || !user) {
    return (
      <StoryArtLoader
        fullScreen
        label={!authLoaded ? 'Verifying Collector Session...' : 'Opening Collector Sign In...'}
      />
    );
  }

  return (
    <div className="flex min-h-screen w-full min-w-0 flex-col overflow-x-clip pb-24 lg:pb-0 print:pb-0">
      <StoreHeader />
      <main className="gallery-container w-full min-w-0 flex-1 overflow-x-clip py-5 sm:py-12 print:m-0 print:max-w-none print:p-0">
          <div className="grid w-full min-w-0 grid-cols-1 gap-5 sm:gap-6 lg:grid-cols-12 lg:gap-8 print:block">
            {/* Mobile & Tablet Collector Header + Pill Navigation */}
            <div className="w-full min-w-0 space-y-3 lg:hidden print:hidden">
              <div className="flex w-full min-w-0 flex-wrap items-center justify-between gap-3 rounded-[4px] border border-border bg-white p-3.5 shadow-card sm:p-4">
                <div className="min-w-0 flex-1">
                  <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-terracotta">
                    Collector Account
                  </p>
                  <p className="mt-0.5 truncate font-serif text-xl font-medium text-brown">
                    {user.name}
                  </p>
                  <p className="truncate text-xs text-brown-muted">{user.email}</p>
                </div>
                <button
                  type="button"
                  onClick={async () => {
                    isSigningOutRef.current = true;
                    await logout();
                    router.replace('/login');
                  }}
                  className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-[3px] border border-[#C66B6B]/40 bg-[#F8E4E4]/50 px-3 text-xs font-semibold text-[#9E4747] transition-colors hover:bg-[#F8E4E4]"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  Sign Out
                </button>
              </div>

              <nav
                aria-label="Account sections"
                className="grid w-full min-w-0 grid-cols-3 gap-1.5 rounded-[4px] border border-border bg-white p-1.5 shadow-card sm:grid-cols-6 sm:gap-2 sm:p-2"
              >
                {ACCOUNT_LINKS.map((item) => {
                  const Icon = item.icon;
                  const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      aria-current={active ? 'page' : undefined}
                      className={cn(
                        'flex min-h-[40px] w-full min-w-0 items-center justify-center gap-1 rounded-[3px] px-1.5 py-2 text-[11px] font-medium transition-colors sm:min-h-[42px] sm:gap-1.5 sm:px-2.5 sm:text-xs',
                        active
                          ? 'bg-brown text-ivory shadow-xs'
                          : 'bg-ivory/70 text-brown-muted hover:bg-champagne/60 hover:text-brown'
                      )}
                    >
                      <Icon className={cn('h-3.5 w-3.5 shrink-0', active ? 'text-ivory' : 'text-terracotta')} />
                      <span className="truncate">{item.mobileLabel}</span>
                    </Link>
                  );
                })}
              </nav>
            </div>
            <aside className="hidden lg:col-span-3 lg:block print:hidden">
              <div className="rounded-[4px] border border-border bg-white p-5 shadow-card">
                <div className="border-b border-border pb-4">
                  <p className="text-[11px] uppercase tracking-widest text-terracotta">
                    Collector Account
                  </p>
                  <p className="mt-1 font-serif text-2xl font-medium text-brown">{user.name}</p>
                  <p className="truncate text-xs text-brown-muted">{user.email}</p>
                </div>

                <nav
                  aria-label="Collector account menu"
                  className="mt-4 flex gap-2 overflow-x-auto pb-2 lg:flex-col lg:overflow-visible lg:pb-0"
                >
                  {ACCOUNT_LINKS.map((item) => {
                    const Icon = item.icon;
                    const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
                    return (
                      <Link
                        key={item.href}
                        href={item.href}
                        className={cn(
                          'inline-flex shrink-0 items-center gap-2.5 rounded-[3px] px-3 py-2.5 text-xs font-medium transition-colors',
                          active
                            ? 'bg-champagne/70 font-semibold text-brown'
                            : 'text-brown-muted hover:bg-ivory hover:text-brown'
                        )}
                      >
                        <Icon className="h-4 w-4 text-terracotta" />
                        {item.label}
                      </Link>
                    );
                  })}

                  <button
                    type="button"
                    onClick={async () => {
                      isSigningOutRef.current = true;
                      await logout();
                      router.replace('/login');
                    }}
                    className="inline-flex shrink-0 items-center gap-2.5 rounded-[3px] px-3 py-2.5 text-left text-xs font-medium text-[#9E4747] hover:bg-[#F8E4E4]/60"
                  >
                    <LogOut className="h-4 w-4" />
                    Sign Out
                  </button>
                </nav>
              </div>
            </aside>

            <section className="w-full min-w-0 lg:col-span-9">{children}</section>
          </div>
      </main>
      <MobileBottomNav />
    </div>
  );
}
