import { getOrCreateGuestSessionId } from './utils';

export const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000/api/v1';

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

async function tryRefreshSession(): Promise<boolean> {
  if (!refreshPromise) {
    refreshPromise = fetch(`${API_BASE_URL}/auth/refresh`, {
      method: 'POST',
      credentials: 'include',
    })
      .then((res) => res.ok)
      .catch(() => false)
      .finally(() => {
        refreshPromise = null;
      });
  }
  return refreshPromise;
}

export interface RequestOptions extends RequestInit {
  skipAuthRefresh?: boolean;
}

export async function apiFetch<T>(
  path: string,
  options: RequestOptions = {}
): Promise<{ data: T; message: string; meta?: Record<string, any> }> {
  const url = path.startsWith('http') ? path : `${API_BASE_URL}${path}`;
  const isFormData = typeof FormData !== 'undefined' && options.body instanceof FormData;

  const headers = new Headers(options.headers || {});
  if (!isFormData && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  if (typeof window !== 'undefined') {
    const guestId = getOrCreateGuestSessionId();
    if (guestId) headers.set('x-guest-session-id', guestId);
  }

  const doFetch = () =>
    fetch(url, {
      ...options,
      headers,
      credentials: 'include',
    });

  let response = await doFetch();

  if (
    response.status === 401 &&
    !options.skipAuthRefresh &&
    !path.includes('/auth/login') &&
    !path.includes('/auth/refresh')
  ) {
    const refreshed = await tryRefreshSession();
    if (refreshed) {
      response = await doFetch();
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
    meta?: Record<string, any>;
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
