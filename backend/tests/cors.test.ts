import { describe, expect, it } from 'vitest';
import { buildCorsOrigins, isAllowedCorsOrigin } from '../src/config/cors';

describe('development CORS origins', () => {
  const allowedOrigins = ['http://localhost:3000'];

  it('allows configured origins and requests without an Origin header', () => {
    expect(isAllowedCorsOrigin('http://localhost:3000', allowedOrigins, false)).toBe(true);
    expect(isAllowedCorsOrigin(undefined, allowedOrigins, false)).toBe(true);
  });

  it('allows private-network frontend origins during development', () => {
    expect(isAllowedCorsOrigin('http://192.168.1.25:3000', allowedOrigins, false)).toBe(true);
    expect(isAllowedCorsOrigin('http://10.0.0.5:3000', allowedOrigins, false)).toBe(true);
    expect(isAllowedCorsOrigin('http://172.20.0.5:3000', allowedOrigins, false)).toBe(true);
  });

  it('allows the configured production frontend and rejects other public origins', () => {
    const productionOrigins = ['https://storyart-beta.vercel.app'];
    expect(
      isAllowedCorsOrigin('https://storyart-beta.vercel.app', productionOrigins, true)
    ).toBe(true);
    expect(isAllowedCorsOrigin('https://preview.example.com', productionOrigins, true)).toBe(false);
  });

  it('keeps the production storefront allowed when Render overrides its CORS list', () => {
    const origins = buildCorsOrigins(
      'https://some-other-frontend.example',
      'https://some-other-frontend.example',
      true
    );
    expect(origins).toContain('https://storyart-beta.vercel.app');
    expect(origins).toContain('https://some-other-frontend.example');
    expect(origins).not.toContain('http://localhost:3000');
  });

  it('rejects public, malformed, and unconfigured origins in production', () => {
    expect(isAllowedCorsOrigin('https://example.com', allowedOrigins, false)).toBe(false);
    expect(isAllowedCorsOrigin('http://192.168.1.25:3000/path', allowedOrigins, false)).toBe(false);
    expect(isAllowedCorsOrigin('http://192.168.1.25:3000', allowedOrigins, true)).toBe(false);
  });
});
