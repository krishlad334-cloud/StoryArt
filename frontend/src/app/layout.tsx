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
    default: 'STORY ART — Every Frame Tells a Story | Curated Art & Live Auctions',
    template: '%s | STORY ART',
  },
  description:
    'Online art gallery and custom framing atelier offering original canvas paintings, wooden & brass picture frames, bespoke custom framing, digital print masters, and Seven Days Live Auctions.',
  openGraph: {
    type: 'website',
    siteName: 'STORY ART',
    title: 'STORY ART — Every Frame Tells a Story',
    description:
      'Discover museum-grade framed artworks, bespoke custom framing, instant digital templates, and Seven Days Live Collector Auctions.',
    images: [{ url: '/images/hero-gallery.jpg', width: 1200, height: 675, alt: 'STORY ART Gallery' }],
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
    <html lang="en">
      <head>
        <link rel="icon" href="/icon.svg" type="image/svg+xml" />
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
