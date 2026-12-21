'use client';

import React from 'react';
import { usePathname } from 'next/navigation';

const WHATSAPP_NUMBER = '919924440196';

/** Build a polite, context-aware WhatsApp inquiry URL tailored to the current gallery page. */
function buildWhatsAppInquiryUrl(pathname: string): string {
  let message =
    "Hello STORY ART Team, I'm exploring your gallery collection and would love help choosing a canvas artwork or roller blind for my space.";

  if (pathname.startsWith('/product/')) {
    const slug = pathname.replace('/product/', '').split('/')[0] || '';
    const title = slug
      .split('-')
      .filter(Boolean)
      .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
      .join(' ');
    if (title) {
      message = `Hello STORY ART Team, I'm interested in "${title}" and would like details on available sizes, finish, and delivery.`;
    }
  } else if (pathname.startsWith('/auction')) {
    message =
      "Hello STORY ART Team, I'd like curator assistance regarding an artwork in your Seven Days Live Auction.";
  } else if (
    pathname.startsWith('/cart') ||
    pathname.startsWith('/checkout') ||
    pathname.startsWith('/track-order') ||
    pathname.startsWith('/orders') ||
    pathname.startsWith('/account/orders')
  ) {
    message =
      'Hello STORY ART Team, I need assistance with my order or delivery status. Could you please help?';
  }

  return `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(message)}`;
}

export function WhatsAppContactButton() {
  const pathname = usePathname() || '/';
  const whatsappUrl = buildWhatsAppInquiryUrl(pathname);

  return (
    <a
      href={whatsappUrl}
      target="_blank"
      rel="noopener noreferrer"
      aria-label="Message STORY ART Curator on WhatsApp"
      title="Chat with STORY ART Curator on WhatsApp"
      className="whatsapp-contact-button fixed bottom-[calc(5rem+env(safe-area-inset-bottom))] right-4 z-50 inline-flex h-16 w-16 items-center justify-center rounded-full border-[3px] border-[#168F49] bg-[radial-gradient(circle_at_32%_24%,#51D477_0%,#25BC5D_52%,#079447_100%)] text-white transition-transform hover:scale-105 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1F8F53] focus-visible:ring-offset-2 lg:bottom-6 print:hidden"
    >
      <svg aria-hidden="true" viewBox="0 0 448 512" className="h-9 w-9 fill-current">
        <path d="M380.9 97.1C339 55.1 283.2 32 223.9 32 101.5 32 1.9 131.5 1.8 254c0 39.1 10.2 77.3 29.6 111L0 480l117.7-30.9c32.4 17.7 68.9 27 106.1 27h.1c122.3 0 222-99.6 222-222 0-59.3-23.1-115-65-157zm-157 341.6c-33.2 0-65.7-8.9-94-25.7l-6.7-4-69.8 18.3 18.6-68.1-4.4-7C49.6 322.1 39 288.3 39 254.2 39 152.5 121.8 69.7 223.9 69.7c49.4 0 95.8 19.3 130.7 54.2 34.9 34.9 54.2 81.4 54.1 130.7 0 101.8-82.8 184.1-184.8 184.1zm101.2-138.2c-5.5-2.8-32.8-16.2-37.9-18-5.1-1.9-8.8-2.8-12.5 2.8-3.7 5.6-14.3 18-17.5 21.8-3.2 3.7-6.5 4.2-12 1.4-32.6-16.3-54-29.1-75.5-66-5.7-9.8 5.7-9.1 16.3-30.3 1.8-3.7.9-6.9-.5-9.7-1.4-2.8-12.5-30.1-17.1-41.2-4.5-10.8-9.1-9.3-12.5-9.5-3.2-.2-6.9-.2-10.6-.2s-9.7 1.4-14.8 6.9c-5.1 5.6-19.4 19-19.4 46.3 0 27.3 19.9 53.7 22.6 57.4 2.8 3.7 39.1 59.7 94.8 83.8 35.2 15.2 49 16.5 66.6 13.9 10.7-1.6 32.8-13.4 37.4-26.4 4.6-13 4.6-24.1 3.2-26.4-1.3-2.5-5.1-3.9-10.6-6.6z" />
      </svg>
    </a>
  );
}
