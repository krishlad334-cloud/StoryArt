import type { Metadata } from 'next';
import React from 'react';
import { BRAND_INFO } from '@/lib/siteConfig';

export const metadata: Metadata = {
  title: 'Canvas Live Auctions',
  description:
    'Bid in live 7-day curated Story Art Studio canvas artwork auctions with transparent increments and anti-sniping time extensions.',
  alternates: {
    canonical: '/auction',
  },
  openGraph: {
    title: `Canvas Live Auctions | ${BRAND_INFO.studioName}`,
    description: 'Live 7-day collector auctions for exclusive Story Art Studio canvas works.',
    url: '/auction',
  },
};

export default function AuctionLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
