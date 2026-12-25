import React from 'react';
import { HomepageClient, HomepagePayload } from '@/components/home/HomepageClient';
import { cookies } from 'next/headers';
import { API_BASE_URL, SESSION_ACCESS_COOKIE } from '@/lib/api';

export const dynamic = 'force-dynamic';

async function getHomepageData(): Promise<HomepagePayload> {
  try {
    const cookieStore = await cookies();
    const token =
      cookieStore.get(SESSION_ACCESS_COOKIE)?.value || cookieStore.get('accessToken')?.value;
    if (!token) {
      throw new Error('Authentication required');
    }
    const res = await fetch(`${API_BASE_URL}/homepage`, {
      cache: 'no-store',
      headers: {
        Authorization: `Bearer ${token}`,
      },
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
