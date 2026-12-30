'use client';

import React from 'react';
import dynamic from 'next/dynamic';
import { useStoryArtStore } from '@/store/useStore';

const CartDrawer = dynamic(
  () => import('@/components/shop/CartDrawer').then((mod) => mod.CartDrawer),
  { ssr: false }
);

const QuickViewModal = dynamic(
  () => import('@/components/shop/QuickViewModal').then((mod) => mod.QuickViewModal),
  { ssr: false }
);

export function GlobalOverlays() {
  const isCartDrawerOpen = useStoryArtStore((s) => s.isCartDrawerOpen);
  const hasQuickView = useStoryArtStore((s) => Boolean(s.quickViewProduct));

  return (
    <>
      {isCartDrawerOpen ? <CartDrawer /> : null}
      {hasQuickView ? <QuickViewModal /> : null}
    </>
  );
}
