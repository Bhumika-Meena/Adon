import express from 'express';
import jwt from 'jsonwebtoken';
import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { env } from '../src/config/env';
import { createAuthRateLimiter } from '../src/middleware/rateLimit';
import { resolveAuthCookieOptions } from '../src/utils/cookies';
import { signAuthToken, verifyAuthToken } from '../src/utils/jwt';

describe('Phase 1 Auth Unit Tests', () => {
  it('signs and verifies tokens with matching purpose and audience claims, and rejects tampered or mismatched tokens', () => {
    const orgToken = signAuthToken({
      sub: '11111111-1111-4111-8111-111111111111',
      purpose: 'organization',
      email: 'org@example.com',
    });

    const verifiedOrg = verifyAuthToken(orgToken);
    expect(verifiedOrg).toMatchObject({
      sub: '11111111-1111-4111-8111-111111111111',
      purpose: 'organization',
      aud: 'organization',
      email: 'org@example.com',
    });
    expect(typeof verifiedOrg?.exp).toBe('number');

    const adminToken = signAuthToken({
      sub: '22222222-2222-4222-8222-222222222222',
      purpose: 'platform-admin',
      email: 'admin@example.com',
    });

    const verifiedAdmin = verifyAuthToken(adminToken);
    expect(verifiedAdmin?.purpose).toBe('platform-admin');
    expect(verifiedAdmin?.aud).toBe('platform-admin');

    // Mismatched aud vs purpose must be rejected
    const mismatchedToken = jwt.sign(
      { purpose: 'platform-admin', email: 'org@example.com' },
      env.JWT_SECRET,
      {
        algorithm: 'HS256',
        subject: '11111111-1111-4111-8111-111111111111',
        audience: 'organization',
        issuer: 'event-platform-api',
        expiresIn: '1h',
      }
    );
    expect(verifyAuthToken(mismatchedToken)).toBeNull();
    expect(verifyAuthToken(`${orgToken}tamper`)).toBeNull();
  });

  it('returns 429 RATE_LIMIT_EXCEEDED when auth rate limit is exceeded', async () => {
    const app = express();
    app.post('/limited', createAuthRateLimiter(2), (_req, res) => {
      res.status(200).json({ success: true });
    });

    await request(app).post('/limited').expect(200);
    await request(app).post('/limited').expect(200);
    const blocked = await request(app).post('/limited');
    expect(blocked.status).toBe(429);
    expect(blocked.body.success).toBe(false);
    expect(blocked.body.error.code).toBe('RATE_LIMIT_EXCEEDED');
  });

  it('enforces HttpOnly, Path=/api/v1, and Secure rules for production and SameSite=None cookies', () => {
    expect(
      resolveAuthCookieOptions({ NODE_ENV: 'development', COOKIE_SAME_SITE: 'lax', COOKIE_DOMAIN: '' })
    ).toEqual({
      httpOnly: true,
      secure: false,
      sameSite: 'lax',
      path: '/api/v1',
    });

    expect(
      resolveAuthCookieOptions({
        NODE_ENV: 'production',
        COOKIE_SAME_SITE: 'none',
        COOKIE_DOMAIN: '',
      })
    ).toEqual({
      httpOnly: true,
      secure: true,
      sameSite: 'none',
      path: '/api/v1',
    });
  });
});
