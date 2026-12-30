'use client';

import React, { useEffect } from 'react';
import { reportClientError } from '@/lib/analytics';

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    reportClientError({
      message: error?.message || 'Unhandled global error',
      digest: error?.digest,
      source: 'global_error_boundary',
    });
  }, [error]);
  return (
    <html lang="en">
      <body className="flex min-h-screen flex-col items-center justify-center bg-[#F7F2E7] px-4 text-center text-[#183D34]">
        <h1 style={{ fontFamily: 'Arial, sans-serif', fontSize: '2rem', marginBottom: '0.75rem' }}>
          StoryArt — Temporary Server Interruption
        </h1>
        <p style={{ maxWidth: '28rem', fontSize: '0.9rem', lineHeight: 1.5, marginBottom: '1.5rem' }}>
          We encountered an unexpected rendering error. Click below to reload cleanly.
        </p>
        <div style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap', justifyContent: 'center' }}>
          <button
            type="button"
            onClick={() => reset()}
            style={{
              backgroundColor: '#183D34',
              color: '#F7F2E7',
              padding: '0.65rem 1.4rem',
              borderRadius: '3px',
              border: 'none',
              cursor: 'pointer',
              fontSize: '0.85rem',
            }}
          >
            Reload Gallery
          </button>
          <button
            type="button"
            onClick={() => {
              if (typeof window !== 'undefined') window.location.assign('/');
            }}
            style={{
              border: '1px solid #183D34',
              backgroundColor: 'transparent',
              color: '#183D34',
              padding: '0.65rem 1.4rem',
              borderRadius: '3px',
              cursor: 'pointer',
              fontSize: '0.85rem',
            }}
          >
            Return Home
          </button>
        </div>
      </body>
    </html>
  );
}
