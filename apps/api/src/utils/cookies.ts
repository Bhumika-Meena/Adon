import type { CookieOptions, Response } from 'express';
import { env } from '../config/env';

function parseDurationToMs(duration: string): number {
  const match = /^(\d+)([smhd]?)$/.exec(duration.trim());
  if (!match) {
    return 7 * 24 * 60 * 60 * 1000;
  }
  const value = Number(match[1]);
  const unit = match[2] || 's';
  const multipliers: Record<string, number> = {
    s: 1000,
    m: 60 * 1000,
    h: 60 * 60 * 1000,
    d: 24 * 60 * 60 * 1000,
  };
  return value * (multipliers[unit] ?? 1000);
}

export function resolveAuthCookieOptions(config: {
  NODE_ENV: string;
  COOKIE_SAME_SITE: 'lax' | 'strict' | 'none';
  COOKIE_DOMAIN: string;
}): CookieOptions {
  return {
    httpOnly: true,
    secure: config.NODE_ENV === 'production' || config.COOKIE_SAME_SITE === 'none',
    sameSite: config.COOKIE_SAME_SITE,
    path: '/api/v1',
    ...(config.COOKIE_DOMAIN ? { domain: config.COOKIE_DOMAIN } : {}),
  };
}

export function getBaseAuthCookieOptions(): CookieOptions {
  return resolveAuthCookieOptions(env);
}

export function setAuthCookie(res: Response, token: string): void {
  res.cookie(env.COOKIE_NAME, token, {
    ...getBaseAuthCookieOptions(),
    maxAge: parseDurationToMs(env.JWT_EXPIRES_IN),
  });
}

export function clearAuthCookie(res: Response): void {
  res.clearCookie(env.COOKIE_NAME, getBaseAuthCookieOptions());
}
