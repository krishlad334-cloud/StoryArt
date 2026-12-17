import React from 'react';
import Link from 'next/link';
import { ArrowRight, Heart } from 'lucide-react';

export default function AboutPage() {
  return (
    <div>
      {/* Full-Bleed 50/50 Atelier Split matching editorial reference */}
      <section className="w-full overflow-hidden border-b-2 border-brown bg-ivory">
        <div className="grid grid-cols-1 lg:grid-cols-2 lg:min-h-[560px] xl:min-h-[620px]">
          <div className="relative min-h-[320px] overflow-hidden bg-[#183D34] sm:min-h-[420px] lg:min-h-full">
            <img
              src="/images/custom-frame-studio.jpg"
              alt="STORY ART framing workshop in Kala Ghoda, Mumbai"
              className="absolute inset-0 h-full w-full object-cover"
            />
            <div className="absolute bottom-4 left-4 bg-ivory/95 px-3.5 py-1.5 text-[11px] font-medium text-brown shadow-sm backdrop-blur-xs sm:bottom-6 sm:left-6">
              Kala Ghoda Studio Bench · Hand-Joined Timber &amp; Brass Frames
            </div>
          </div>

          <div className="flex flex-col justify-center px-4 py-12 sm:px-10 sm:py-16 lg:px-14 xl:px-20 2xl:px-24">
            <div className="max-w-xl">
              <p className="inline-flex items-center gap-2 text-[11px] font-medium uppercase tracking-[0.2em] text-brown-muted">
                <span className="inline-block h-3 w-[2px] bg-brown" aria-hidden="true" />
                II · Meet The Atelier
              </p>
              <h1 className="mt-3 font-serif text-4xl font-normal italic leading-[1.06] tracking-[-0.015em] text-brown sm:text-5xl lg:text-[54px]">
                Every Frame Tells a Story.
              </h1>
              <p className="mt-3 text-sm font-medium text-brown sm:text-[15px]">
                Solid hardwood joinery. Acid-free rag mounting. Curated auctions.
              </p>
              <p className="mt-4 text-sm leading-relaxed text-brown-muted sm:text-[15px]">
                Born in Mumbai’s historic Kala Ghoda art precinct, STORY ART unites museum-grade
                custom picture framing with contemporary fine art curation. We believe framing should
                never be an afterthought—it is the architectural bridge between an artwork and the life
                lived around it.
              </p>
              <p className="mt-4 text-sm leading-relaxed text-brown-muted sm:text-[15px]">
                Every solid white oak, American walnut, and brushed champagne brass frame is hand-joined
                by master artisans, paired with cotton rag mats and UV-protective glazing, and packed in
                custom art crates for insured delivery across India.
              </p>

              <div className="mt-8 flex flex-wrap items-center gap-5">
                <Link
                  href="/shop"
                  className="inline-flex items-center gap-2.5 rounded-[2px] border border-brown/45 bg-transparent px-5 py-3 text-xs font-medium text-brown transition-colors hover:border-brown hover:bg-champagne/50"
                >
                  Explore Gallery <ArrowRight className="h-3.5 w-3.5" />
                </Link>
                <Link
                  href="/customize"
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-brown underline underline-offset-4 hover:text-terracotta"
                >
                  <Heart className="h-3.5 w-3.5" />
                  Launch Custom Frame Studio
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Deep Botanical Emerald Curatorial Philosophy Band */}
      <section className="editorial-emerald-spotlight border-b border-[#2E594D] py-16 text-ivory sm:py-20">
        <div className="gallery-container">
          <div className="mb-10 flex items-center justify-center gap-4 text-[10px] font-medium uppercase tracking-[0.26em] text-[#C8D5CE]">
            <span className="hidden h-px w-12 bg-[#8FA89B]/40 sm:inline-block" />
            <span>Atelier Craft Standards</span>
            <span className="hidden h-px w-12 bg-[#8FA89B]/40 sm:inline-block" />
          </div>
          <div className="grid gap-8 sm:grid-cols-2 lg:grid-cols-3">
            {[
              {
                num: '01',
                title: 'Kiln-Dried Hardwoods & Brass',
                body: 'Solid white oak, American walnut, and brushed champagne metal profiles miter-locked for decades of stability.',
              },
              {
                num: '02',
                title: '8-Ply Cotton Rag Conservation',
                body: 'Every print and photograph sits behind acid-free cotton board and UV-shielding acrylic glazing.',
              },
              {
                num: '03',
                title: 'Weekly 7-Day Live Auctions',
                body: 'Original works curated in-house and authenticated for transparent real-time collector bidding across India.',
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
