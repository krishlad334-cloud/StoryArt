'use client';

import React, { useState } from 'react';
import { ChevronDown } from 'lucide-react';

const FAQS = [
  {
    q: 'Are the artworks sold with an outer picture frame?',
    a: 'No. Story Art focuses on unframed, gallery-wrapped canvas artwork. Product pages show the canvas finish and available sizes.',
  },
  {
    q: 'Which sizes are available?',
    a: 'Sizes vary by artwork. Open a product page to see the available canvas dimensions, price, and current stock.',
  },
  {
    q: 'What is a gallery-wrapped canvas?',
    a: 'The canvas is stretched over a supporting frame so the artwork continues around the edges. It is supplied without an additional decorative picture frame.',
  },
  {
    q: 'What materials are used?',
    a: 'Canvas and print details are listed on each product page, since materials may vary between artworks.',
  },
  {
    q: 'How do I care for my canvas?',
    a: 'Keep canvas artwork out of prolonged direct sunlight and away from moisture. Dust gently with a soft, dry cloth.',
  },
  {
    q: 'When will my order arrive?',
    a: 'The estimated delivery window is shown on each product page and again during checkout.',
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
