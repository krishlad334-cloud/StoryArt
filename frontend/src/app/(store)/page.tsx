import React from 'react';
import { HomepageClient, HomepagePayload } from '@/components/home/HomepageClient';
import { API_BASE_URL } from '@/lib/api';

async function getHomepageData(): Promise<HomepagePayload> {
  try {
    const res = await fetch(`${API_BASE_URL}/homepage`, {
      cache: 'no-store',
      signal: AbortSignal.timeout(1800),
    });
    if (res.ok) {
      const json = (await res.json()) as { data?: HomepagePayload };
      if (json.data) return json.data;
    }
  } catch {
    // Fallback to initial empty skeleton payload if backend is waking up; client re-fetches immediately
  }
  return {
    sections: [],
    categories: [],
    featured: [],
    bestsellers: [],
    newArrivals: [],
    limitedEdition: [],
    liveAuctions: [],
  };
}

export default async function HomePage() {
  const initialData = await getHomepageData();
  return <HomepageClient initialData={initialData} />;
}
