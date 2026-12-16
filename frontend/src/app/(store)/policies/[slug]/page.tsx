import React from 'react';
import Link from 'next/link';
import { notFound } from 'next/navigation';

const POLICIES: Record<string, { title: string; updated: string; sections: Array<{ heading: string; body: string }> }> = {
  shipping: {
    title: 'Shipping & Art Delivery Policy',
    updated: 'December 2026',
    sections: [
      {
        heading: 'Pan-India Insured Dispatch',
        body: 'All physical frames, canvas paintings, and auction lots are inspected in our Mumbai atelier and dispatched via insured courier partners integrated with Shiprocket. Orders above ₹2,999 qualify for complimentary standard delivery across India.',
      },
      {
        heading: 'Transit Timelines',
        body: 'Ready-made artworks dispatch within 2 business days and arrive in 4–7 business days. Bespoke custom frames crafted to your uploaded image take 5–8 business days including curing and crating.',
      },
    ],
  },
  returns: {
    title: 'Return & Refund Policy',
    updated: 'December 2026',
    sections: [
      {
        heading: 'Damaged in Transit Guarantee',
        body: 'If an artwork or frame arrives damaged, submit a return request within 48 hours of delivery from your Account Orders page with photographs. We arrange complimentary pickup and a full replacement or verified refund.',
      },
      {
        heading: 'Non-Returnable Categories',
        body: 'Instant digital download licenses (once accessed or unlocked), bespoke personalized custom frames without transit defect, and settled Seven Days Live Auction works are final sale.',
      },
    ],
  },
  privacy: {
    title: 'Privacy Policy',
    updated: 'December 2026',
    sections: [
      {
        heading: 'Data Protection & Security',
        body: 'STORY ART stores collector profiles, delivery addresses, and order history securely with encrypted password hashing, HTTP-only authentication cookies, and strict access controls. Payment credentials are handled exclusively by Razorpay and never stored on STORY ART servers.',
      },
      {
        heading: 'Uploaded Personal Photographs',
        body: 'Photographs uploaded to the Custom Frame Builder are used solely to render your preview and fulfill your custom framing order.',
      },
    ],
  },
  terms: {
    title: 'Terms & Conditions',
    updated: 'December 2026',
    sections: [
      {
        heading: 'Marketplace & Pricing',
        body: 'All product prices are displayed in Indian Rupees (INR). Taxes, shipping fees, and coupon discounts are calculated authoritatively on our backend servers prior to payment confirmation.',
      },
    ],
  },
  'auction-terms': {
    title: 'Seven Days Live Auction Terms & Conditions',
    updated: 'December 2026',
    sections: [
      {
        heading: 'Binding Bids & Anti-Sniping',
        body: 'Only registered active collectors may participate in Seven Days Live Auctions. Every bid submitted is binding and recorded with an immutable server timestamp. Where enabled, bids received in the final two minutes extend the closing clock by two minutes.',
      },
      {
        heading: 'Winner Settlement Deadline',
        body: 'Winning bidders receive an official notification upon closure and must settle payment within the configured deadline (default 24 hours). Failure to pay within the window allows Gallery Administration to forfeit the lot or relist it.',
      },
    ],
  },
  'digital-license': {
    title: 'Digital Product License Policy',
    updated: 'December 2026',
    sections: [
      {
        heading: 'Personal & Extended Licenses',
        body: 'Personal Print Licenses authorize unlimited residential prints for your personal home or office. Extended Studio Licenses permit boutique commercial interior installations. Reselling, redistributing raw files, or uploading to stock/NFT platforms is strictly prohibited.',
      },
      {
        heading: 'Secure Download Access',
        body: 'Files are protected behind verified payment checks and cryptographically signed download grants with configurable download counts and expiration windows.',
      },
    ],
  },
};

export default async function PolicyPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const policy = POLICIES[slug];
  if (!policy) notFound();

  return (
    <div className="gallery-container py-12 sm:py-16">
      <div className="mx-auto max-w-3xl rounded-[4px] border border-border bg-white p-8 shadow-card sm:p-12">
        <p className="text-xs font-semibold uppercase tracking-[0.22em] text-terracotta">
          STORY ART Policy · Updated {policy.updated}
        </p>
        <h1 className="mt-2 font-serif text-4xl font-medium text-brown">{policy.title}</h1>

        <div className="mt-8 space-y-6 border-t border-border pt-6">
          {policy.sections.map((sec) => (
            <section key={sec.heading}>
              <h2 className="font-serif text-2xl font-medium text-brown">{sec.heading}</h2>
              <p className="mt-2 text-sm leading-relaxed text-brown-muted">{sec.body}</p>
            </section>
          ))}
        </div>

        <div className="mt-10 border-t border-border pt-6 text-xs text-brown-muted">
          Questions? Reach our concierge at{' '}
          <Link href="/contact" className="font-semibold text-brown underline">
            Contact Us
          </Link>
          .
        </div>
      </div>
    </div>
  );
}
