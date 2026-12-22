import { getBackendOrigin, getOrCreateGuestSessionId, resolveBackendUrl } from './utils';

export const BACKEND_ORIGIN = getBackendOrigin();

export function getApiBaseUrl(): string {
  return resolveBackendUrl(
    process.env.NEXT_PUBLIC_API_URL || `${getBackendOrigin()}/api/v1`
  ).replace(/\/+$/, '');
}

export function getSocketBaseUrl(): string {
  return resolveBackendUrl(
    process.env.NEXT_PUBLIC_SOCKET_URL || getBackendOrigin()
  ).replace(/\/+$/, '');
}

export const API_BASE_URL = getApiBaseUrl();

export const SOCKET_BASE_URL = getSocketBaseUrl();

const TOKEN_STORAGE_KEY = 'story_art_access_token';
const REFRESH_TOKEN_STORAGE_KEY = 'story_art_refresh_token';
let memoryAccessToken: string | null = null;
let memoryRefreshToken: string | null = null;

function readStorage(key: string): string | null {
  if (typeof window === 'undefined') return null;
  try {
    return window.localStorage.getItem(key) || window.sessionStorage.getItem(key);
  } catch {
    return null;
  }
}

function writeStorage(key: string, value?: string | null): void {
  if (typeof window === 'undefined') return;
  try {
    if (value) {
      window.localStorage.setItem(key, value);
      window.sessionStorage.setItem(key, value);
    } else {
      window.localStorage.removeItem(key);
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

export function setStoredAccessToken(token?: string | null): void {
  memoryAccessToken = token || null;
  writeStorage(TOKEN_STORAGE_KEY, token);
}

export function setStoredAuthTokens(accessToken?: string | null, refreshToken?: string | null): void {
  setStoredAccessToken(accessToken);
  if (refreshToken !== undefined) {
    memoryRefreshToken = refreshToken || null;
    writeStorage(REFRESH_TOKEN_STORAGE_KEY, refreshToken);
  }
}

export function clearStoredAccessToken(): void {
  memoryAccessToken = null;
  memoryRefreshToken = null;
  writeStorage(TOKEN_STORAGE_KEY, null);
  writeStorage(REFRESH_TOKEN_STORAGE_KEY, null);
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

let refreshPromise: Promise<boolean> | null = null;

export async function tryRefreshSession(): Promise<boolean> {
  if (!refreshPromise) {
    const storedRefresh = getStoredRefreshToken();
    refreshPromise = fetch(`${getApiBaseUrl()}/auth/refresh`, {
      method: 'POST',
      headers: storedRefresh ? { 'Content-Type': 'application/json' } : undefined,
      body: storedRefresh ? JSON.stringify({ refreshToken: storedRefresh }) : undefined,
      credentials: 'include',
    })
      .then(async (res) => {
        if (!res.ok) {
          if (res.status === 401 || res.status === 403) {
            clearStoredAccessToken();
          }
          return false;
        }
        try {
          const json = (await res.json()) as {
            data?: { accessToken?: string; refreshToken?: string };
          };
          if (json?.data?.accessToken || json?.data?.refreshToken) {
            setStoredAuthTokens(json.data.accessToken, json.data.refreshToken);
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

  const executeFetch = async (): Promise<Response> => {
    try {
      return await fetch(url, {
        ...options,
        cache: options.cache ?? 'no-store',
        headers: buildHeaders(),
        credentials: 'include',
      });
    } catch (err) {
      const isAbort =
        typeof DOMException !== 'undefined' &&
        err instanceof DOMException &&
        err.name === 'AbortError';
      if (isIdempotent && !options.skipNetworkRetry && !isAbort) {
        await new Promise((resolve) => setTimeout(resolve, 1200));
        try {
          return await fetch(url, {
            ...options,
            cache: options.cache ?? 'no-store',
            headers: buildHeaders(),
            credentials: 'include',
          });
        } catch {
          // Fall through to structured error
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

  let response = await executeFetch();

  const skipRefreshPaths = [
    '/auth/login',
    '/auth/register',
    '/auth/refresh',
    '/auth/forgot-password',
    '/auth/reset-password',
  ];
  const shouldSkipRefresh =
    Boolean(options.skipAuthRefresh) || skipRefreshPaths.some((p) => path.includes(p));

  if (response.status === 401 && !shouldSkipRefresh) {
    const refreshed = await tryRefreshSession();
    if (refreshed) {
      response = await executeFetch();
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

  return {
    data: payload.data,
    message: payload.message || 'Success',
    meta: payload.meta,
  };
}
