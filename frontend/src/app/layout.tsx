import type { Metadata, Viewport } from 'next';
import { Cormorant_Garamond, Manrope } from 'next/font/google';
import Script from 'next/script';
import './globals.css';
import { AppProviders } from '@/components/providers/AppProviders';
import { GlobalOverlays } from '@/components/providers/GlobalOverlays';
import { GA_MEASUREMENT_ID } from '@/lib/analytics';
import { BRAND_INFO, getSiteUrl } from '@/lib/siteConfig';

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

const siteUrl = getSiteUrl();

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
    default: 'Story Art Studio (STORY ART) — Canvas Art & Designer Roller Blinds',
    template: '%s | Story Art Studio',
  },
  description: BRAND_INFO.description,
  keywords: [...BRAND_INFO.keywords],
  applicationName: BRAND_INFO.studioName,
  authors: [{ name: BRAND_INFO.studioName, url: siteUrl }],
  creator: BRAND_INFO.studioName,
  publisher: BRAND_INFO.studioName,
  category: 'Art & Home Decor',
  manifest: '/manifest.webmanifest',
  icons: {
    icon: [
      { url: '/favicon.ico', sizes: '48x48' },
      { url: '/favicon-48.png', type: 'image/png', sizes: '48x48' },
      { url: '/favicon-96.png', type: 'image/png', sizes: '96x96' },
      { url: '/favicon-192.png', type: 'image/png', sizes: '192x192' },
    ],
    shortcut: [{ url: '/favicon.ico' }],
    apple: [{ url: '/apple-touch-icon.png', sizes: '180x180', type: 'image/png' }],
  },
  openGraph: {
    type: 'website',
    locale: 'en_IN',
    url: siteUrl,
    siteName: BRAND_INFO.studioName,
    title: 'Story Art Studio (STORY ART) — Canvas Art & Designer Roller Blinds',
    description: BRAND_INFO.description,
    images: [
      {
        url: '/images/hero-gallery.jpg',
        width: 1440,
        height: 880,
        alt: 'Story Art Studio unframed gallery-wrapped canvas artwork in a sunlit living room',
      },
    ],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Story Art Studio (STORY ART) — Canvas Art & Designer Roller Blinds',
    description: BRAND_INFO.description,
    images: ['/images/hero-gallery.jpg'],
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      'max-image-preview': 'large',
      'max-snippet': -1,
      'max-video-preview': -1,
    },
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
        <link rel="shortcut icon" href="/favicon.ico" />
        <link rel="icon" href="/favicon.ico" sizes="48x48" />
        <link rel="icon" href="/favicon-48.png" type="image/png" sizes="48x48" />
        <link rel="icon" href="/favicon-96.png" type="image/png" sizes="96x96" />
        <link rel="icon" href="/favicon-192.png" type="image/png" sizes="192x192" />
        <link rel="apple-touch-icon" href="/apple-touch-icon.png" sizes="180x180" type="image/png" />
        <link rel="manifest" href="/manifest.webmanifest" />
        {apiOrigin && apiOrigin.startsWith('https://') && (
          <link rel="preconnect" href={apiOrigin} crossOrigin="anonymous" />
        )}
      </head>
      <body className="min-h-screen bg-ivory text-brown antialiased">
        {GA_MEASUREMENT_ID && (
          <>
            <Script
              src={`https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(GA_MEASUREMENT_ID)}`}
              strategy="afterInteractive"
            />
            <Script id="storyart-ga4" strategy="afterInteractive">
              {`window.dataLayer = window.dataLayer || []; function gtag(){dataLayer.push(arguments);} gtag('js', new Date()); gtag('config', '${GA_MEASUREMENT_ID}', { anonymize_ip: true });`}
            </Script>
          </>
        )}
        <AppProviders>
          {children}
          <GlobalOverlays />
        </AppProviders>
      </body>
    </html>
  );
}
