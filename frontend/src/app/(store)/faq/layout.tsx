import type { Metadata } from 'next';
import React from 'react';
import { BRAND_INFO } from '@/lib/siteConfig';

export const metadata: Metadata = {
  title: 'Collector FAQ',
  description:
    'Answers on gallery-wrapped unframed canvas artworks, sizing, fabric roller blinds, care instructions, and delivery from Story Art Studio.',
  alternates: {
    canonical: '/faq',
  },
  openGraph: {
    title: `Collector FAQ | ${BRAND_INFO.studioName}`,
    description:
      'Frequently asked questions about Story Art Studio canvas artworks and roller blinds.',
    url: '/faq',
  },
};

export default function FaqLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
