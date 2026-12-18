import React from 'react';
import { MobileBottomNav } from '@/components/layout/MobileBottomNav';
import { StoreFooter } from '@/components/layout/StoreFooter';
import { StoreHeader } from '@/components/layout/StoreHeader';

export default function StoreLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col pb-24 lg:pb-0">
      <StoreHeader />
      <main id="main-content" className="flex-1">{children}</main>
      <StoreFooter />
      <MobileBottomNav />
    </div>
  );
}
