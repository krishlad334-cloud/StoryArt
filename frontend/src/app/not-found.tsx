import React from 'react';
import Link from 'next/link';
import { StoryArtLogo } from '@/components/brand/StoryArtLogo';
import { Button } from '@/components/ui/primitives';

export default function NotFound() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-ivory px-4 text-center">
      <StoryArtLogo />
      <p className="mt-8 text-xs font-semibold uppercase tracking-[0.26em] text-terracotta">
        404 · Gallery Room Not Found
      </p>
      <h1 className="mt-2 font-serif text-4xl font-medium text-brown sm:text-5xl">
        This Artwork Has Moved
      </h1>
      <p className="mt-3 max-w-md text-sm text-brown-muted">
        The artwork or exhibition page you are looking for is unavailable or has moved to another
        collection.
      </p>
      <div className="mt-7 flex gap-3">
        <Link href="/">
          <Button>Return to Gallery</Button>
        </Link>
        <Link href="/shop">
          <Button variant="outline">Browse Shop</Button>
        </Link>
      </div>
    </div>
  );
}
