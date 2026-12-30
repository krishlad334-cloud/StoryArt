export const PRODUCTION_SITE_URL = 'https://www.storyart.studio';

export const BRAND_INFO = {
  shortName: 'STORY ART',
  studioName: 'Story Art Studio',
  alternateNames: ['Story Art', 'STORY ART', 'Story Art Studio', 'StoryArt', 'StoryArt Studio'],
  tagline: 'Unframed Gallery-Wrapped Canvas Art & Designer Printed Roller Blinds',
  description:
    'Discover Story Art Studio (STORY ART) — curated unframed gallery-wrapped canvas artwork, printed architectural roller blinds, custom framing, and live 7-day collector auctions crafted for modern homes across India.',
  keywords: [
    'Story Art',
    'Story Art Studio',
    'STORY ART',
    'StoryArt',
    'StoryArt Studio',
    'canvas art India',
    'unframed canvas prints',
    'gallery wrapped canvas wall art',
    'printed roller blinds India',
    'designer window roller blinds',
    'custom framing studio Surat',
    'canvas wall art Surat',
    'live canvas art auction',
    'modern wall art India',
  ],
  email: 'storyart777@gmail.com',
  conciergeEmail: 'concierge@storyart.gallery',
  phone: '+91-99244-40196',
  address: {
    streetAddress: 'Office no 11-14, 6th Floor, Aatman Madhuram Arcade-2, Dindoli',
    addressLocality: 'Surat',
    addressRegion: 'Gujarat',
    postalCode: '394210',
    addressCountry: 'IN',
  },
  fullAddress:
    'Office no 11-14, 6th Floor, Aatman Madhuram Arcade-2, Dindoli, Surat, Gujarat 394210',
} as const;

export const STUDIO_FAQS = [
  {
    question: 'What does Story Art Studio create?',
    answer:
      'Story Art Studio (STORY ART) curates unframed, gallery-wrapped canvas prints across abstract, nature, minimalist, and panoramic styles, alongside custom-printed blackout and light-filtering window roller blinds and 7-day live collector auctions.',
  },
  {
    question: 'Do Story Art Studio canvas artworks require a picture frame?',
    answer:
      'Every Story Art canvas print is museum-stretched over a solid hardwood frame so the artwork wraps cleanly around the edges and arrives ready to hang without an outer decorative picture frame.',
  },
  {
    question: 'What sizes and fabric options are available for Story Art roller blinds?',
    answer:
      'Story Art Studio prints botanical and architectural motifs on blackout-coated and light-filtering linen canvas roller blind fabrics in custom window widths with smooth anodized rail hardware.',
  },
  {
    question: 'Does Story Art Studio deliver across India?',
    answer:
      'Yes. Every artwork and roller blind from Story Art Studio in Surat, Gujarat ships in protective corner-guarded packaging with insured Pan-India delivery and transparent order tracking.',
  },
] as const;

/** Resolves the canonical public website origin (`https://www.storyart.studio` in production). */
export function getSiteUrl(): string {
  const configured = (process.env.NEXT_PUBLIC_SITE_URL || '').trim().replace(/\/+$/, '');
  if (configured) {
    if (process.env.NODE_ENV === 'production' && /localhost|127\.0\.0\.1|storyart-beta\.vercel\.app/i.test(configured)) {
      return PRODUCTION_SITE_URL;
    }
    return configured;
  }
  return process.env.NODE_ENV === 'production' ? PRODUCTION_SITE_URL : 'http://localhost:3000';
}

export function buildOrganizationJsonLd(siteUrl: string) {
  return {
    '@context': 'https://schema.org',
    '@type': ['ArtGallery', 'HomeGoodsStore', 'Organization'],
    '@id': `${siteUrl}/#organization`,
    name: BRAND_INFO.studioName,
    alternateName: [...BRAND_INFO.alternateNames],
    url: siteUrl,
    logo: {
      '@type': 'ImageObject',
      url: `${siteUrl}/images/brand/storyart-mark.png`,
      width: 555,
      height: 290,
      caption: 'Story Art Studio Logo',
    },
    image: `${siteUrl}/images/hero-gallery.jpg`,
    description: BRAND_INFO.description,
    email: BRAND_INFO.email,
    telephone: BRAND_INFO.phone,
    priceRange: '₹₹',
    address: {
      '@type': 'PostalAddress',
      ...BRAND_INFO.address,
    },
    areaServed: {
      '@type': 'Country',
      name: 'India',
    },
    contactPoint: [
      {
        '@type': 'ContactPoint',
        telephone: BRAND_INFO.phone,
        email: BRAND_INFO.email,
        contactType: 'customer service',
        areaServed: 'IN',
        availableLanguage: ['English', 'Hindi'],
      },
    ],
  };
}

export function buildWebsiteJsonLd(siteUrl: string) {
  return {
    '@context': 'https://schema.org',
    '@type': 'WebSite',
    '@id': `${siteUrl}/#website`,
    name: BRAND_INFO.studioName,
    alternateName: [...BRAND_INFO.alternateNames],
    url: siteUrl,
    publisher: {
      '@id': `${siteUrl}/#organization`,
    },
    potentialAction: {
      '@type': 'SearchAction',
      target: {
        '@type': 'EntryPoint',
        urlTemplate: `${siteUrl}/shop?search={search_term_string}`,
      },
      'query-input': 'required name=search_term_string',
    },
  };
}

export function buildFaqJsonLd() {
  return {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: STUDIO_FAQS.map((item) => ({
      '@type': 'Question',
      name: item.question,
      acceptedAnswer: {
        '@type': 'Answer',
        text: item.answer,
      },
    })),
  };
}
