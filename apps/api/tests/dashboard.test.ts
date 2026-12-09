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

const orgAEmail = `phase2.dash.a.${suffix}@example.com`;
const orgBEmail = `phase2.dash.b.${suffix}@example.com`;
const password = 'StrongPassword#123';

function extractCookie(setCookie: string[] | string | undefined): string {
  const list = Array.isArray(setCookie) ? setCookie : setCookie ? [setCookie] : [];
  return (list.find((c) => c.startsWith(`${env.COOKIE_NAME}=`)) ?? '').split(';')[0] ?? '';
}

describe('Phase 2 Organization Dashboard Integration Tests', () => {
  let orgACookie = '';
  let orgBCookie = '';
  let orgAId = '';
  let orgBId = '';
  let orgBEventId = '';
  let orgBTicketId = '';
  let orgBRegId = '';

  beforeAll(async () => {
    await seedPlatformAdmin(prisma);

    const resA = await request(app)
      .post('/api/v1/auth/organization/register')
      .set('Origin', WEB_ORIGIN)
      .send({ name: 'Dash Org A', email: orgAEmail, phone: '+1 555-111-0001', password });
    orgAId = resA.body.data.organization.id;
    orgACookie = extractCookie(resA.headers['set-cookie']);

    const resB = await request(app)
      .post('/api/v1/auth/organization/register')
      .set('Origin', WEB_ORIGIN)
      .send({ name: 'Dash Org B', email: orgBEmail, phone: '+1 555-111-0002', password });
    orgBId = resB.body.data.organization.id;
    orgBCookie = extractCookie(resB.headers['set-cookie']);

    const now = Date.now();
    const eventB = await prisma.event.create({
      data: {
        organizationId: orgBId,
        title: `Org B Event ${suffix}`,
        slug: `org-b-event-${suffix}`,
        description: 'Org B private event',
        category: 'Tech',
        mode: 'ONLINE',
        startAt: new Date(now + 86400000),
        endAt: new Date(now + 2 * 86400000),
        timezone: 'UTC',
        organizerName: 'Dash Org B',
        contactEmail: orgBEmail,
        status: 'PUBLISHED',
      },
    });
    orgBEventId = eventB.id;

    const ticketB = await prisma.ticketCategory.create({
      data: {
        eventId: orgBEventId,
        name: 'General',
        capacity: 50,
        registeredCount: 1,
      },
    });
    orgBTicketId = ticketB.id;

    const regB = await prisma.registration.create({
      data: {
        eventId: orgBEventId,
        ticketCategoryId: orgBTicketId,
        registrationCode: `REG-${suffix.toUpperCase()}`,
        participantName: 'Org B Visitor',
        participantEmail: `visitor.${suffix}@example.com`,
      },
    });
    orgBRegId = regB.id;
  });

  afterAll(async () => {
    if (orgBRegId) {
      await prisma.registration.deleteMany({ where: { id: orgBRegId } });
    }
    if (orgBTicketId) {
      await prisma.ticketCategory.deleteMany({ where: { id: orgBTicketId } });
    }
    await prisma.event.deleteMany({ where: { organizationId: { in: [orgAId, orgBId].filter(Boolean) } } });
    await prisma.organization.deleteMany({ where: { email: { in: [orgAEmail, orgBEmail] } } });
    await disconnectPrisma();
  });

  it('rejects unauthenticated and admin access to /api/v1/dashboard/overview', async () => {
    await request(app).get('/api/v1/dashboard/overview').expect(401);

    const adminRes = await request(app)
      .post('/api/v1/auth/admin/login')
      .set('Origin', WEB_ORIGIN)
      .send({ email: process.env.ADMIN_EMAIL, password: process.env.ADMIN_PASSWORD });
    const adminCookie = extractCookie(adminRes.headers['set-cookie']);

    const forbidden = await request(app)
      .get('/api/v1/dashboard/overview')
      .set('Cookie', adminCookie);
    expect(forbidden.status).toBe(403);
    expect(forbidden.body.error.code).toBe('FORBIDDEN_PRINCIPAL');
  });

  it('returns zeroed overview for Org A without leaking Org B events or registrations', async () => {
    const resA = await request(app)
      .get('/api/v1/dashboard/overview')
      .set('Cookie', orgACookie);

    expect(resA.status).toBe(200);
    expect(resA.body.success).toBe(true);
    expect(resA.body.data.counts).toEqual({
      totalEvents: 0,
      publishedEvents: 0,
      upcomingEvents: 0,
      pastEvents: 0,
      totalRegistrations: 0,
    });
    expect(resA.body.data.upcomingEvents).toEqual([]);
    expect(resA.body.data.pastEvents).toEqual([]);
    expect(resA.body.data.recentRegistrations).toEqual([]);

    const resB = await request(app)
      .get('/api/v1/dashboard/overview')
      .set('Cookie', orgBCookie);

    expect(resB.status).toBe(200);
    expect(resB.body.data.counts.totalEvents).toBe(1);
    expect(resB.body.data.counts.publishedEvents).toBe(1);
    expect(resB.body.data.counts.upcomingEvents).toBe(1);
    expect(resB.body.data.counts.totalRegistrations).toBe(1);
    expect(resB.body.data.recentRegistrations).toHaveLength(1);
    expect(resB.body.data.recentRegistrations[0].id).toBe(orgBRegId);
  });
});
