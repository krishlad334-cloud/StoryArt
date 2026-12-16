import React from 'react';
import Link from 'next/link';
import { Button } from '@/components/ui/primitives';

export default function AboutPage() {
  return (
    <div className="gallery-container py-12 sm:py-16">
      <div className="grid items-center gap-12 lg:grid-cols-12">
        <div className="lg:col-span-6">
          <p className="text-xs font-semibold uppercase tracking-[0.25em] text-terracotta">
            Our Heritage &amp; Craft
          </p>
          <h1 className="mt-3 font-serif text-4xl font-medium text-brown sm:text-5xl">
            Every Frame Tells a Story
          </h1>
          <p className="mt-5 text-base leading-relaxed text-brown-muted">
            Born in Mumbai’s historic Kala Ghoda art precinct, STORY ART unites museum-grade
            custom picture framing with contemporary fine art curation. We believe framing should
            never be an afterthought—it is the architectural bridge between an artwork and the life
            lived around it.
          </p>
          <p className="mt-4 text-base leading-relaxed text-brown-muted">
            Every solid white oak, American walnut, and brushed champagne brass frame is hand-joined
            by master artisans, paired with acid-free cotton rag mats and UV-protective glazing, and
            packed in custom shock-absorbing art crates for insured delivery across India.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link href="/shop">
              <Button>Explore Gallery</Button>
            </Link>
            <Link href="/customize">
              <Button variant="outline">Custom Frame Builder</Button>
            </Link>
          </div>
        </div>
        <div className="lg:col-span-6">
          <div className="aspect-square overflow-hidden rounded-[4px] border border-border bg-white shadow-elevated">
            <img
              src="/images/custom-frame-studio.jpg"
              alt="STORY ART framing workshop"
              className="h-full w-full object-cover"
            />
          </div>
        </div>
      </div>
    </div>
  );
}
