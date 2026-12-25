import React from 'react';
import { StoreAuthGuard } from '@/components/auth/StoreAuthGuard';
import { MobileBottomNav } from '@/components/layout/MobileBottomNav';
import { StoreFooter } from '@/components/layout/StoreFooter';
import { StoreHeader } from '@/components/layout/StoreHeader';
import { WhatsAppContactButton } from '@/components/layout/WhatsAppContactButton';

export default function StoreLayout({ children }: { children: React.ReactNode }) {
  return (
    <StoreAuthGuard>
      <div className="flex min-h-screen flex-col pb-24 lg:pb-0 print:pb-0">
        <StoreHeader />
        <main id="main-content" className="flex-1">{children}</main>
        <StoreFooter />
        <MobileBottomNav />
        <WhatsAppContactButton />
      </div>
    </StoreAuthGuard>
  );
}
