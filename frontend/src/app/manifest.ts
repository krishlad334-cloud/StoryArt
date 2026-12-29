import type { MetadataRoute } from 'next';
import { BRAND_INFO } from '@/lib/siteConfig';

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: `${BRAND_INFO.studioName} — Canvas Art & Designer Roller Blinds`,
    short_name: BRAND_INFO.shortName,
    description: BRAND_INFO.description,
    start_url: '/',
    display: 'standalone',
    background_color: '#F7F2E7',
    theme_color: '#183D34',
    icons: [
      {
        src: '/favicon-48.png',
        sizes: '48x48',
        type: 'image/png',
      },
      {
        src: '/favicon-96.png',
        sizes: '96x96',
        type: 'image/png',
      },
      {
        src: '/favicon-144.png',
        sizes: '144x144',
        type: 'image/png',
      },
      {
        src: '/favicon-192.png',
        sizes: '192x192',
        type: 'image/png',
        purpose: 'any',
      },
      {
        src: '/favicon-512.png',
        sizes: '512x512',
        type: 'image/png',
        purpose: 'any',
      },
    ],
  };
}
