import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  BRAND_INFO,
  buildFaqJsonLd,
  buildOrganizationJsonLd,
  buildWebsiteJsonLd,
  getSiteUrl,
  PRODUCTION_SITE_URL,
} from '../src/lib/siteConfig';

describe('Story Art Studio SEO configuration', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('resolves https://www.storyart.studio in production even if staging URL env is present', () => {
    vi.stubEnv('NODE_ENV', 'production');
    vi.stubEnv('NEXT_PUBLIC_SITE_URL', 'https://storyart-beta.vercel.app');
    expect(getSiteUrl()).toBe(PRODUCTION_SITE_URL);
  });

  it('builds complete Organization, WebSite, and FAQPage structured data for Story Art Studio', () => {
    const org = buildOrganizationJsonLd(PRODUCTION_SITE_URL);
    const web = buildWebsiteJsonLd(PRODUCTION_SITE_URL);
    const faq = buildFaqJsonLd();

    expect(org.name).toBe('Story Art Studio');
    expect(org.alternateName).toContain('Story Art');
    expect(org.url).toBe('https://www.storyart.studio');
    expect(web.name).toBe('Story Art Studio');
    expect(web.alternateName).toContain('Story Art');
    expect(faq.mainEntity.length).toBeGreaterThanOrEqual(4);
    expect(BRAND_INFO.keywords).toContain('Story Art Studio');
    expect(BRAND_INFO.fullAddress).toBe(
      'Office no 11-14, 6th Floor, Aatman Madhuram Arcade-2, Dindoli, Surat, Gujarat 394210'
    );
    expect(org.address.addressLocality).toBe('Surat');
    expect(org.address.addressRegion).toBe('Gujarat');
    expect(org.address.postalCode).toBe('394210');
  });
});
