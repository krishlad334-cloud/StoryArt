'use client';

import React from 'react';
import { MessageCircle } from 'lucide-react';

const whatsappUrl =
  'https://wa.me/919924440196?text=Hello%20STORY%20ART%2C%20I%20would%20like%20some%20help.';

export function WhatsAppContactButton() {
  return (
    <a
      href={whatsappUrl}
      target="_blank"
      rel="noopener noreferrer"
      aria-label="Contact the STORY ART owner on WhatsApp"
      title="Chat with us on WhatsApp"
      className="fixed bottom-[calc(5rem+env(safe-area-inset-bottom))] right-4 z-50 inline-flex h-12 w-12 items-center justify-center rounded-full bg-[#1F8F53] text-white shadow-lg transition-colors hover:bg-[#187744] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1F8F53] focus-visible:ring-offset-2 lg:bottom-6"
    >
      <MessageCircle aria-hidden="true" className="h-5 w-5" />
    </a>
  );
}
