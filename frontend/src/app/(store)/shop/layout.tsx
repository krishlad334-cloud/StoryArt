import type { Metadata } from 'next';
import React from 'react';
import { BRAND_INFO } from '@/lib/siteConfig';

export const metadata: Metadata = {
  title: 'Shop Canvas Art & Roller Blinds',
  description:
    'Browse Story Art Studio unframed gallery-wrapped canvas prints and designer printed window roller blinds. Filter by collection, size, orientation, and price in INR.',
  alternates: {
    canonical: '/shop',
  },
  openGraph: {
    title: `Shop Canvas Art & Roller Blinds | ${BRAND_INFO.studioName}`,
    description:
      'Explore unframed gallery-wrapped canvas wall art and printed roller blinds in INR.',
    url: '/shop',
  },
};

export default function ShopLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
