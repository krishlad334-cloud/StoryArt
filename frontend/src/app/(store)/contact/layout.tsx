import type { Metadata } from 'next';
import React from 'react';
import { BRAND_INFO } from '@/lib/siteConfig';

export const metadata: Metadata = {
  title: 'Contact Concierge',
  description:
    'Reach Story Art Studio in Surat, Gujarat for canvas sizing guidance, custom printed roller blinds, auction inquiries, and order support.',
  alternates: {
    canonical: '/contact',
  },
  openGraph: {
    title: `Contact Concierge | ${BRAND_INFO.studioName}`,
    description:
      'Get in touch with Story Art Studio curators for canvas guidance and order assistance.',
    url: '/contact',
  },
};

export default function ContactLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
