import { describe, expect, it } from 'vitest';
import { isAllowedCorsOrigin } from '../src/config/cors';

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

  it('rejects public, malformed, and unconfigured origins in production', () => {
    expect(isAllowedCorsOrigin('https://example.com', allowedOrigins, false)).toBe(false);
    expect(isAllowedCorsOrigin('http://192.168.1.25:3000/path', allowedOrigins, false)).toBe(false);
    expect(isAllowedCorsOrigin('http://192.168.1.25:3000', allowedOrigins, true)).toBe(false);
  });
});
