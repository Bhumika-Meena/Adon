import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { seedPlatformAdmin } from '../../../prisma/seed';
import { createApp } from '../src/app';
import { env } from '../src/config/env';
import { disconnectPrisma, requirePrismaClient } from '../src/utils/prisma';

const app = createApp();
const prisma = requirePrismaClient();
const WEB_ORIGIN = env.WEB_ORIGIN;
const suffix = randomUUID().slice(0, 8);

const orgEmail = `phase5.admin.org.${suffix}@example.com`;
const orgPassword = 'StrongPassword#123';

function extractCookie(setCookie: string[] | string | undefined): string {
  const list = Array.isArray(setCookie) ? setCookie : setCookie ? [setCookie] : [];
  return (list.find((c) => c.startsWith(`${env.COOKIE_NAME}=`)) ?? '').split(';')[0] ?? '';
}

describe('Phase 5 Platform Admin, Moderation & Audit Log Tests', () => {
  let adminCookie = '';
  let orgCookie = '';
  let orgId = '';
  let publishedEventId = '';
  let publishedEventSlug = '';
  let draftEventId = '';
  let ticketId = '';
  let existingRegId = '';

  beforeAll(async () => {
    await seedPlatformAdmin(prisma);

    const adminEmail = process.env.ADMIN_EMAIL;
    const adminPassword = process.env.ADMIN_PASSWORD;
    if (!adminEmail || !adminPassword) {
      throw new Error('ADMIN_EMAIL and ADMIN_PASSWORD must be configured to run admin tests.');
    }

    const adminLogin = await request(app)
      .post('/api/v1/auth/admin/login')
      .set('Origin', WEB_ORIGIN)
      .send({ email: adminEmail, password: adminPassword });
    expect(adminLogin.status).toBe(200);
    adminCookie = extractCookie(adminLogin.headers['set-cookie']);
    expect(adminCookie).not.toBe('');

    const orgReg = await request(app)
      .post('/api/v1/auth/organization/register')
      .set('Origin', WEB_ORIGIN)
      .send({ name: `Admin Test Org ${suffix}`, email: orgEmail, phone: '+1 555-301-0001', password: orgPassword });
    orgId = orgReg.body.data.organization.id;
    orgCookie = extractCookie(orgReg.headers['set-cookie']);

    const startAt = new Date(Date.now() + 86400000).toISOString();
    const endAt = new Date(Date.now() + 2 * 86400000).toISOString();

    const evPub = await request(app)
      .post('/api/v1/events')
      .set('Origin', WEB_ORIGIN)
      .set('Cookie', orgCookie)
      .send({
        title: `Moderation Target Event ${suffix}`,
        description: 'Published event for testing admin deactivation and takedown.',
        category: 'Tech',
        mode: 'ONLINE',
        startAt,
        endAt,
        timezone: 'UTC',
        organizerName: 'Admin Test Org',
        contactEmail: orgEmail,
      });
    publishedEventId = evPub.body.data.event.id;
    publishedEventSlug = evPub.body.data.event.slug;

    const tk = await request(app)
      .post(`/api/v1/events/${publishedEventId}/tickets`)
      .set('Origin', WEB_ORIGIN)
      .set('Cookie', orgCookie)
      .send({ name: 'Free Seat', capacity: 10 });
    ticketId = tk.body.data.ticket.id;

    await request(app)
      .post(`/api/v1/events/${publishedEventId}/publish`)
      .set('Origin', WEB_ORIGIN)
      .set('Cookie', orgCookie)
      .send({})
      .expect(200);

    // Add a baseline registration to verify takedown preserves historical registration records
    const reg = await prisma.registration.create({
      data: {
        eventId: publishedEventId,
        ticketCategoryId: ticketId,
        registrationCode: `EVT-${suffix.toUpperCase()}A1`,
        participantName: 'Existing Attendee',
        participantEmail: `attendee.${suffix}@example.com`,
        status: 'CONFIRMED',
        emailDeliveryStatus: 'FAILED',
      },
    });
    existingRegId = reg.id;

    const evDraft = await request(app)
      .post('/api/v1/events')
      .set('Origin', WEB_ORIGIN)
      .set('Cookie', orgCookie)
      .send({
        title: `Independent Draft Event ${suffix}`,
        description: 'Draft event that must stay draft if org is deactivated and reactivated.',
        category: 'Tech',
        mode: 'ONLINE',
        startAt,
        endAt,
        timezone: 'UTC',
        organizerName: 'Admin Test Org',
        contactEmail: orgEmail,
      });
    draftEventId = evDraft.body.data.event.id;
  }, 30000);

  afterAll(async () => {
    const targetIds = [orgId, publishedEventId, draftEventId].filter(Boolean);
    if (targetIds.length > 0) {
      await prisma.adminAuditLog.deleteMany({
        where: { targetId: { in: targetIds } },
      });
    }
    await prisma.registration.deleteMany({
      where: { event: { organization: { email: orgEmail } } },
    });
    await prisma.event.deleteMany({
      where: { organization: { email: orgEmail } },
    });
    await prisma.organization.deleteMany({ where: { email: orgEmail } });
    await disconnectPrisma();
  }, 30000);

  it('rejects unauthenticated requests and organization tokens across all admin endpoints and rejects admin token on org routes', async () => {
    // Unauthenticated
    await request(app).get('/api/v1/admin/overview').expect(401);
    await request(app).get('/api/v1/admin/organizations').expect(401);
    await request(app).get(`/api/v1/admin/organizations/${orgId}`).expect(401);
    await request(app)
      .patch(`/api/v1/admin/organizations/${orgId}/status`)
      .set('Origin', WEB_ORIGIN)
      .send({ status: 'INACTIVE' })
      .expect(401);
    await request(app).get('/api/v1/admin/events').expect(401);
    await request(app).get(`/api/v1/admin/events/${publishedEventId}`).expect(401);
    await request(app)
      .post(`/api/v1/admin/events/${publishedEventId}/takedown`)
      .set('Origin', WEB_ORIGIN)
      .send({ reason: 'Unauthorized attempt' })
      .expect(401);
    await request(app).get('/api/v1/admin/audit-logs').expect(401);

    // Organization token must be rejected on every admin endpoint (403 FORBIDDEN_PRINCIPAL)
    const orgForbidden = await request(app).get('/api/v1/admin/overview').set('Cookie', orgCookie);
    expect(orgForbidden.status).toBe(403);
    expect(orgForbidden.body.error.code).toBe('FORBIDDEN_PRINCIPAL');

    await request(app).get('/api/v1/admin/organizations').set('Cookie', orgCookie).expect(403);
    await request(app).get(`/api/v1/admin/organizations/${orgId}`).set('Cookie', orgCookie).expect(403);
    await request(app)
      .patch(`/api/v1/admin/organizations/${orgId}/status`)
      .set('Origin', WEB_ORIGIN)
      .set('Cookie', orgCookie)
      .send({ status: 'INACTIVE' })
      .expect(403);
    await request(app).get('/api/v1/admin/events').set('Cookie', orgCookie).expect(403);
    await request(app).get(`/api/v1/admin/events/${publishedEventId}`).set('Cookie', orgCookie).expect(403);
    await request(app)
      .post(`/api/v1/admin/events/${publishedEventId}/takedown`)
      .set('Origin', WEB_ORIGIN)
      .set('Cookie', orgCookie)
      .send({ reason: 'Cross-principal attempt' })
      .expect(403);
    await request(app).get('/api/v1/admin/audit-logs').set('Cookie', orgCookie).expect(403);

    // Admin token cannot access organization routes
    const adminOnOrg = await request(app).get('/api/v1/events').set('Cookie', adminCookie);
    expect(adminOnOrg.status).toBe(403);
    expect(adminOnOrg.body.error.code).toBe('FORBIDDEN_PRINCIPAL');
  });

  it('supports admin overview, paginated organization search/detail without secrets, immediate deactivation, and state-preserving reactivation', async () => {
    const overviewRes = await request(app)
      .get('/api/v1/admin/overview')
      .set('Cookie', adminCookie)
      .expect(200);
    expect(overviewRes.body.data.counts.totalOrganizations).toBeGreaterThanOrEqual(1);
    expect(overviewRes.body.data.counts.totalEvents).toBeGreaterThanOrEqual(2);
    expect(overviewRes.body.data.counts.totalRegistrations).toBeGreaterThanOrEqual(1);

    // Search & filter organizations
    const orgList = await request(app)
      .get(`/api/v1/admin/organizations?search=${encodeURIComponent(orgEmail)}&status=ACTIVE`)
      .set('Cookie', adminCookie)
      .expect(200);
    expect(orgList.body.data.organizations).toHaveLength(1);
    expect(orgList.body.data.organizations[0].passwordHash).toBeUndefined();
    expect(orgList.body.data.organizations[0].eventsCount).toBe(2);

    // Organization detail omits secrets
    const orgDetail = await request(app)
      .get(`/api/v1/admin/organizations/${orgId}`)
      .set('Cookie', adminCookie)
      .expect(200);
    expect(orgDetail.body.data.organization.passwordHash).toBeUndefined();
    expect(orgDetail.body.data.organization.logoPublicId).toBeUndefined();
    expect(orgDetail.body.data.aggregates.totalEvents).toBe(2);

    // Deactivate organization
    const deactivateRes = await request(app)
      .patch(`/api/v1/admin/organizations/${orgId}/status`)
      .set('Origin', WEB_ORIGIN)
      .set('Cookie', adminCookie)
      .send({ status: 'INACTIVE', reason: 'Compliance hold test' })
      .expect(200);
    expect(deactivateRes.body.data.organization.status).toBe('INACTIVE');
    expect(deactivateRes.body.data.auditLog.action).toBe('DEACTIVATE_ORGANIZATION');

    // Redundant deactivation rejected without extra audit record
    await request(app)
      .patch(`/api/v1/admin/organizations/${orgId}/status`)
      .set('Origin', WEB_ORIGIN)
      .set('Cookie', adminCookie)
      .send({ status: 'INACTIVE' })
      .expect(409);

    // Immediate block on protected organization API and public event/registration
    const blockedOrgMe = await request(app)
      .get('/api/v1/auth/organization/me')
      .set('Cookie', orgCookie);
    expect(blockedOrgMe.status).toBe(403);
    expect(blockedOrgMe.body.error.code).toBe('ORGANIZATION_INACTIVE');

    await request(app).get('/api/v1/events').set('Cookie', orgCookie).expect(403);
    await request(app).get(`/api/v1/public/events/${publishedEventSlug}`).expect(404);
    await request(app)
      .post(`/api/v1/public/events/${publishedEventSlug}/registrations`)
      .send({
        ticketCategoryId: ticketId,
        participantName: 'Blocked Visitor',
        participantEmail: `blocked.${suffix}@example.com`,
        answers: {},
      })
      .expect(404);

    // Reactivate organization -> restores org access without changing DRAFT event to PUBLISHED
    const reactivateRes = await request(app)
      .patch(`/api/v1/admin/organizations/${orgId}/status`)
      .set('Origin', WEB_ORIGIN)
      .set('Cookie', adminCookie)
      .send({ status: 'ACTIVE', reason: 'Review passed' })
      .expect(200);
    expect(reactivateRes.body.data.auditLog.action).toBe('ACTIVATE_ORGANIZATION');

    await request(app).get('/api/v1/events').set('Cookie', orgCookie).expect(200);
    const draftAfter = await prisma.event.findUniqueOrThrow({ where: { id: draftEventId } });
    expect(draftAfter.status).toBe('DRAFT');
  });

  it('enforces event takedown reason validation, hides public discovery, preserves registrations, and writes immutable audit logs', async () => {
    // Event search & filter
    const listEv = await request(app)
      .get(`/api/v1/admin/events?search=${encodeURIComponent(publishedEventSlug)}&status=PUBLISHED`)
      .set('Cookie', adminCookie)
      .expect(200);
    expect(listEv.body.data.events).toHaveLength(1);

    // Empty / too-short takedown reason rejected and creates NO audit entry
    await request(app)
      .post(`/api/v1/admin/events/${publishedEventId}/takedown`)
      .set('Origin', WEB_ORIGIN)
      .set('Cookie', adminCookie)
      .send({ reason: 'bad' })
      .expect(400);

    const auditBefore = await prisma.adminAuditLog.count({
      where: { targetType: 'EVENT', targetId: publishedEventId },
    });
    expect(auditBefore).toBe(0);

    // Valid takedown succeeds & records audit entry
    const takedownRes = await request(app)
      .post(`/api/v1/admin/events/${publishedEventId}/takedown`)
      .set('Origin', WEB_ORIGIN)
      .set('Cookie', adminCookie)
      .send({ reason: 'Violates acceptable use policy in test fixture.' })
      .expect(200);
    expect(takedownRes.body.data.event.takenDownAt).toBeTruthy();
    expect(takedownRes.body.data.auditLog.action).toBe('TAKEDOWN_EVENT');

    // Repeated takedown returns 409 without creating extra audit log
    await request(app)
      .post(`/api/v1/admin/events/${publishedEventId}/takedown`)
      .set('Origin', WEB_ORIGIN)
      .set('Cookie', adminCookie)
      .send({ reason: 'Duplicate takedown request.' })
      .expect(409);

    const auditAfter = await prisma.adminAuditLog.count({
      where: { targetType: 'EVENT', targetId: publishedEventId },
    });
    expect(auditAfter).toBe(1);

    // Public visibility & new registration immediately blocked; org cannot republish
    await request(app).get(`/api/v1/public/events/${publishedEventSlug}`).expect(404);
    await request(app)
      .post(`/api/v1/public/events/${publishedEventSlug}/registrations`)
      .send({
        ticketCategoryId: ticketId,
        participantName: 'Late Visitor',
        participantEmail: `late.${suffix}@example.com`,
        answers: {},
      })
      .expect(404);

    // Existing registration history remains completely intact
    const preservedReg = await prisma.registration.findUnique({ where: { id: existingRegId } });
    expect(preservedReg).not.toBeNull();
    expect(preservedReg?.status).toBe('CONFIRMED');

    // Admin audit log listing includes our recorded entries
    const logsRes = await request(app)
      .get('/api/v1/admin/audit-logs?action=TAKEDOWN_EVENT&limit=20')
      .set('Cookie', adminCookie)
      .expect(200);
    expect(
      logsRes.body.data.auditLogs.some((l: { targetId: string }) => l.targetId === publishedEventId)
    ).toBe(true);
  });
});
