import { randomUUID } from 'node:crypto';
import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { seedPlatformAdmin } from '../../../prisma/seed';
import { createApp } from '../src/app';
import { env } from '../src/config/env';
import { disconnectPrisma, requirePrismaClient } from '../src/utils/prisma';

const app = createApp();
const prisma = requirePrismaClient();
const WEB_ORIGIN = env.WEB_ORIGIN;

const createdOrgEmails: string[] = [];
const runSuffix = randomUUID().slice(0, 8);
const activeOrgEmail = `Phase1.Test.Active.${runSuffix}@Example.com`;
const activeOrgNormalized = activeOrgEmail.toLowerCase();
const activeOrgPassword = 'StrongPassword#123';

const inactiveOrgEmail = `phase1.test.inactive.${runSuffix}@example.com`;
const inactiveOrgPassword = 'InactivePassword#123';
const strictOrgEmail = `phase1.test.strict.${runSuffix}@example.com`;

function extractCookieValue(setCookieHeaders: string[] | string | undefined): string {
  const list = Array.isArray(setCookieHeaders)
    ? setCookieHeaders
    : setCookieHeaders
      ? [setCookieHeaders]
      : [];
  const prefix = `${env.COOKIE_NAME}=`;
  const match = list.find((entry) => entry.startsWith(prefix));
  if (!match) {
    return '';
  }
  return match.split(';')[0] ?? '';
}

describe('Phase 1 Authentication & Security Integration Tests', () => {
  beforeAll(async () => {
    createdOrgEmails.push(activeOrgNormalized, inactiveOrgEmail, strictOrgEmail);
    await seedPlatformAdmin(prisma);
  });

  afterAll(async () => {
    if (createdOrgEmails.length > 0) {
      await prisma.organization.deleteMany({
        where: { email: { in: createdOrgEmails } },
      });
    }
    await disconnectPrisma();
  });

  it('registers an organization, hashes its password, hides passwordHash, and sets HttpOnly cookie', async () => {
    const res = await request(app)
      .post('/api/v1/auth/organization/register')
      .set('Origin', WEB_ORIGIN)
      .send({
        name: 'Acme Events',
        email: activeOrgEmail,
        phone: '+1 555-010-2000',
        password: activeOrgPassword,
        description: 'Community tech conferences',
      });

    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.data.organization.email).toBe(activeOrgNormalized);
    expect(res.body.data.organization.status).toBe('ACTIVE');
    expect(res.body.data.organization.passwordHash).toBeUndefined();

    const setCookie = res.headers['set-cookie'];
    const cookieHeader = Array.isArray(setCookie) ? setCookie.join('; ') : String(setCookie ?? '');
    expect(cookieHeader).toContain(`${env.COOKIE_NAME}=`);
    expect(cookieHeader).toContain('Path=/api/v1');
    expect(cookieHeader).toContain('HttpOnly');
    expect(cookieHeader).toContain('SameSite=Lax');

    const dbOrg = await prisma.organization.findUnique({
      where: { email: activeOrgNormalized },
    });
    expect(dbOrg).not.toBeNull();
    expect(dbOrg!.passwordHash).not.toBe(activeOrgPassword);
    expect(await bcrypt.compare(activeOrgPassword, dbOrg!.passwordHash)).toBe(true);
  });

  it('rejects duplicate organization email regardless of casing', async () => {
    const res = await request(app)
      .post('/api/v1/auth/organization/register')
      .set('Origin', WEB_ORIGIN)
      .send({
        name: 'Duplicate Org',
        email: activeOrgNormalized.toUpperCase(),
        phone: '+1 555-010-2001',
        password: activeOrgPassword,
      });

    expect(res.status).toBe(409);
    expect(res.body.success).toBe(false);
    expect(res.body.error.code).toBe('EMAIL_ALREADY_EXISTS');
  });

  it('rejects unknown fields during registration to enforce schema contract', async () => {
    const res = await request(app)
      .post('/api/v1/auth/organization/register')
      .set('Origin', WEB_ORIGIN)
      .send({
        name: 'Strict Check',
        email: strictOrgEmail,
        phone: '+1 555-010-2099',
        password: activeOrgPassword,
        role: 'platform-admin',
      });

    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('rejects invalid organization login and allows valid login + /me + logout clearing cookie', async () => {
    const badRes = await request(app)
      .post('/api/v1/auth/organization/login')
      .set('Origin', WEB_ORIGIN)
      .send({ email: activeOrgNormalized, password: 'WrongPassword!' });

    expect(badRes.status).toBe(401);
    expect(badRes.body.error.code).toBe('INVALID_CREDENTIALS');

    const loginRes = await request(app)
      .post('/api/v1/auth/organization/login')
      .set('Origin', WEB_ORIGIN)
      .send({ email: activeOrgNormalized, password: activeOrgPassword });

    expect(loginRes.status).toBe(200);
    expect(loginRes.body.success).toBe(true);
    expect(loginRes.body.data.organization.passwordHash).toBeUndefined();

    const orgCookie = extractCookieValue(loginRes.headers['set-cookie']);
    expect(orgCookie).toContain(`${env.COOKIE_NAME}=`);

    const meRes = await request(app)
      .get('/api/v1/auth/organization/me')
      .set('Cookie', orgCookie);

    expect(meRes.status).toBe(200);
    expect(meRes.body.data.organization.email).toBe(activeOrgNormalized);
    expect(meRes.body.data.organization.type).toBe('organization');

    // Organization token must NOT access admin routes
    const crossAdminRes = await request(app)
      .get('/api/v1/auth/admin/me')
      .set('Cookie', orgCookie);

    expect(crossAdminRes.status).toBe(403);
    expect(crossAdminRes.body.error.code).toBe('FORBIDDEN_PRINCIPAL');

    // Logout must clear the cookie with matching attributes
    const logoutRes = await request(app)
      .post('/api/v1/auth/organization/logout')
      .set('Origin', WEB_ORIGIN)
      .set('Cookie', orgCookie);

    expect(logoutRes.status).toBe(200);
    const clearedSetCookie = Array.isArray(logoutRes.headers['set-cookie'])
      ? logoutRes.headers['set-cookie'].join('; ')
      : String(logoutRes.headers['set-cookie'] ?? '');
    expect(clearedSetCookie).toContain(`${env.COOKIE_NAME}=;`);
    expect(clearedSetCookie).toContain('Path=/api/v1');
    expect(clearedSetCookie).toContain('HttpOnly');
    expect(clearedSetCookie).toContain('SameSite=Lax');
  });

  it('rejects unauthenticated, malformed, and expired JWT requests', async () => {
    const unauthOrg = await request(app).get('/api/v1/auth/organization/me');
    expect(unauthOrg.status).toBe(401);

    const unauthAdmin = await request(app).get('/api/v1/auth/admin/me');
    expect(unauthAdmin.status).toBe(401);

    const invalidJwt = await request(app)
      .get('/api/v1/auth/organization/me')
      .set('Cookie', `${env.COOKIE_NAME}=not-a-valid-jwt`);
    expect(invalidJwt.status).toBe(401);
    expect(invalidJwt.body.error.code).toBe('INVALID_TOKEN');

    const expiredToken = jwt.sign(
      { purpose: 'organization', email: activeOrgNormalized },
      env.JWT_SECRET,
      {
        algorithm: 'HS256',
        subject: randomUUID(),
        audience: 'organization',
        issuer: 'event-platform-api',
        expiresIn: -10,
      }
    );

    const expiredRes = await request(app)
      .get('/api/v1/auth/organization/me')
      .set('Cookie', `${env.COOKIE_NAME}=${expiredToken}`);
    expect(expiredRes.status).toBe(401);
    expect(expiredRes.body.error.code).toBe('INVALID_TOKEN');
  });

  it('enforces CSRF protection on cookie-authenticated state-changing requests', async () => {
    const loginRes = await request(app)
      .post('/api/v1/auth/organization/login')
      .set('Origin', WEB_ORIGIN)
      .send({ email: activeOrgNormalized, password: activeOrgPassword });
    const orgCookie = extractCookieValue(loginRes.headers['set-cookie']);

    // Missing Origin and Referer with session cookie -> 403
    const missingOriginRes = await request(app)
      .post('/api/v1/auth/organization/logout')
      .set('Cookie', orgCookie);
    expect(missingOriginRes.status).toBe(403);
    expect(missingOriginRes.body.error.code).toBe('CSRF_ORIGIN_REQUIRED');

    // Mismatched Origin -> 403
    const evilOriginRes = await request(app)
      .post('/api/v1/auth/organization/logout')
      .set('Origin', 'https://evil.example.com')
      .set('Cookie', orgCookie);
    expect(evilOriginRes.status).toBe(403);
    expect(evilOriginRes.body.error.code).toBe('CSRF_ORIGIN_MISMATCH');

    // Mismatched Referer (without Origin) -> 403
    const evilRefererRes = await request(app)
      .post('/api/v1/auth/organization/logout')
      .set('Referer', 'https://evil.example.com/attack')
      .set('Cookie', orgCookie);
    expect(evilRefererRes.status).toBe(403);
    expect(evilRefererRes.body.error.code).toBe('CSRF_ORIGIN_MISMATCH');

    // Sec-Fetch-Site: cross-site -> 403
    const crossSiteRes = await request(app)
      .post('/api/v1/auth/organization/logout')
      .set('Origin', WEB_ORIGIN)
      .set('Sec-Fetch-Site', 'cross-site')
      .set('Cookie', orgCookie);
    expect(crossSiteRes.status).toBe(403);
    expect(crossSiteRes.body.error.code).toBe('CSRF_FORBIDDEN');

    // Matching Referer (without Origin) -> 200
    const validRefererRes = await request(app)
      .post('/api/v1/auth/organization/logout')
      .set('Referer', `${WEB_ORIGIN}/dashboard`)
      .set('Cookie', orgCookie);
    expect(validRefererRes.status).toBe(200);
  });

  it('rejects inactive organization login and protected access', async () => {
    const passwordHash = await bcrypt.hash(inactiveOrgPassword, 10);
    const inactiveOrg = await prisma.organization.create({
      data: {
        name: 'Inactive Org',
        email: inactiveOrgEmail,
        phone: '+1 555-010-2002',
        passwordHash,
        status: 'INACTIVE',
      },
    });

    const loginRes = await request(app)
      .post('/api/v1/auth/organization/login')
      .set('Origin', WEB_ORIGIN)
      .send({ email: inactiveOrgEmail, password: inactiveOrgPassword });

    expect(loginRes.status).toBe(403);
    expect(loginRes.body.error.code).toBe('ORGANIZATION_INACTIVE');

    // Even if a previously issued organization token exists, /me must reject once deactivated
    const forgedActiveToken = jwt.sign(
      { purpose: 'organization', email: inactiveOrgEmail },
      env.JWT_SECRET,
      {
        algorithm: 'HS256',
        subject: inactiveOrg.id,
        audience: 'organization',
        issuer: 'event-platform-api',
        expiresIn: '1h',
      }
    );

    const meRes = await request(app)
      .get('/api/v1/auth/organization/me')
      .set('Cookie', `${env.COOKIE_NAME}=${forgedActiveToken}`);
    expect(meRes.status).toBe(403);
    expect(meRes.body.error.code).toBe('ORGANIZATION_INACTIVE');
  });

  it('allows platform admin login independently, forbids admin token on org routes, and has no public admin signup', async () => {
    const publicAdminRegister = await request(app)
      .post('/api/v1/auth/admin/register')
      .set('Origin', WEB_ORIGIN)
      .send({
        name: 'Rogue Admin',
        email: `rogue.${runSuffix}@example.com`,
        password: 'Password#1234',
      });
    expect(publicAdminRegister.status).toBe(404);

    const adminEmail = process.env.ADMIN_EMAIL!;
    const adminPassword = process.env.ADMIN_PASSWORD!;

    const adminLoginRes = await request(app)
      .post('/api/v1/auth/admin/login')
      .set('Origin', WEB_ORIGIN)
      .send({ email: adminEmail, password: adminPassword });

    expect(adminLoginRes.status).toBe(200);
    expect(adminLoginRes.body.data.admin.email).toBe(adminEmail.toLowerCase());
    expect(adminLoginRes.body.data.admin.passwordHash).toBeUndefined();

    const adminCookie = extractCookieValue(adminLoginRes.headers['set-cookie']);

    const adminMeRes = await request(app)
      .get('/api/v1/auth/admin/me')
      .set('Cookie', adminCookie);
    expect(adminMeRes.status).toBe(200);
    expect(adminMeRes.body.data.admin.type).toBe('platform-admin');

    // Admin token must NOT access organization routes
    const crossOrgRes = await request(app)
      .get('/api/v1/auth/organization/me')
      .set('Cookie', adminCookie);
    expect(crossOrgRes.status).toBe(403);
    expect(crossOrgRes.body.error.code).toBe('FORBIDDEN_PRINCIPAL');
  });

  it('runs platform admin seed idempotently without creating duplicate rows', async () => {
    const first = await seedPlatformAdmin(prisma);
    const second = await seedPlatformAdmin(prisma);

    expect(first.id).toBe(second.id);
    const count = await prisma.platformAdmin.count({
      where: { email: first.email },
    });
    expect(count).toBe(1);
  });
});
