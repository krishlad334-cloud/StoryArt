import type { Metadata, Viewport } from 'next';
import { Cormorant_Garamond, Manrope } from 'next/font/google';
import './globals.css';
import { AppProviders } from '@/components/providers/AppProviders';
import { CartDrawer } from '@/components/shop/CartDrawer';
import { QuickViewModal } from '@/components/shop/QuickViewModal';

const cormorantGaramond = Cormorant_Garamond({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
  style: ['normal', 'italic'],
  variable: '--font-serif',
  display: 'swap',
});

const manrope = Manrope({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-sans',
  display: 'swap',
});

const siteUrl =
  process.env.NEXT_PUBLIC_SITE_URL ||
  (process.env.NODE_ENV === 'production'
    ? 'https://storyart-beta.vercel.app'
    : 'http://localhost:3000');

const apiOrigin = (() => {
  try {
    return process.env.NEXT_PUBLIC_API_URL
      ? new URL(process.env.NEXT_PUBLIC_API_URL).origin
      : null;
  } catch {
    return null;
  }
})();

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
        url: '/images/hero-gallery.jpg',
        width: 1440,
        height: 880,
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
    <html
      lang="en"
      data-scroll-behavior="smooth"
      className={`${cormorantGaramond.variable} ${manrope.variable}`}
    >
      <head>
        {apiOrigin && apiOrigin.startsWith('https://') && (
          <link rel="preconnect" href={apiOrigin} crossOrigin="anonymous" />
        )}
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
