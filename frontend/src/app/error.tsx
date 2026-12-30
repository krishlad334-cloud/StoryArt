'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { Loader2, RefreshCw } from 'lucide-react';
import { StoryArtLogo } from '@/components/brand/StoryArtLogo';
import { Button } from '@/components/ui/primitives';
import { reportClientError } from '@/lib/analytics';

const CHUNK_RELOAD_STORAGE_KEY = 'storyart_chunk_reload_at';
const CHUNK_RELOAD_COOLDOWN_MS = 15000;

function isChunkLoadFailure(error: Error): boolean {
  const message = error?.message || '';
  return (
    error?.name === 'ChunkLoadError' ||
    /Loading chunk .* failed/i.test(message) ||
    /Failed to fetch dynamically imported module/i.test(message)
  );
}

export default function AppErrorBoundary({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const chunkFailure = isChunkLoadFailure(error);
  const [reloading, setReloading] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined') return;

    if (chunkFailure) {
      try {
        const lastAttempt = Number(window.sessionStorage.getItem(CHUNK_RELOAD_STORAGE_KEY) || '0');
        const now = Date.now();
        if (!lastAttempt || now - lastAttempt > CHUNK_RELOAD_COOLDOWN_MS) {
          window.sessionStorage.setItem(CHUNK_RELOAD_STORAGE_KEY, String(now));
          setReloading(true);
          window.location.reload();
          return;
        }
      } catch {
        // Ignore sessionStorage restrictions and show manual recovery
      }
    }

    console.error('[StoryArt ErrorBoundary]', error);
    reportClientError({
      message: error?.message || 'Unhandled route error',
      digest: error?.digest,
      source: 'app_error_boundary',
    });
  }, [error, chunkFailure]);

  const handleRecover = () => {
    if (typeof window !== 'undefined' && chunkFailure) {
      window.location.reload();
      return;
    }
    reset();
  };

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-ivory px-4 text-center">
      <StoryArtLogo />
      <p className="mt-8 text-xs font-semibold uppercase tracking-[0.26em] text-terracotta">
        {chunkFailure ? 'Updating Gallery Assets' : 'Temporary Exhibition Hiccup'}
      </p>
      <h1 className="mt-2 font-serif text-4xl font-medium text-brown sm:text-5xl">
        {reloading
          ? 'Refreshing Latest Studio Build...'
          : chunkFailure
            ? 'New Studio Assets Ready'
            : 'Something Interrupted This View'}
      </h1>
      <p className="mt-3 max-w-md text-sm text-brown-muted">
        {chunkFailure
          ? 'This page referenced an earlier build chunk. Reload the page to fetch the latest bundle cleanly.'
          : 'Please retry loading this page. If the local dev server was recently rebuilt, reloading restores fresh assets cleanly.'}
      </p>
      <div className="mt-7 flex flex-wrap justify-center gap-3">
        <Button onClick={handleRecover} disabled={reloading}>
          {reloading ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <RefreshCw className="h-4 w-4" />
          )}
          {reloading ? 'Reloading...' : chunkFailure ? 'Refresh Page' : 'Try Again'}
        </Button>
        <Link href="/">
          <Button variant="outline">Return to Gallery</Button>
        </Link>
      </div>
    </div>
  );
}
