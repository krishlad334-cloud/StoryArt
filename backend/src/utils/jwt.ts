import crypto from 'crypto';
import { Request, Response } from 'express';
import jwt, { SignOptions } from 'jsonwebtoken';
import { env } from '../config/env';

export interface TokenPayload {
  userId: string;
  role: string;
  sessionId?: string;
}

export const signAccessToken = (payload: TokenPayload): string => {
  return jwt.sign(payload, env.jwtAccessSecret, {
    expiresIn: env.jwtAccessExpiresIn as SignOptions['expiresIn'],
  });
};

export const signRefreshToken = (payload: TokenPayload): string => {
  return jwt.sign(payload, env.jwtRefreshSecret, {
    expiresIn: env.jwtRefreshExpiresIn as SignOptions['expiresIn'],
  });
};

export const verifyAccessToken = (token: string): TokenPayload => {
  return jwt.verify(token, env.jwtAccessSecret) as TokenPayload;
};

export const verifyRefreshToken = (token: string): TokenPayload => {
  return jwt.verify(token, env.jwtRefreshSecret) as TokenPayload;
};

export const hashToken = (token: string): string => {
  return crypto.createHash('sha256').update(token).digest('hex');
};

const shouldUseCrossSiteSecureCookies = (req?: Request): boolean => {
  const forwardedProto = req?.headers['x-forwarded-proto'];
  const protoHeader = Array.isArray(forwardedProto) ? forwardedProto[0] : forwardedProto;
  return (
    env.isProd ||
    env.isHostedHttps ||
    Boolean(req?.secure) ||
    protoHeader?.toLowerCase().includes('https') === true
  );
};

const buildCookieBase = (req?: Request) => {
  const crossSiteHttps = shouldUseCrossSiteSecureCookies(req);
  return {
    httpOnly: true,
    secure: crossSiteHttps,
    sameSite: (crossSiteHttps ? 'none' : 'lax') as 'none' | 'lax',
    ...(env.cookieDomain ? { domain: env.cookieDomain } : {}),
  };
};

export const setAuthCookies = (
  res: Response,
  accessToken: string,
  refreshToken: string,
  req?: Request
): void => {
  const cookieBase = buildCookieBase(req);

  // Browser-session-only cookies (no maxAge/expires) so closing the browser logs out automatically
  res.cookie('accessToken', accessToken, {
    ...cookieBase,
    path: '/',
  });

  res.cookie('refreshToken', refreshToken, {
    ...cookieBase,
    path: '/api/v1/auth',
  });
};

export const clearAuthCookies = (res: Response, req?: Request): void => {
  const cookieBase = buildCookieBase(req);

  res.clearCookie('accessToken', { ...cookieBase, path: '/' });
  res.clearCookie('refreshToken', { ...cookieBase, path: '/api/v1/auth' });
};
