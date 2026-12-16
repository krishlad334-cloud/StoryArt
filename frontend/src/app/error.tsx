'use client';

import React, { useEffect } from 'react';
import Link from 'next/link';
import { StoryArtLogo } from '@/components/brand/StoryArtLogo';
import { Button } from '@/components/ui/primitives';

export default function AppErrorBoundary({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error('[StoryArt ErrorBoundary]', error);
  }, [error]);

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-ivory px-4 text-center">
      <StoryArtLogo />
      <p className="mt-8 text-xs font-semibold uppercase tracking-[0.26em] text-terracotta">
        Temporary Exhibition Hiccup
      </p>
      <h1 className="mt-2 font-serif text-4xl font-medium text-brown sm:text-5xl">
        Something Interrupted This View
      </h1>
      <p className="mt-3 max-w-md text-sm text-brown-muted">
        Please retry loading this page. If the local dev server was recently rebuilt, restarting
        your dev process restores fresh assets cleanly.
      </p>
      <div className="mt-7 flex flex-wrap justify-center gap-3">
        <Button onClick={() => reset()}>Try Again</Button>
        <Link href="/">
          <Button variant="outline">Return to Gallery</Button>
        </Link>
      </div>
    </div>
  );
}
