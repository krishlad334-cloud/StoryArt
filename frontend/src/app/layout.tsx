import type { Metadata, Viewport } from 'next';
import './globals.css';
import { AppProviders } from '@/components/providers/AppProviders';
import { CartDrawer } from '@/components/shop/CartDrawer';
import { QuickViewModal } from '@/components/shop/QuickViewModal';

const siteUrl =
  process.env.NEXT_PUBLIC_SITE_URL ||
  (process.env.NODE_ENV === 'production'
    ? 'https://storyart-beta.vercel.app'
    : 'http://localhost:3000');

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: 'STORY ART — Canvas Art for Your Home',
    template: '%s | STORY ART',
  },
  description:
    'Discover unframed, gallery-wrapped canvas artwork in expressive styles and thoughtful sizes, curated for the spaces you call home.',
  openGraph: {
    type: 'website',
    siteName: 'STORY ART',
    title: 'STORY ART — Canvas Art for Your Home',
    description: 'Unframed, gallery-wrapped canvas artwork for the spaces you call home.',
    images: [
      {
        url: '/images/canvas-art/hero-room.svg',
        width: 1800,
        height: 1100,
        alt: 'Unframed canvas artwork in a bright living room',
      },
    ],
  },
  alternates: {
    canonical: '/',
  },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
  themeColor: '#F7F2E7',
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" data-scroll-behavior="smooth">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=Cormorant+Garamond:ital,wght@0,400;0,500;0,600;0,700;1,400;1,500&family=Manrope:wght@400;500;600;700&display=swap"
          rel="stylesheet"
        />
      </head>
      <body className="min-h-screen bg-ivory text-brown antialiased">
        <AppProviders>
          {children}
          <CartDrawer />
          <QuickViewModal />
        </AppProviders>
      </body>
    </html>
  );
}
