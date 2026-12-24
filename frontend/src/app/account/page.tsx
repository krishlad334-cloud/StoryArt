'use client';

import React, { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { StoryArtLoader } from '@/components/ui/StoryArtLoader';
import { useStoryArtStore } from '@/store/useStore';

export default function AccountIndexPage() {
  const router = useRouter();
  const user = useStoryArtStore((s) => s.user);
  const authLoaded = useStoryArtStore((s) => s.authLoaded);

  useEffect(() => {
    router.prefetch('/account/profile');
    router.prefetch('/login');
  }, [router]);

  useEffect(() => {
    if (!authLoaded) return;
    if (user) {
      router.replace('/account/profile');
    } else {
      router.replace('/login');
    }
  }, [authLoaded, user, router]);

  return (
    <StoryArtLoader
      fullScreen
      label="Opening Collector Account..."
      sublabel="Preparing your profile, orders, and auction activity"
    />
  );
}
