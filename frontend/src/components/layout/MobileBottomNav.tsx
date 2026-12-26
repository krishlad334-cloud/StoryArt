'use client';

import React from 'react';
import Link from 'next/link';
import { usePathname, useSearchParams } from 'next/navigation';
import { Gavel, Home, Layers, LayoutGrid, User as UserIcon } from 'lucide-react';
import { Suspense } from 'react';
import { cn } from '@/lib/utils';
import { useStoryArtStore } from '@/store/useStore';

function MobileBottomNavInner() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const user = useStoryArtStore((s) => s.user);
  const cart = useStoryArtStore((s) => s.cart);
  const isCartDrawerOpen = useStoryArtStore((s) => s.isCartDrawerOpen);

  // Hide app tab bar on screens that own dedicated bottom sticky CTAs or overlays
  const isHiddenRoute =
    pathname.startsWith('/product/') ||
    pathname.startsWith('/checkout') ||
    pathname.startsWith('/admin') ||
    /^\/auction\/.+/.test(pathname) ||
    (pathname === '/cart' && cart.items.length > 0);

  if (isHiddenRoute || isCartDrawerOpen) {
    return null;
  }

  const category = searchParams.get('category');

  const tabs = [
    {
      label: 'Home',
      href: '/',
      icon: Home,
      active: pathname === '/',
    },
    {
      label: 'Shop',
      href: '/shop',
      icon: LayoutGrid,
      active: (pathname === '/shop' && category !== 'roller-blinds') || pathname.startsWith('/collections'),
    },
    {
      label: 'Blinds',
      href: '/shop?category=roller-blinds',
      icon: Layers,
      active: pathname === '/shop' && category === 'roller-blinds',
    },
    {
      label: 'Auction',
      href: '/auction',
      icon: Gavel,
      active: pathname.startsWith('/auction'),
    },
    {
      label: user ? 'Account' : 'Sign In',
      href: user ? '/account/profile' : '/login',
      icon: UserIcon,
      active: pathname.startsWith('/account') || pathname.startsWith('/login'),
    },
  ];

  return (
    <nav
      aria-label="Mobile app navigation"
      className="safe-pb fixed inset-x-0 bottom-0 z-40 border-t border-border bg-white/95 backdrop-blur-md shadow-[0_-4px_20px_rgba(24,61,52,0.06)] lg:hidden print:hidden"
    >
      <div className="grid grid-cols-5">
        {tabs.map((tab) => {
          const Icon = tab.icon;
          return (
            <Link
              key={tab.label}
              href={tab.href}
              prefetch={user || tab.href === '/' || tab.href === '/login' ? undefined : false}
              className={cn(
                'relative flex min-h-[54px] flex-col items-center justify-center gap-0.5 px-1 py-1.5 text-[10px] transition-transform active:scale-95',
                tab.active ? 'font-semibold text-brown' : 'font-medium text-brown-muted hover:text-brown'
              )}
            >
              {tab.active && (
                <span
                  aria-hidden="true"
                  className="absolute top-0 h-[2.5px] w-7 rounded-b-full bg-brown"
                />
              )}
              <Icon
                className={cn(
                  'h-[18px] w-[18px] transition-colors',
                  tab.active ? 'text-terracotta' : 'text-brown-muted'
                )}
              />
              <span className="truncate leading-tight">{tab.label}</span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}

export function MobileBottomNav() {
  return (
    <Suspense fallback={null}>
      <MobileBottomNavInner />
    </Suspense>
  );
}
