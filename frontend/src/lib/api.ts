import { getBackendOrigin, getOrCreateGuestSessionId, resolveBackendUrl } from './utils';

export const BACKEND_ORIGIN = getBackendOrigin();

export function getApiBaseUrl(): string {
  const raw = process.env.NEXT_PUBLIC_API_URL || `${getBackendOrigin()}/api/v1`;
  const resolved = resolveBackendUrl(raw).replace(/\/+$/, '');
  return /\/api\/v\d+$/i.test(resolved) ? resolved : `${resolved}/api/v1`;
}

export function getSocketBaseUrl(): string {
  return resolveBackendUrl(
    process.env.NEXT_PUBLIC_SOCKET_URL || getBackendOrigin()
  ).replace(/\/+$/, '');
}

export const API_BASE_URL = getApiBaseUrl();

export const SOCKET_BASE_URL = getSocketBaseUrl();

let warmStartedAt = 0;

/** Sends at most one background health ping per 60s (retrying once on cold wake-up) to warm Render/Atlas. */
export function warmBackendOnce(): void {
  if (typeof window === 'undefined') return;
  const now = Date.now();
  if (now - warmStartedAt < 60_000) return;
  warmStartedAt = now;
  const healthUrl = `${getApiBaseUrl()}/health`;
  void fetch(healthUrl, { method: 'GET', keepalive: true }).catch(() => {
    window.setTimeout(() => {
      void fetch(healthUrl, { method: 'GET', keepalive: true }).catch(() => {
        warmStartedAt = 0;
      });
    }, 1800);
  });
}

const TOKEN_STORAGE_KEY = 'story_art_access_token';
const REFRESH_TOKEN_STORAGE_KEY = 'story_art_refresh_token';
const ROLE_STORAGE_KEY = 'story_art_user_role';
export const SESSION_ACCESS_COOKIE = 'story_art_session_access';
export const SESSION_REFRESH_COOKIE = 'story_art_session_refresh';
export const SESSION_ROLE_COOKIE = 'story_art_session_role';
const AUTH_BROADCAST_CHANNEL = 'story_art_auth';

let memoryAccessToken: string | null = null;
let memoryRefreshToken: string | null = null;
let memoryUserRole: string | null = null;
let legacyStorageCleaned = false;

function cookieNameForStorageKey(key: string): string | null {
  if (key === TOKEN_STORAGE_KEY) return SESSION_ACCESS_COOKIE;
  if (key === REFRESH_TOKEN_STORAGE_KEY) return SESSION_REFRESH_COOKIE;
  if (key === ROLE_STORAGE_KEY) return SESSION_ROLE_COOKIE;
  return null;
}

function readCookie(name: string): string | null {
  if (typeof document === 'undefined') return null;
  try {
    const prefix = `${encodeURIComponent(name)}=`;
    const parts = document.cookie ? document.cookie.split('; ') : [];
    for (const part of parts) {
      if (part.startsWith(prefix)) {
        return decodeURIComponent(part.slice(prefix.length)) || null;
      }
    }
    return null;
  } catch {
    return null;
  }
}

function writeSessionCookie(name: string, value?: string | null): void {
  if (typeof document === 'undefined') return;
  try {
    const secure = typeof window !== 'undefined' && window.location?.protocol === 'https:' ? '; Secure' : '';
    if (value) {
      // Session-only cookie (no Max-Age/Expires) so closing the entire browser signs out automatically.
      document.cookie = `${encodeURIComponent(name)}=${encodeURIComponent(value)}; Path=/; SameSite=Lax${secure}`;
    } else {
      document.cookie = `${encodeURIComponent(name)}=; Path=/; Max-Age=0; SameSite=Lax${secure}`;
    }
  } catch {
    // Ignore cookie write errors
  }
}

export function purgeLegacyAuthLocalStorage(): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(TOKEN_STORAGE_KEY);
    window.localStorage.removeItem(REFRESH_TOKEN_STORAGE_KEY);
    window.localStorage.removeItem(ROLE_STORAGE_KEY);
    legacyStorageCleaned = true;
  } catch {
    // Ignore storage access errors
  }
}

function readStorage(key: string): string | null {
  if (typeof window === 'undefined') return null;
  if (!legacyStorageCleaned) {
    purgeLegacyAuthLocalStorage();
  }
  try {
    const fromSession = window.sessionStorage.getItem(key);
    if (fromSession) return fromSession;
    const cookieName = cookieNameForStorageKey(key);
    if (cookieName) {
      const fromCookie = readCookie(cookieName);
      if (fromCookie) {
        window.sessionStorage.setItem(key, fromCookie);
        return fromCookie;
      }
    }
    return null;
  } catch {
    const cookieName = cookieNameForStorageKey(key);
    return cookieName ? readCookie(cookieName) : null;
  }
}

function writeStorage(key: string, value?: string | null): void {
  if (typeof window === 'undefined') return;
  if (!legacyStorageCleaned) {
    purgeLegacyAuthLocalStorage();
  }
  const cookieName = cookieNameForStorageKey(key);
  if (cookieName) {
    writeSessionCookie(cookieName, value);
  }
  try {
    window.localStorage.removeItem(key);
    if (value) {
      window.sessionStorage.setItem(key, value);
    } else {
      window.sessionStorage.removeItem(key);
    }
  } catch {
    // Ignore storage quota / privacy mode errors
  }
}

export function getStoredAccessToken(): string | null {
  if (memoryAccessToken) return memoryAccessToken;
  const val = readStorage(TOKEN_STORAGE_KEY);
  if (val) {
    memoryAccessToken = val;
    return val;
  }
  return null;
}

export function getStoredRefreshToken(): string | null {
  if (memoryRefreshToken) return memoryRefreshToken;
  const val = readStorage(REFRESH_TOKEN_STORAGE_KEY);
  if (val) {
    memoryRefreshToken = val;
    return val;
  }
  return null;
}

export function hasStoredSessionTokens(): boolean {
  return Boolean(getStoredAccessToken() || getStoredRefreshToken());
}

export function isJwtExpired(token?: string | null, bufferMs = 30_000): boolean {
  if (!token) return true;
  try {
    const parts = token.split('.');
    if (parts.length !== 3) return true;
    const base64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
    const padded = base64 + '='.repeat((4 - (base64.length % 4)) % 4);
    const parsed = JSON.parse(atob(padded)) as { exp?: number };
    if (typeof parsed.exp !== 'number') return false;
    return parsed.exp * 1000 <= Date.now() + bufferMs;
  } catch {
    return true;
  }
}

export function hasUsableSession(): boolean {
  const accessToken = getStoredAccessToken();
  if (accessToken && !isJwtExpired(accessToken, 5_000)) {
    return true;
  }
  return Boolean(getStoredRefreshToken());
}

export function setStoredAccessToken(token?: string | null): void {
  memoryAccessToken = token || null;
  writeStorage(TOKEN_STORAGE_KEY, token);
}

export function setStoredAuthTokens(
  accessToken?: string | null,
  refreshToken?: string | null,
  role?: string | null
): void {
  setStoredAccessToken(accessToken);
  if (refreshToken !== undefined) {
    memoryRefreshToken = refreshToken || null;
    writeStorage(REFRESH_TOKEN_STORAGE_KEY, refreshToken);
  }
  if (role !== undefined) {
    memoryUserRole = role || null;
    writeStorage(ROLE_STORAGE_KEY, role);
  }
}

export function syncStoredAuthRole(role?: string | null): void {
  memoryUserRole = role || null;
  writeStorage(ROLE_STORAGE_KEY, role);
}

export function getStoredAuthRole(): string | null {
  if (memoryUserRole) return memoryUserRole;
  const stored = readStorage(ROLE_STORAGE_KEY);
  if (stored) {
    memoryUserRole = stored;
  }
  return stored;
}

export function clearStoredAccessToken(): void {
  memoryAccessToken = null;
  memoryRefreshToken = null;
  memoryUserRole = null;
  writeStorage(TOKEN_STORAGE_KEY, null);
  writeStorage(REFRESH_TOKEN_STORAGE_KEY, null);
  writeStorage(ROLE_STORAGE_KEY, null);
  purgeLegacyAuthLocalStorage();
}

export function broadcastAuthEvent(type: 'logout'): void {
  if (typeof window === 'undefined' || typeof BroadcastChannel === 'undefined') return;
  try {
    const channel = new BroadcastChannel(AUTH_BROADCAST_CHANNEL);
    channel.postMessage({ type, at: Date.now() });
    channel.close();
  } catch {
    // Ignore BroadcastChannel errors
  }
}

export function subscribeAuthEvents(onLogout: () => void): () => void {
  if (typeof window === 'undefined' || typeof BroadcastChannel === 'undefined') {
    return () => undefined;
  }
  try {
    const channel = new BroadcastChannel(AUTH_BROADCAST_CHANNEL);
    channel.onmessage = (event: MessageEvent<{ type?: string }>) => {
      if (event?.data?.type === 'logout') {
        clearStoredAccessToken();
        onLogout();
      }
    };
    return () => {
      try {
        channel.close();
      } catch {
        // Ignore close errors
      }
    };
  } catch {
    return () => undefined;
  }
}

export class ApiClientError extends Error {
  status: number;
  code: string;
  details?: unknown;

  constructor(message: string, status: number, code = 'API_ERROR', details?: unknown) {
    super(message);
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

const unauthorizedListeners = new Set<() => void>();
let unauthorizedNotifyEpoch = 0;

export function subscribeUnauthorizedSession(onUnauthorized: () => void): () => void {
  unauthorizedListeners.add(onUnauthorized);
  return () => {
    unauthorizedListeners.delete(onUnauthorized);
  };
}

function notifyUnauthorizedSession(): void {
  unauthorizedNotifyEpoch += 1;
  unauthorizedListeners.forEach((listener) => {
    try {
      listener();
    } catch {
      // Ignore listener errors
    }
  });
}

let refreshPromise: Promise<boolean> | null = null;

export async function tryRefreshSession(): Promise<boolean> {
  if (!refreshPromise) {
    const storedRefresh = getStoredRefreshToken();
    const requestRefresh = () =>
      fetch(`${getApiBaseUrl()}/auth/refresh`, {
        method: 'POST',
        headers: storedRefresh ? { 'Content-Type': 'application/json' } : undefined,
        body: storedRefresh ? JSON.stringify({ refreshToken: storedRefresh }) : undefined,
        credentials: 'include',
      });

    refreshPromise = requestRefresh()
      .catch(async () => {
        await new Promise((resolve) => setTimeout(resolve, 1500));
        return requestRefresh();
      })
      .then(async (res) => {
        if (TRANSIENT_GATEWAY_STATUSES.has(res.status)) {
          await new Promise((resolve) => setTimeout(resolve, 1500));
          res = await requestRefresh();
        }
        if (!res.ok) {
          if (res.status === 401 || res.status === 403) {
            clearStoredAccessToken();
            notifyUnauthorizedSession();
          }
          return false;
        }
        try {
          const json = (await res.json()) as {
            data?: { accessToken?: string; refreshToken?: string; user?: { role?: string } };
          };
          if (json?.data?.accessToken || json?.data?.refreshToken || json?.data?.user?.role) {
            setStoredAuthTokens(
              json.data.accessToken,
              json.data.refreshToken,
              json.data.user?.role
            );
          }
        } catch {
          // Ignore non-JSON
        }
        return true;
      })
      .catch(() => false)
      .finally(() => {
        refreshPromise = null;
      });
  }
  return refreshPromise;
}

export interface RequestOptions extends RequestInit {
  skipAuthRefresh?: boolean;
  skipNetworkRetry?: boolean;
  skipClientCache?: boolean;
  retryDelaysMs?: number[];
}

const WAKEUP_RETRY_DELAYS_MS = [1500, 3000, 5000];
const TRANSIENT_GATEWAY_STATUSES = new Set([502, 503, 504]);
const RETRYABLE_SAFE_POST_PATHS = [
  '/auth/login',
  '/auth/session',
  '/auth/refresh',
  '/auth/register/check',
  '/auth/register/send-otp',
  '/auth/register/verify-otp',
  '/auth/forgot-password',
  '/cart/merge',
];

function waitWithAbort(ms: number, signal?: AbortSignal | null): Promise<void> {
  if (signal?.aborted) {
    return Promise.reject(new DOMException('The operation was aborted.', 'AbortError'));
  }
  return new Promise((resolve, reject) => {
    const onAbort = () => {
      clearTimeout(timer);
      reject(new DOMException('The operation was aborted.', 'AbortError'));
    };
    const timer = setTimeout(() => {
      signal?.removeEventListener('abort', onAbort);
      resolve();
    }, ms);
    signal?.addEventListener('abort', onAbort, { once: true });
  });
}

const CLIENT_PUBLIC_GET_TTL_MS = 15_000;
const clientGetCache = new Map<string, { data: unknown; message: string; meta?: ApiMeta; expiresAt: number }>();
const clientInflightGet = new Map<string, Promise<{ data: unknown; message: string; meta?: ApiMeta }>>();

function isCacheablePublicPath(path: string): boolean {
  if (typeof window === 'undefined') return false;
  if (path.startsWith('http')) return false;
  if (path.startsWith('/homepage')) return false;
  return (
    path.startsWith('/categories') ||
    path.startsWith('/products') ||
    path === '/auctions' ||
    path.startsWith('/auctions?')
  );
}

export function clearClientPublicCache(): void {
  clientGetCache.clear();
}

export interface ApiMeta {
  page?: number;
  limit?: number;
  total?: number;
  totalPages?: number;
  [key: string]: unknown;
}

export async function apiFetch<T>(
  path: string,
  options: RequestOptions = {}
): Promise<{ data: T; message: string; meta?: ApiMeta }> {
  const url = path.startsWith('http') ? path : `${getApiBaseUrl()}${path}`;
  const isFormData = typeof FormData !== 'undefined' && options.body instanceof FormData;
  const method = String(options.method || 'GET').toUpperCase();
  const isIdempotent = method === 'GET' || method === 'HEAD';

  if (!isIdempotent) {
    clearClientPublicCache();
  }

  const canUseClientCache =
    method === 'GET' &&
    !options.skipClientCache &&
    !options.signal &&
    options.cache !== 'no-store' &&
    isCacheablePublicPath(path);

  const canDedupeInflightGet =
    typeof window !== 'undefined' &&
    method === 'GET' &&
    !options.signal &&
    !options.headers;

  if (canUseClientCache) {
    const hit = clientGetCache.get(path);
    if (hit && hit.expiresAt > Date.now()) {
      return { data: hit.data as T, message: hit.message, meta: hit.meta };
    }
  }

  if (canUseClientCache || canDedupeInflightGet) {
    const pending = clientInflightGet.get(path);
    if (pending) {
      const res = await pending;
      return { data: res.data as T, message: res.message, meta: res.meta };
    }
  }

  const buildHeaders = () => {
    const headers = new Headers(options.headers || {});
    if (!isFormData && !headers.has('Content-Type')) {
      headers.set('Content-Type', 'application/json');
    }

    if (typeof window !== 'undefined') {
      const guestId = getOrCreateGuestSessionId();
      if (guestId) headers.set('x-guest-session-id', guestId);
      const token = getStoredAccessToken();
      if (token && !headers.has('Authorization')) {
        headers.set('Authorization', `Bearer ${token}`);
      }
    }
    return headers;
  };

  const canRetryNetwork =
    !options.skipNetworkRetry &&
    (isIdempotent || RETRYABLE_SAFE_POST_PATHS.some((p) => path.includes(p)));
  const retryDelays = options.retryDelaysMs ?? WAKEUP_RETRY_DELAYS_MS;

  const executeFetch = async (attemptIndex = 0): Promise<Response> => {
    try {
      const response = await fetch(url, {
        ...options,
        cache: options.cache ?? 'no-store',
        headers: buildHeaders(),
        credentials: 'include',
      });
      if (
        canRetryNetwork &&
        TRANSIENT_GATEWAY_STATUSES.has(response.status) &&
        attemptIndex < retryDelays.length &&
        !options.signal?.aborted
      ) {
        await waitWithAbort(retryDelays[attemptIndex], options.signal);
        return executeFetch(attemptIndex + 1);
      }
      return response;
    } catch (err) {
      const isAbort =
        (typeof DOMException !== 'undefined' &&
          err instanceof DOMException &&
          err.name === 'AbortError') ||
        Boolean(options.signal?.aborted);
      if (canRetryNetwork && !isAbort && attemptIndex < retryDelays.length) {
        try {
          await waitWithAbort(retryDelays[attemptIndex], options.signal);
          return executeFetch(attemptIndex + 1);
        } catch (waitErr) {
          if (
            (typeof DOMException !== 'undefined' &&
              waitErr instanceof DOMException &&
              waitErr.name === 'AbortError') ||
            Boolean(options.signal?.aborted)
          ) {
            throw new ApiClientError(
              'Unable to connect to the STORY ART server. Please check your internet connection or wait a moment while the server wakes up and try again.',
              0,
              'REQUEST_TIMEOUT',
              waitErr instanceof Error ? waitErr.message : undefined
            );
          }
        }
      }
      throw new ApiClientError(
        'Unable to connect to the STORY ART server. Please check your internet connection or wait a moment while the server wakes up and try again.',
        0,
        isAbort ? 'REQUEST_TIMEOUT' : 'NETWORK_ERROR',
        err instanceof Error ? err.message : undefined
      );
    }
  };

  const runRequest = async (): Promise<{ data: T; message: string; meta?: ApiMeta }> => {
    const skipRefreshPaths = [
      '/auth/login',
      '/auth/register',
      '/auth/refresh',
      '/auth/forgot-password',
      '/auth/reset-password',
    ];
    const shouldSkipRefresh =
      Boolean(options.skipAuthRefresh) || skipRefreshPaths.some((p) => path.includes(p));

    if (typeof window !== 'undefined' && !shouldSkipRefresh) {
      const storedAccess = getStoredAccessToken();
      if (storedAccess && isJwtExpired(storedAccess, 20_000)) {
        const refreshed = await tryRefreshSession();
        if (!refreshed && !getStoredAccessToken()) {
          throw new ApiClientError(
            'Your session has expired. Please sign in again.',
            401,
            'SESSION_EXPIRED'
          );
        }
      }
    }

    let response = await executeFetch();

    const epochBeforeRefresh = unauthorizedNotifyEpoch;
    if (response.status === 401 && !shouldSkipRefresh) {
      const refreshed = await tryRefreshSession();
      if (refreshed) {
        response = await executeFetch();
      }
    }

    if (response.status === 401 && !shouldSkipRefresh) {
      clearStoredAccessToken();
      if (unauthorizedNotifyEpoch === epochBeforeRefresh) {
        notifyUnauthorizedSession();
      }
    }

    const contentType = response.headers.get('content-type') || '';
    if (!contentType.includes('application/json')) {
      if (!response.ok) {
        throw new ApiClientError('Request failed', response.status);
      }
      return { data: (await response.text()) as unknown as T, message: 'OK' };
    }

    const payload = (await response.json()) as {
      success: boolean;
      message?: string;
      code?: string;
      data: T;
      meta?: ApiMeta;
      details?: unknown;
    };

    if (!response.ok || payload.success === false) {
      throw new ApiClientError(
        payload.message || 'Request failed',
        response.status,
        payload.code || 'API_ERROR',
        payload.details
      );
    }

    const result = {
      data: payload.data,
      message: payload.message || 'Success',
      meta: payload.meta,
    };
    if (canUseClientCache) {
      clientGetCache.set(path, {
        ...result,
        expiresAt: Date.now() + CLIENT_PUBLIC_GET_TTL_MS,
      });
    }
    return result;
  };

  if (canUseClientCache || canDedupeInflightGet) {
    const promise = runRequest().finally(() => {
      clientInflightGet.delete(path);
    });
    clientInflightGet.set(path, promise);
    return promise;
  }

  return runRequest();
}
