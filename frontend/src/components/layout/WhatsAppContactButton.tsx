'use client';

import React, { useEffect, useState } from 'react';
import { usePathname } from 'next/navigation';

import { PRODUCTION_SITE_URL } from '@/lib/siteConfig';
import { usePublicStoreSettings } from '@/lib/storeSettingsClient';

export const WHATSAPP_NUMBER = (process.env.NEXT_PUBLIC_WHATSAPP_NUMBER || '919924440196').replace(/[^0-9]/g, '');

export const DEFAULT_WHATSAPP_SITE_URL = (
  process.env.NEXT_PUBLIC_SITE_URL && !/storyart-beta\.vercel\.app/i.test(process.env.NEXT_PUBLIC_SITE_URL)
    ? process.env.NEXT_PUBLIC_SITE_URL
    : PRODUCTION_SITE_URL
).replace(/\/+$/, '');

export const WHATSAPP_GALLERY_MESSAGE =
  'Hello StoryArt, Art Made To Live With. I saw your collection on the website and want guidance on selecting a canvas artwork and wall blinders for my wall.';

/** Build the luxury gallery WhatsApp inquiry URL tailored with the current website URL. */
export function buildWhatsAppInquiryUrl(
  pathname: string,
  pageUrl?: string,
  phoneNumber = WHATSAPP_NUMBER
): string {
  const normalizedPath = pathname.startsWith('/') ? pathname : `/${pathname}`;
  const targetUrl =
    (pageUrl || '').trim() ||
    `${DEFAULT_WHATSAPP_SITE_URL}${normalizedPath === '/' ? '/' : normalizedPath}`;

  const cleanNumber = (phoneNumber || WHATSAPP_NUMBER).replace(/[^0-9]/g, '') || WHATSAPP_NUMBER;
  const message = `${WHATSAPP_GALLERY_MESSAGE}\n\nWebsite: ${targetUrl}`;
  return `https://wa.me/${cleanNumber}?text=${encodeURIComponent(message)}`;
}

export function WhatsAppContactButton() {
  const pathname = usePathname() || '/';
  const studioSettings = usePublicStoreSettings();
  const [liveUrl, setLiveUrl] = useState('');

  useEffect(() => {
    setLiveUrl(window.location.href);
  }, [pathname]);

  const syncLiveUrl = () => {
    if (typeof window !== 'undefined') {
      setLiveUrl(window.location.href);
    }
  };

  const resolvedNumber = studioSettings.whatsappNumber || WHATSAPP_NUMBER;
  const whatsappUrl = buildWhatsAppInquiryUrl(pathname, liveUrl, resolvedNumber);
  const isHomeRoute = pathname === '/' || pathname === '/landing';

  return (
    <a
      href={whatsappUrl}
      target="_blank"
      rel="noopener noreferrer"
      onMouseEnter={syncLiveUrl}
      onFocus={syncLiveUrl}
      onTouchStart={syncLiveUrl}
      onClick={(e) => {
        if (typeof window !== 'undefined') {
          const currentUrl = window.location.href;
          setLiveUrl(currentUrl);
          e.currentTarget.href = buildWhatsAppInquiryUrl(pathname, currentUrl, resolvedNumber);
        }
      }}
      aria-label="Message STORY ART Curator on WhatsApp"
      title="Chat with STORY ART Curator on WhatsApp"
      className={`whatsapp-contact-button fixed right-3 z-50 inline-flex items-center justify-center rounded-full border-2 border-[#168F49] bg-[radial-gradient(circle_at_32%_24%,#51D477_0%,#25BC5D_52%,#079447_100%)] text-white transition-transform hover:scale-105 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1F8F53] focus-visible:ring-offset-2 sm:right-4 sm:border-[3px] md:h-16 md:w-16 lg:bottom-6 print:hidden ${
        isHomeRoute
          ? 'bottom-[calc(13.25rem+env(safe-area-inset-bottom))] h-11 w-11 md:bottom-[calc(5rem+env(safe-area-inset-bottom))]'
          : 'bottom-[calc(5.25rem+env(safe-area-inset-bottom))] h-12 w-12 md:bottom-[calc(5rem+env(safe-area-inset-bottom))]'
      }`}
    >
      <svg aria-hidden="true" viewBox="0 0 448 512" className="h-[56%] w-[56%] fill-current">
        <path d="M380.9 97.1C339 55.1 283.2 32 223.9 32 101.5 32 1.9 131.5 1.8 254c0 39.1 10.2 77.3 29.6 111L0 480l117.7-30.9c32.4 17.7 68.9 27 106.1 27h.1c122.3 0 222-99.6 222-222 0-59.3-23.1-115-65-157zm-157 341.6c-33.2 0-65.7-8.9-94-25.7l-6.7-4-69.8 18.3 18.6-68.1-4.4-7C49.6 322.1 39 288.3 39 254.2 39 152.5 121.8 69.7 223.9 69.7c49.4 0 95.8 19.3 130.7 54.2 34.9 34.9 54.2 81.4 54.1 130.7 0 101.8-82.8 184.1-184.8 184.1zm101.2-138.2c-5.5-2.8-32.8-16.2-37.9-18-5.1-1.9-8.8-2.8-12.5 2.8-3.7 5.6-14.3 18-17.5 21.8-3.2 3.7-6.5 4.2-12 1.4-32.6-16.3-54-29.1-75.5-66-5.7-9.8 5.7-9.1 16.3-30.3 1.8-3.7.9-6.9-.5-9.7-1.4-2.8-12.5-30.1-17.1-41.2-4.5-10.8-9.1-9.3-12.5-9.5-3.2-.2-6.9-.2-10.6-.2s-9.7 1.4-14.8 6.9c-5.1 5.6-19.4 19-19.4 46.3 0 27.3 19.9 53.7 22.6 57.4 2.8 3.7 39.1 59.7 94.8 83.8 35.2 15.2 49 16.5 66.6 13.9 10.7-1.6 32.8-13.4 37.4-26.4 4.6-13 4.6-24.1 3.2-26.4-1.3-2.5-5.1-3.9-10.6-6.6z" />
      </svg>
    </a>
  );
}
