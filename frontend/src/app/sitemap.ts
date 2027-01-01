import type { MetadataRoute } from 'next';
import { API_BASE_URL } from '@/lib/api';
import { getSiteUrl } from '@/lib/siteConfig';

export const revalidate = 3600;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const baseUrl = getSiteUrl();
  const lastModified = new Date();

  const publicRoutes: Array<{
    path: string;
    changeFrequency: MetadataRoute.Sitemap[number]['changeFrequency'];
    priority: number;
  }> = [
    { path: '/', changeFrequency: 'daily', priority: 1 },
    { path: '/shop', changeFrequency: 'daily', priority: 0.9 },
    { path: '/collections', changeFrequency: 'weekly', priority: 0.85 },
    { path: '/auction', changeFrequency: 'daily', priority: 0.8 },
    { path: '/about', changeFrequency: 'monthly', priority: 0.7 },
    { path: '/faq', changeFrequency: 'monthly', priority: 0.6 },
    { path: '/contact', changeFrequency: 'monthly', priority: 0.5 },
    { path: '/policies/shipping', changeFrequency: 'yearly', priority: 0.4 },
    { path: '/policies/returns', changeFrequency: 'yearly', priority: 0.4 },
    { path: '/policies/privacy', changeFrequency: 'yearly', priority: 0.4 },
    { path: '/policies/terms', changeFrequency: 'yearly', priority: 0.4 },
  ];

  const entries: MetadataRoute.Sitemap = publicRoutes.map((route) => ({
    url: `${baseUrl}${route.path}`,
    lastModified,
    changeFrequency: route.changeFrequency,
    priority: route.priority,
  }));

  try {
    const seenSlugs = new Set<string>();
    const maxPages = 10;
    for (let page = 1; page <= maxPages; page += 1) {
      const res = await fetch(`${API_BASE_URL}/products?limit=48&page=${page}`, {
        next: { revalidate: 3600 },
        signal: AbortSignal.timeout(5500),
      });
      if (!res.ok) break;
      const json = (await res.json()) as {
        data?: Array<{ slug?: string; updatedAt?: string }>;
        meta?: { totalPages?: number };
      };
      const items = json.data || [];
      for (const prod of items) {
        if (!prod.slug || seenSlugs.has(prod.slug)) continue;
        seenSlugs.add(prod.slug);
        entries.push({
          url: `${baseUrl}/product/${prod.slug}`,
          lastModified: prod.updatedAt ? new Date(prod.updatedAt) : lastModified,
          changeFrequency: 'weekly',
          priority: 0.8,
        });
      }
      const totalPages = Number(json.meta?.totalPages || 1);
      if (page >= totalPages || items.length === 0) break;
    }

    const aucRes = await fetch(`${API_BASE_URL}/auctions?status=live`, {
      next: { revalidate: 3600 },
      signal: AbortSignal.timeout(4000),
    });
    if (aucRes.ok) {
      const aucJson = (await aucRes.json()) as {
        data?: Array<{ _id?: string; updatedAt?: string }>;
      };
      for (const auc of aucJson.data || []) {
        if (!auc._id) continue;
        entries.push({
          url: `${baseUrl}/auction/${auc._id}`,
          lastModified: auc.updatedAt ? new Date(auc.updatedAt) : lastModified,
          changeFrequency: 'daily',
          priority: 0.75,
        });
      }
    }
  } catch {
    // Gracefully fall back to collected URLs if backend is unavailable during offline build
  }

  return entries;
}
