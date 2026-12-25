'use client';

import React, { useEffect } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { StoryArtLoader } from '@/components/ui/StoryArtLoader';
import { useStoryArtStore } from '@/store/useStore';

export function StoreAuthGuard({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const user = useStoryArtStore((s) => s.user);
  const authLoaded = useStoryArtStore((s) => s.authLoaded);

  useEffect(() => {
    router.prefetch('/login');
  }, [router]);

  useEffect(() => {
    if (!authLoaded || user) return;
    const search = typeof window !== 'undefined' ? window.location.search || '' : '';
    const target = `${pathname || '/'}${search}`;
    router.replace(`/login?redirect=${encodeURIComponent(target)}`);
  }, [authLoaded, user, pathname, router]);

  if (!authLoaded || !user) {
    return <StoryArtLoader fullScreen />;
  }

  return <>{children}</>;
}
