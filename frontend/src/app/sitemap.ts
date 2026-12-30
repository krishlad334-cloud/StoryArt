import type { MetadataRoute } from 'next';
import { getSiteUrl } from '@/lib/siteConfig';

export default function sitemap(): MetadataRoute.Sitemap {
  const baseUrl = getSiteUrl();
  const lastModified = new Date();

  // Only emit publicly crawlable 200-OK URLs so Search Console stays free of login redirect errors.
  const publicRoutes: Array<{
    path: string;
    changeFrequency: MetadataRoute.Sitemap[number]['changeFrequency'];
    priority: number;
  }> = [
    { path: '/', changeFrequency: 'daily', priority: 1 },
    { path: '/about', changeFrequency: 'monthly', priority: 0.7 },
    { path: '/faq', changeFrequency: 'monthly', priority: 0.6 },
    { path: '/policies/shipping', changeFrequency: 'yearly', priority: 0.4 },
    { path: '/policies/returns', changeFrequency: 'yearly', priority: 0.4 },
    { path: '/policies/privacy', changeFrequency: 'yearly', priority: 0.4 },
    { path: '/policies/terms', changeFrequency: 'yearly', priority: 0.4 },
  ];

  return publicRoutes.map((route) => ({
    url: `${baseUrl}${route.path}`,
    lastModified,
    changeFrequency: route.changeFrequency,
    priority: route.priority,
  }));
}
