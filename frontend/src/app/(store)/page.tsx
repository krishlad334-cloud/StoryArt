import React from 'react';
import { HomepageClient, HomepagePayload } from '@/components/home/HomepageClient';
import { API_BASE_URL } from '@/lib/api';

export const revalidate = 60;

async function getHomepageData(): Promise<HomepagePayload> {
  try {
    const res = await fetch(`${API_BASE_URL}/homepage`, {
      next: { revalidate: 60 },
      signal: AbortSignal.timeout(900),
    });
    if (res.ok) {
      const json = (await res.json()) as { data?: HomepagePayload };
      if (json.data) return json.data;
    }
  } catch {
    // Fallback to initial payload if backend is waking up; client hydrates immediately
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
