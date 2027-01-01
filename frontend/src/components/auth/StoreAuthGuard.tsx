'use client';

import React, { useEffect } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { StoryArtLoader } from '@/components/ui/StoryArtLoader';
import { hasUsableSession } from '@/lib/api';
import { useStoryArtStore } from '@/store/useStore';

const PUBLIC_STORE_EXACT = new Set([
  '/',
  '/landing',
  '/about',
  '/faq',
  '/shop',
  '/collections',
  '/auction',
  '/contact',
  '/customize',
  '/track-order',
]);
const PUBLIC_STORE_PREFIXES = ['/policies', '/product', '/auction'];

function isPublicStorefrontPath(pathname: string): boolean {
  if (PUBLIC_STORE_EXACT.has(pathname)) return true;
  return PUBLIC_STORE_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`)
  );
}

export function StoreAuthGuard({ children }: { children: React.ReactNode }) {
  const pathname = usePathname() || '/';
  const router = useRouter();
  const user = useStoryArtStore((s) => s.user);
  const authLoaded = useStoryArtStore((s) => s.authLoaded);

  const isPublicStorefront = isPublicStorefrontPath(pathname);

  useEffect(() => {
    if (!isPublicStorefront) {
      router.prefetch('/login');
    }
  }, [isPublicStorefront, router]);

  useEffect(() => {
    if (isPublicStorefront || !authLoaded || (user && hasUsableSession())) return;
    const search = typeof window !== 'undefined' ? window.location.search || '' : '';
    const target = `${pathname}${search}`;
    router.replace(`/login?redirect=${encodeURIComponent(target)}`);
  }, [isPublicStorefront, authLoaded, user, pathname, router]);

  if (!isPublicStorefront && (!authLoaded || !user || !hasUsableSession())) {
    return <StoryArtLoader fullScreen />;
  }

  return <>{children}</>;
}
