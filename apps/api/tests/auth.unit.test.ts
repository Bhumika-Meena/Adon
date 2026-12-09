import express from 'express';
import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { createAuthRateLimiter } from '../src/middleware/rateLimit';
import { signAuthToken, verifyAuthToken } from '../src/utils/jwt';

describe('Phase 1 Auth Unit Tests', () => {
  it('signs and verifies tokens with distinct purpose claims and rejects tampered tokens', () => {
    const orgToken = signAuthToken({
      sub: '11111111-1111-4111-8111-111111111111',
      purpose: 'organization',
      email: 'org@example.com',
    });

    const verifiedOrg = verifyAuthToken(orgToken);
    expect(verifiedOrg).toEqual({
      sub: '11111111-1111-4111-8111-111111111111',
      purpose: 'organization',
      email: 'org@example.com',
    });

    const adminToken = signAuthToken({
      sub: '22222222-2222-4222-8222-222222222222',
      purpose: 'platform-admin',
      email: 'admin@example.com',
    });

    const verifiedAdmin = verifyAuthToken(adminToken);
    expect(verifiedAdmin?.purpose).toBe('platform-admin');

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
});
