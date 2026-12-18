'use client';

import React, { useEffect } from 'react';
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
import { StoreFooter } from '@/components/layout/StoreFooter';
import { StoreHeader } from '@/components/layout/StoreHeader';
import { MobileBottomNav } from '@/components/layout/MobileBottomNav';
import { Skeleton } from '@/components/ui/primitives';
import { cn } from '@/lib/utils';
import { useStoryArtStore } from '@/store/useStore';

const ACCOUNT_LINKS = [
  { href: '/account/profile', label: 'Profile & Activity', icon: UserIcon },
  { href: '/account/orders', label: 'My Orders', icon: Package },
  { href: '/account/my-auctions', label: 'My Auctions & Bids', icon: Gavel },
  { href: '/account/downloads', label: 'Digital Downloads', icon: FileDown },
  { href: '/account/wishlist', label: 'Wishlist', icon: Heart },
  { href: '/account/addresses', label: 'Saved Addresses', icon: MapPin },
];

export default function AccountLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const user = useStoryArtStore((s) => s.user);
  const authLoaded = useStoryArtStore((s) => s.authLoaded);
  const logout = useStoryArtStore((s) => s.logout);

  useEffect(() => {
    if (authLoaded && !user) {
      router.push(`/login?redirect=${encodeURIComponent(pathname)}`);
    }
  }, [authLoaded, user, pathname, router]);

  return (
    <div className="flex min-h-screen flex-col pb-24 lg:pb-0 print:pb-0">
      <StoreHeader />
      <main className="gallery-container flex-1 py-10 sm:py-14 print:m-0 print:max-w-none print:p-0">
        {!authLoaded || !user ? (
          <div className="grid gap-6 lg:grid-cols-12 print:hidden">
            <Skeleton className="hidden h-64 lg:col-span-3 lg:block" />
            <Skeleton className="h-96 lg:col-span-9" />
          </div>
        ) : (
          <div className="grid gap-8 lg:grid-cols-12 print:block">
            <nav className="mb-6 lg:hidden print:hidden" aria-label="Account sections">
              <select
                aria-label="Account section"
                value={
                  ACCOUNT_LINKS.find(
                    (item) => pathname === item.href || pathname.startsWith(`${item.href}/`)
                  )?.href ?? '/account/profile'
                }
                onChange={async (event) => {
                  if (event.currentTarget.value === 'sign-out') {
                    await logout();
                    router.push('/');
                    return;
                  }
                  router.push(event.currentTarget.value);
                }}
                className="h-11 w-full rounded-[3px] border border-border bg-white px-3 text-sm text-brown"
              >
                {ACCOUNT_LINKS.map((item) => (
                  <option key={item.href} value={item.href}>
                    {item.label}
                  </option>
                ))}
                <option value="sign-out">Sign Out</option>
              </select>
            </nav>
            <aside className="hidden lg:col-span-3 lg:block print:hidden">
              <div className="rounded-[4px] border border-border bg-white p-5 shadow-card">
                <div className="border-b border-border pb-4">
                  <p className="text-[11px] uppercase tracking-widest text-terracotta">
                    Collector Account
                  </p>
                  <p className="mt-1 font-serif text-2xl font-medium text-brown">{user.name}</p>
                  <p className="truncate text-xs text-brown-muted">{user.email}</p>
                </div>

                <nav className="mt-4 flex gap-2 overflow-x-auto pb-2 lg:flex-col lg:overflow-visible lg:pb-0">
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
                      await logout();
                      router.push('/');
                    }}
                    className="inline-flex shrink-0 items-center gap-2.5 rounded-[3px] px-3 py-2.5 text-left text-xs font-medium text-[#9E4747] hover:bg-[#F8E4E4]/60"
                  >
                    <LogOut className="h-4 w-4" />
                    Sign Out
                  </button>
                </nav>
              </div>
            </aside>

            <section className="lg:col-span-9">{children}</section>
          </div>
        )}
      </main>
      <StoreFooter />
      <MobileBottomNav />
    </div>
  );
}
