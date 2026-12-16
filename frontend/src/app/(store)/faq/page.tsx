'use client';

import React, { useState } from 'react';
import { ChevronDown } from 'lucide-react';

const FAQS = [
  {
    q: 'How are framed artworks packaged for safe delivery across India?',
    a: 'Every framed artwork is wrapped in acid-free glassine tissue, reinforced with high-density corner protectors, and enclosed in custom corrugated art crates shipped via insured Shiprocket courier partners.',
  },
  {
    q: 'How does the Seven Days Live Auction work?',
    a: 'Our curators publish select original artworks for a seven-day bidding window. Registered collectors place real-time bids verified by the server. If a bid arrives in the final two minutes, anti-sniping protection automatically extends the auction by two minutes. Winners have 24 hours to complete payment.',
  },
  {
    q: 'When do I receive my Digital Art Templates after purchase?',
    a: 'Digital download grants are unlocked strictly upon verified online payment confirmation. Once paid, visit Account → Digital Downloads to download your high-resolution files securely.',
  },
  {
    q: 'Can I use Cash on Delivery (COD) for customized or digital orders?',
    a: 'COD is available for eligible ready-made physical frames and wall art. Orders containing digital downloads, mixed digital+physical carts, or auction wins require online payment via Razorpay.',
  },
  {
    q: 'What file formats are supported in the Custom Frame Builder?',
    a: 'You may upload JPG, PNG, or WEBP files up to 10 MB directly in our Custom Frame Builder and preview frame profiles, hardwood/metal finishes, and archival mats in real time.',
  },
];

export default function FaqPage() {
  const [openIdx, setOpenIdx] = useState<number | null>(0);

  return (
    <div className="gallery-container py-12 sm:py-16">
      <div className="mx-auto max-w-3xl">
        <p className="text-xs font-semibold uppercase tracking-[0.25em] text-terracotta">
          Collector Guidance
        </p>
        <h1 className="mt-2 font-serif text-4xl font-medium text-brown sm:text-5xl">
          Frequently Asked Questions
        </h1>

        <div className="mt-10 space-y-3">
          {FAQS.map((item, idx) => {
            const isOpen = openIdx === idx;
            return (
              <div
                key={idx}
                className="overflow-hidden rounded-[4px] border border-border bg-white shadow-card"
              >
                <button
                  type="button"
                  onClick={() => setOpenIdx(isOpen ? null : idx)}
                  className="flex w-full items-center justify-between gap-4 px-6 py-5 text-left"
                >
                  <span className="font-serif text-xl font-medium text-brown">{item.q}</span>
                  <ChevronDown
                    className={`h-5 w-5 shrink-0 text-brown-muted transition-transform ${
                      isOpen ? 'rotate-180' : ''
                    }`}
                  />
                </button>
                {isOpen && (
                  <div className="border-t border-border/60 px-6 py-4 text-sm leading-relaxed text-brown-muted">
                    {item.a}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
