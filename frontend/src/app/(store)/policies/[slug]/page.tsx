import type { Metadata } from 'next';
import React from 'react';
import Link from 'next/link';
import { notFound } from 'next/navigation';

const POLICIES: Record<string, { title: string; updated: string; sections: Array<{ heading: string; body: string }> }> = {
  shipping: {
    title: 'Shipping & Art Delivery Policy',
    updated: 'December 2026',
    sections: [
      {
        heading: 'Canvas Artwork Delivery',
        body: 'Story Art products are unframed canvas artworks. The delivery estimate for each canvas is shown on its product page and confirmed again during checkout.',
      },
      {
        heading: 'Transit Timelines',
        body: 'Delivery times can vary by artwork and destination. Please use the estimate displayed with your selected canvas when planning your order.',
      },
    ],
  },
  returns: {
    title: 'Return & Refund Policy',
    updated: 'December 2026',
    sections: [
      {
        heading: 'Damaged Canvas Artwork',
        body: 'If your canvas arrives damaged, contact us through your Account Orders page with clear photographs so our team can review the issue and help with the next steps.',
      },
      {
        heading: 'Non-Returnable Categories',
        body: 'Please review the return conditions shown at checkout before placing your canvas order.',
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
};

export const dynamicParams = false;

export function generateStaticParams() {
  return Object.keys(POLICIES).map((slug) => ({ slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const policy = POLICIES[slug];
  if (!policy) {
    notFound();
  }
  return {
    title: policy.title,
    description: policy.sections[0]?.body || `${policy.title} for Story Art Studio.`,
    alternates: { canonical: `/policies/${slug}` },
  };
}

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
