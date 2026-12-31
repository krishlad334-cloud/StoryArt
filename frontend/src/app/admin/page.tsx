'use client';

import React, { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { StoryArtLoader } from '@/components/ui/StoryArtLoader';
import { hasUsableSession } from '@/lib/api';
import { useStoryArtStore } from '@/store/useStore';

export default function AdminIndexPage() {
  const router = useRouter();
  const user = useStoryArtStore((s) => s.user);
  const authLoaded = useStoryArtStore((s) => s.authLoaded);

  useEffect(() => {
    router.prefetch('/admin/login');
    router.prefetch('/admin/dashboard');
  }, [router]);

  useEffect(() => {
    if (!authLoaded) return;
    if (user && user.role !== 'customer' && hasUsableSession()) {
      router.replace('/admin/dashboard');
    } else {
      router.replace('/admin/login');
    }
  }, [authLoaded, user, router]);

  return (
    <StoryArtLoader
      fullScreen
      label="Entering Story Art Studio..."
      sublabel="Routing to your administrator workspace"
    />
  );
}
