import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  apiFetch,
  clearStoredAccessToken,
  hasUsableSession,
  isJwtExpired,
  setStoredAuthTokens,
  subscribeUnauthorizedSession,
} from '../src/lib/api';

function makeUnsignedJwt(expOffsetSeconds: number): string {
  const header = Buffer.from(JSON.stringify({ alg: 'HS256', typ: 'JWT' })).toString('base64url');
  const exp = Math.floor(Date.now() / 1000) + expOffsetSeconds;
  const payload = Buffer.from(JSON.stringify({ userId: 'u1', role: 'super_admin', exp })).toString('base64url');
  return `${header}.${payload}.sig`;
}

describe('Frontend auth token & 401 session lifecycle', () => {
  const originalWindow = globalThis.window;
  const originalDocument = globalThis.document;
  const originalFetch = globalThis.fetch;

  afterEach(() => {
    clearStoredAccessToken();
    globalThis.window = originalWindow;
    globalThis.document = originalDocument;
    globalThis.fetch = originalFetch;
    vi.restoreAllMocks();
  });

  function installMinimalBrowserMocks() {
    const store = new Map<string, string>();
    const cookieJar = new Map<string, string>();
    const storageMock = {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => {
        store.set(k, v);
      },
      removeItem: (k: string) => {
        store.delete(k);
      },
    };
    const fakeDoc = {
      get cookie() {
        return Array.from(cookieJar.entries())
          .map(([k, v]) => `${k}=${v}`)
          .join('; ');
      },
      set cookie(raw: string) {
        const [pair, ...attrs] = raw.split(';');
        const [name, val = ''] = pair.split('=');
        const isDelete = attrs.some((a) => a.trim().toLowerCase() === 'max-age=0');
        if (isDelete || !val) {
          cookieJar.delete(name.trim());
        } else {
          cookieJar.set(name.trim(), val.trim());
        }
      },
    } as unknown as Document;

    const fakeWin = {
      location: { protocol: 'http:', hostname: 'localhost' },
      sessionStorage: storageMock,
      localStorage: storageMock,
    } as unknown as Window & typeof globalThis;

    globalThis.document = fakeDoc;
    globalThis.window = fakeWin;
  }

  it('detects expired or expiring JWT tokens accurately', () => {
    expect(isJwtExpired(null)).toBe(true);
    expect(isJwtExpired('malformed')).toBe(true);
    expect(isJwtExpired(makeUnsignedJwt(-10), 0)).toBe(true);
    expect(isJwtExpired(makeUnsignedJwt(10), 20_000)).toBe(true);
    expect(isJwtExpired(makeUnsignedJwt(300), 20_000)).toBe(false);
  });

  it('tracks usable sessions accurately when only an expired access token remains', () => {
    installMinimalBrowserMocks();
    const expiredAccess = makeUnsignedJwt(-60);
    setStoredAuthTokens(expiredAccess, '', 'super_admin');
    expect(hasUsableSession()).toBe(false);

    const validAccess = makeUnsignedJwt(600);
    setStoredAuthTokens(validAccess, 'refresh-tok', 'super_admin');
    expect(hasUsableSession()).toBe(true);
  });

  it('proactively refreshes an expired access token before calling protected routes', async () => {
    installMinimalBrowserMocks();
    const expiredAccess = makeUnsignedJwt(-60);
    const freshAccess = makeUnsignedJwt(900);
    setStoredAuthTokens(expiredAccess, 'refresh-valid', 'super_admin');

    const calledUrls: string[] = [];
    globalThis.fetch = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      calledUrls.push(url);
      if (url.endsWith('/auth/refresh')) {
        return new Response(
          JSON.stringify({
            success: true,
            data: {
              accessToken: freshAccess,
              refreshToken: 'refresh-rotated',
              user: { role: 'super_admin' },
            },
          }),
          { status: 200, headers: { 'content-type': 'application/json' } }
        );
      }
      return new Response(
        JSON.stringify({ success: true, data: { ok: true } }),
        { status: 200, headers: { 'content-type': 'application/json' } }
      );
    }) as unknown as typeof fetch;

    const res = await apiFetch<{ ok: boolean }>('/admin/dashboard?range=monthly');
    expect(res.data.ok).toBe(true);
    expect(calledUrls.map((u) => new URL(u).pathname)).toEqual([
      '/api/v1/auth/refresh',
      '/api/v1/admin/dashboard',
    ]);
  });

  it('clears stored tokens and notifies subscribers when refresh returns 401', async () => {
    installMinimalBrowserMocks();
    const validAccess = makeUnsignedJwt(600);
    setStoredAuthTokens(validAccess, 'refresh-revoked', 'super_admin');

    const onUnauthorized = vi.fn();
    const unsub = subscribeUnauthorizedSession(onUnauthorized);

    globalThis.fetch = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.endsWith('/auth/refresh')) {
        return new Response(
          JSON.stringify({ success: false, message: 'Refresh revoked', code: 'REFRESH_REVOKED' }),
          { status: 401, headers: { 'content-type': 'application/json' } }
        );
      }
      return new Response(
        JSON.stringify({ success: false, message: 'Unauthorized', code: 'UNAUTHORIZED' }),
        { status: 401, headers: { 'content-type': 'application/json' } }
      );
    }) as unknown as typeof fetch;

    await expect(apiFetch('/admin/dashboard?range=monthly')).rejects.toThrow();
    expect(onUnauthorized).toHaveBeenCalledTimes(1);
    expect(hasUsableSession()).toBe(false);
    unsub();
  });

  it('retries transient network errors and 502/503 wake-up responses on safe auth endpoints', async () => {
    installMinimalBrowserMocks();
    let calls = 0;
    globalThis.fetch = vi.fn(async () => {
      calls += 1;
      if (calls === 1) {
        throw new TypeError('Failed to fetch');
      }
      if (calls === 2) {
        return new Response('Bad Gateway', { status: 502 });
      }
      return new Response(
        JSON.stringify({ success: true, data: { verificationId: 'v1' } }),
        { status: 200, headers: { 'content-type': 'application/json' } }
      );
    }) as unknown as typeof fetch;

    const res = await apiFetch<{ verificationId: string }>('/auth/register/send-otp', {
      method: 'POST',
      body: JSON.stringify({ email: 'patron@example.com' }),
      retryDelaysMs: [1, 1],
    });
    expect(res.data.verificationId).toBe('v1');
    expect(calls).toBe(3);
  });

  it('aborts immediately without sleeping through wake-up retries when AbortSignal triggers', async () => {
    installMinimalBrowserMocks();
    const controller = new AbortController();
    controller.abort();

    globalThis.fetch = vi.fn(async () => {
      throw new DOMException('The operation was aborted.', 'AbortError');
    }) as unknown as typeof fetch;

    await expect(
      apiFetch('/homepage', {
        signal: controller.signal,
        retryDelaysMs: [5000, 5000],
      })
    ).rejects.toMatchObject({ code: 'REQUEST_TIMEOUT', status: 0 });
  });
});
