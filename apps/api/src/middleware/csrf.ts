import type { NextFunction, Request, Response } from 'express';
import { env } from '../config/env';
import { AppError } from './errorHandler';

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

function extractOrigin(rawUrl: string): string | null {
  try {
    return new URL(rawUrl).origin;
  } catch {
    return null;
  }
}

export function csrfProtection(req: Request, _res: Response, next: NextFunction): void {
  if (SAFE_METHODS.has(req.method.toUpperCase())) {
    next();
    return;
  }

  const allowedOrigin = extractOrigin(env.WEB_ORIGIN);
  const fetchSite = req.header('sec-fetch-site')?.toLowerCase();
  // Block cross-site requests in same-site mode; split-origin production (COOKIE_SAME_SITE=none) enforces strict Origin/Referer below.
  if (fetchSite === 'cross-site' && env.COOKIE_SAME_SITE !== 'none') {
    next(new AppError(403, 'CSRF_FORBIDDEN', 'Cross-site state-changing request rejected.'));
    return;
  }

  const originHeader = req.header('origin');
  if (originHeader) {
    const requestOrigin = extractOrigin(originHeader);
    if (!requestOrigin || requestOrigin !== allowedOrigin) {
      next(new AppError(403, 'CSRF_ORIGIN_MISMATCH', 'Invalid request origin.'));
      return;
    }
    next();
    return;
  }

  const refererHeader = req.header('referer');
  if (refererHeader) {
    const refererOrigin = extractOrigin(refererHeader);
    if (!refererOrigin || refererOrigin !== allowedOrigin) {
      next(new AppError(403, 'CSRF_ORIGIN_MISMATCH', 'Invalid request referer.'));
      return;
    }
    next();
    return;
  }

  // Cookie-authenticated state-changing requests without Origin/Referer are blocked to mitigate CSRF.
  const cookies = req.cookies as Record<string, unknown> | undefined;
  if (cookies && typeof cookies[env.COOKIE_NAME] === 'string' && cookies[env.COOKIE_NAME]) {
    next(
      new AppError(
        403,
        'CSRF_ORIGIN_REQUIRED',
        'Origin or Referer header is required for authenticated requests.'
      )
    );
    return;
  }

  next();
}
