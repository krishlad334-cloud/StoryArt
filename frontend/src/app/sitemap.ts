import type { MetadataRoute } from 'next';

export default function sitemap(): MetadataRoute.Sitemap {
  const baseUrl =
    process.env.NEXT_PUBLIC_SITE_URL ||
    (process.env.NODE_ENV === 'production'
      ? 'https://storyart-beta.vercel.app'
      : 'http://localhost:3000');
  const routes = [
    '',
    '/shop',
    '/collections',
    '/customize',
    '/auction',
    '/about',
    '/contact',
    '/faq',
    '/track-order',
    '/policies/shipping',
    '/policies/returns',
    '/policies/privacy',
    '/policies/terms',
    '/policies/auction-terms',
    '/policies/digital-license',
  ];

  return routes.map((route) => ({
    url: `${baseUrl}${route}`,
    lastModified: new Date(),
    changeFrequency: route === '/auction' || route === '/shop' ? 'daily' : 'weekly',
    priority: route === '' ? 1 : 0.8,
  }));
}
