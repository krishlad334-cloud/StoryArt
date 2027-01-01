import type { Metadata } from 'next';
import React from 'react';
import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import { SafeImage } from '@/components/ui/SafeImage';
import { BRAND_INFO } from '@/lib/siteConfig';

export const metadata: Metadata = {
  title: 'About Story Art Studio',
  description:
    'Learn about Story Art Studio in Dindoli, Surat — unframed gallery-wrapped canvas artwork and printed architectural roller blinds built for modern interiors.',
  alternates: {
    canonical: '/about',
  },
  openGraph: {
    title: `About Story Art Studio | ${BRAND_INFO.studioName}`,
    description:
      'Story Art Studio creates unframed gallery-wrapped canvas art and custom-printed roller blinds.',
    url: '/about',
  },
};

export default function AboutPage() {
  return (
    <div>
      <section className="w-full overflow-hidden border-b-2 border-brown bg-ivory">
        <div className="grid grid-cols-1 lg:grid-cols-2 lg:min-h-[560px] xl:min-h-[620px]">
          <div className="relative min-h-[320px] overflow-hidden bg-[#e8dccb] sm:min-h-[420px] lg:min-h-full">
            <SafeImage
              src="/images/canvas-art/wall-art-living-room.jpg"
              fallbackSrc="/images/canvas-earth-horizon.jpg"
              alt="Story Art Studio unframed canvas artwork styled in a warm, sunlit living room"
              width={1200}
              height={900}
              decoding="async"
              className="absolute inset-0 h-full w-full object-cover"
            />
            <div className="absolute bottom-4 left-4 bg-ivory/95 px-3.5 py-1.5 text-[11px] font-medium text-brown shadow-sm backdrop-blur-xs sm:bottom-6 sm:left-6">
              Canvas art · Unframed by design
            </div>
          </div>

          <div className="flex flex-col justify-center px-4 py-12 sm:px-10 sm:py-16 lg:px-14 xl:px-20 2xl:px-24">
            <div className="max-w-xl">
              <p className="inline-flex items-center gap-2 text-[11px] font-medium uppercase tracking-[0.2em] text-brown-muted">
                <span className="inline-block h-3 w-[2px] bg-brown" aria-hidden="true" />
                II · About Story Art
              </p>
              <h1 className="mt-3 font-serif text-4xl font-normal italic leading-[1.06] tracking-[-0.015em] text-brown sm:text-5xl lg:text-[54px]">
                Art that finds its place.
              </h1>
              <p className="mt-3 text-sm font-medium text-brown sm:text-[15px]">
                Canvas art with colour, texture, and character.
              </p>
              <p className="mt-4 text-sm leading-relaxed text-brown-muted sm:text-[15px]">
                Story Art is a curated home for canvas artwork that makes everyday spaces feel more
                personal. From expressive abstracts to quiet landscapes, each piece is chosen for
                the colour, mood, and character it brings to a room.
              </p>
              <p className="mt-4 text-sm leading-relaxed text-brown-muted sm:text-[15px]">
                Our collection keeps the focus on the artwork itself: gallery-wrapped canvas prints,
                clean edges, and no external picture frames. Product pages include the available sizes,
                materials, pricing, and delivery estimate for each piece.
              </p>

              <div className="mt-8 flex flex-wrap items-center gap-5">
                <Link
                  href="/shop"
                  className="inline-flex items-center gap-2.5 rounded-[2px] border border-brown/45 bg-transparent px-5 py-3 text-xs font-medium text-brown transition-colors hover:border-brown hover:bg-champagne/50"
                >
                  Shop Canvas Art <ArrowRight className="h-3.5 w-3.5" />
                </Link>
                <Link
                  href="/collections"
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-brown underline underline-offset-4 hover:text-terracotta"
                >
                  Explore canvas collections
                </Link>
              </div>
              <p className="mt-6 text-xs leading-relaxed text-brown-muted">
                <strong className="font-semibold text-brown">Studio Address:</strong>{' '}
                {BRAND_INFO.fullAddress}
              </p>
            </div>
          </div>
        </div>
      </section>

      <section className="editorial-emerald-spotlight border-b border-[#2E594D] py-16 text-ivory sm:py-20">
        <div className="gallery-container">
          <div className="mb-10 flex items-center justify-center gap-4 text-[10px] font-medium uppercase tracking-[0.26em] text-[#C8D5CE]">
            <span className="hidden h-px w-12 bg-[#8FA89B]/40 sm:inline-block" />
            <span>The Story Art Canvas Standard</span>
            <span className="hidden h-px w-12 bg-[#8FA89B]/40 sm:inline-block" />
          </div>
          <div className="grid gap-8 sm:grid-cols-2 lg:grid-cols-3">
            {[
              {
                num: '01',
                title: 'Canvas-first artwork',
                body: 'A focused collection of canvas art, presented without an external picture frame.',
              },
              {
                num: '02',
                title: 'Choose your canvas size',
                body: 'Available sizes and product details are listed with each individual artwork.',
              },
              {
                num: '03',
                title: 'Art for everyday spaces',
                body: 'Explore colour, subject, and texture to find artwork that feels at home on your walls.',
              },
            ].map((item) => (
              <div key={item.num} className="border-t border-[#F7F2E7]/20 pt-5">
                <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[#A8B8B0]">
                  {item.num} / Heritage Standard
                </p>
                <h2 className="mt-2 font-serif text-2xl font-normal italic text-[#F7F2E7]">
                  {item.title}
                </h2>
                <p className="mt-2 text-sm leading-relaxed text-[#D5DFDA]">{item.body}</p>
              </div>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
