import { NextRequest, NextResponse } from 'next/server';

const SESSION_ACCESS_COOKIE = 'story_art_session_access';
const SESSION_REFRESH_COOKIE = 'story_art_session_refresh';
const SESSION_ROLE_COOKIE = 'story_art_session_role';

const PUBLIC_AUTH_ROUTES = ['/login', '/register', '/forgot-password', '/reset-password', '/admin/login'];
const PUBLIC_STORE_EXACT = new Set([
  '/',
  '/landing',
  '/about',
  '/faq',
  '/shop',
  '/collections',
  '/auction',
  '/contact',
  '/customize',
  '/track-order',
]);
const PUBLIC_STORE_PREFIXES = ['/policies', '/product', '/auction'];
const PUBLIC_ASSET_PREFIXES = ['/_next', '/api', '/images', '/uploads'];
const PROTECTED_USER_EXACT = new Set(['/cart', '/checkout', '/account']);
const PROTECTED_USER_PREFIXES = ['/account', '/orders'];
const PUBLIC_EXACT_PATHS = new Set([
  '/favicon.ico',
  '/favicon-48.png',
  '/favicon-96.png',
  '/favicon-144.png',
  '/favicon-192.png',
  '/favicon-512.png',
  '/apple-touch-icon.png',
  '/icon.png',
  '/apple-icon.png',
  '/manifest.webmanifest',
  '/site.webmanifest',
  '/robots.txt',
  '/sitemap.xml',
]);

function matchesPrefix(pathname: string, prefixes: string[]): boolean {
  return prefixes.some((prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`));
}

function isJwtTokenObviouslyExpired(token: string | undefined): boolean {
  if (!token) return true;
  try {
    const parts = token.split('.');
    if (parts.length !== 3) return true;
    const base64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
    const padded = base64 + '='.repeat((4 - (base64.length % 4)) % 4);
    const json = JSON.parse(atob(padded)) as { exp?: number };
    if (typeof json.exp !== 'number') return false;
    return json.exp * 1000 <= Date.now() - 15_000;
  } catch {
    return true;
  }
}

export function middleware(request: NextRequest) {
  const { pathname, search } = request.nextUrl;

  if (
    PUBLIC_EXACT_PATHS.has(pathname) ||
    matchesPrefix(pathname, PUBLIC_ASSET_PREFIXES) ||
    /\.[a-zA-Z0-9]{2,12}$/.test(pathname)
  ) {
    return NextResponse.next();
  }

  if (PUBLIC_STORE_EXACT.has(pathname) || matchesPrefix(pathname, PUBLIC_STORE_PREFIXES)) {
    return NextResponse.next();
  }

  if (matchesPrefix(pathname, PUBLIC_AUTH_ROUTES)) {
    const response = NextResponse.next();
    response.headers.set('Cache-Control', 'private, no-store, max-age=0');
    return response;
  }

  const accessToken =
    request.cookies.get(SESSION_ACCESS_COOKIE)?.value ||
    request.cookies.get('accessToken')?.value;
  const refreshToken =
    request.cookies.get(SESSION_REFRESH_COOKIE)?.value ||
    request.cookies.get('refreshToken')?.value;
  const hasAuthCookie = Boolean(
    refreshToken || (accessToken && !isJwtTokenObviouslyExpired(accessToken))
  );
  const isPrefetch =
    request.headers.get('next-router-prefetch') === '1' ||
    request.headers.get('purpose') === 'prefetch';
  const role = request.cookies.get(SESSION_ROLE_COOKIE)?.value || '';
  const redirectTarget = `${pathname}${search || ''}`;

  if (pathname === '/admin' || pathname.startsWith('/admin/')) {
    if (!hasAuthCookie) {
      if (isPrefetch) {
        return new NextResponse(null, {
          status: 401,
          headers: { 'Cache-Control': 'private, no-store, max-age=0' },
        });
      }
      const url = request.nextUrl.clone();
      url.pathname = '/admin/login';
      url.search = `?redirect=${encodeURIComponent(redirectTarget)}`;
      return NextResponse.redirect(url);
    }

    if (role === 'customer') {
      if (isPrefetch) {
        return new NextResponse(null, {
          status: 403,
          headers: { 'Cache-Control': 'private, no-store, max-age=0' },
        });
      }
      const url = request.nextUrl.clone();
      url.pathname = '/';
      url.search = '';
      return NextResponse.redirect(url);
    }

    const response = NextResponse.next();
    response.headers.set('Cache-Control', 'private, no-store, max-age=0');
    return response;
  }

  const isProtectedUserRoute =
    PROTECTED_USER_EXACT.has(pathname) || matchesPrefix(pathname, PROTECTED_USER_PREFIXES);
  if (!isProtectedUserRoute) {
    return NextResponse.next();
  }

  if (!hasAuthCookie) {
    if (isPrefetch) {
      return new NextResponse(null, {
        status: 401,
        headers: { 'Cache-Control': 'private, no-store, max-age=0' },
      });
    }
    const url = request.nextUrl.clone();
    url.pathname = '/login';
    url.search = redirectTarget && redirectTarget !== '/' ? `?redirect=${encodeURIComponent(redirectTarget)}` : '?redirect=%2F';
    return NextResponse.redirect(url);
  }

  const response = NextResponse.next();
  response.headers.set('Cache-Control', 'private, no-store, max-age=0');
  return response;
}

export const config = {
  matcher: [
    '/((?!_next/static|_next/image|favicon\\.ico|favicon-.*\\.png|apple-touch-icon\\.png|icon\\.png|apple-icon\\.png|manifest\\.webmanifest).*)',
  ],
};
