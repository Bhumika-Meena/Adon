import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../src/app';
import { env } from '../src/config/env';
import { disconnectPrisma, requirePrismaClient } from '../src/utils/prisma';

const app = createApp();
const prisma = requirePrismaClient();
const WEB_ORIGIN = env.WEB_ORIGIN;
const suffix = randomUUID().slice(0, 8);

const orgAEmail = `phase2.pub.a.${suffix}@example.com`;
const orgBEmail = `phase2.pub.b.${suffix}@example.com`;
const password = 'StrongPassword#123';

function extractCookie(setCookie: string[] | string | undefined): string {
  const list = Array.isArray(setCookie) ? setCookie : setCookie ? [setCookie] : [];
  return (list.find((c) => c.startsWith(`${env.COOKIE_NAME}=`)) ?? '').split(';')[0] ?? '';
}

describe('Phase 2 Event Publishing & Lifecycle Integration Tests', () => {
  let orgACookie = '';
  let orgBCookie = '';
  let orgAId = '';
  let orgBId = '';
  let eventId = '';
  let eventSlug = '';
  let endedEventId = '';

  beforeAll(async () => {
    const resA = await request(app)
      .post('/api/v1/auth/organization/register')
      .set('Origin', WEB_ORIGIN)
      .send({ name: 'Publish Org A', email: orgAEmail, phone: '+1 555-666-0001', password });
    orgAId = resA.body.data.organization.id;
    orgACookie = extractCookie(resA.headers['set-cookie']);

    const resB = await request(app)
      .post('/api/v1/auth/organization/register')
      .set('Origin', WEB_ORIGIN)
      .send({ name: 'Publish Org B', email: orgBEmail, phone: '+1 555-666-0002', password });
    orgBId = resB.body.data.organization.id;
    orgBCookie = extractCookie(resB.headers['set-cookie']);

    const createRes = await request(app)
      .post('/api/v1/events')
      .set('Origin', WEB_ORIGIN)
      .set('Cookie', orgACookie)
      .send({
        title: `Public Conf ${suffix}`,
        description: 'Annual conference for full-stack engineers.',
        category: 'Conference',
        mode: 'OFFLINE',
        venue: 'Convention Center',
        startAt: new Date(Date.now() + 86400000).toISOString(),
        endAt: new Date(Date.now() + 2 * 86400000).toISOString(),
        timezone: 'UTC',
        organizerName: 'Publish Org A',
        contactEmail: orgAEmail,
      });
    eventId = createRes.body.data.event.id;
    eventSlug = createRes.body.data.event.slug;

    const endedRes = await request(app)
      .post('/api/v1/events')
      .set('Origin', WEB_ORIGIN)
      .set('Cookie', orgACookie)
      .send({
        title: `Ended Event ${suffix}`,
        description: 'Past event that should not publish.',
        category: 'Meetup',
        mode: 'ONLINE',
        startAt: new Date(Date.now() - 3 * 86400000).toISOString(),
        endAt: new Date(Date.now() - 86400000).toISOString(),
        timezone: 'UTC',
        organizerName: 'Publish Org A',
        contactEmail: orgAEmail,
      });
    endedEventId = endedRes.body.data.event.id;
  });

  afterAll(async () => {
    await prisma.event.deleteMany({
      where: { organizationId: { in: [orgAId, orgBId].filter(Boolean) } },
    });
    await prisma.organization.deleteMany({
      where: { email: { in: [orgAEmail, orgBEmail] } },
    });
    await disconnectPrisma();
  });

  it('prevents draft and ended events from being publicly resolved or published', async () => {
    await request(app).get(`/api/v1/public/events/${eventSlug}`).expect(404);

    const publishEnded = await request(app)
      .post(`/api/v1/events/${endedEventId}/publish`)
      .set('Origin', WEB_ORIGIN)
      .set('Cookie', orgACookie)
      .send({});
    expect(publishEnded.status).toBe(409);
    expect(publishEnded.body.error.code).toBe('EVENT_INVALID_DATES');
  });

  it('blocks cross-tenant lifecycle changes and manages publish/unpublish/close/reopen/cancel cleanly', async () => {
    // Org B cannot publish Org A's event
    await request(app)
      .post(`/api/v1/events/${eventId}/publish`)
      .set('Origin', WEB_ORIGIN)
      .set('Cookie', orgBCookie)
      .send({})
      .expect(404);

    // Org A publishes event -> preserves slug and becomes publicly resolvable
    const pubRes = await request(app)
      .post(`/api/v1/events/${eventId}/publish`)
      .set('Origin', WEB_ORIGIN)
      .set('Cookie', orgACookie)
      .send({});
    expect(pubRes.status).toBe(200);
    expect(pubRes.body.data.event.status).toBe('PUBLISHED');
    expect(pubRes.body.data.event.slug).toBe(eventSlug);

    const publicRes = await request(app).get(`/api/v1/public/events/${eventSlug}`);
    expect(publicRes.status).toBe(200);
    expect(publicRes.body.data.event.slug).toBe(eventSlug);
    expect(publicRes.body.data.event.registrationStatus).toBe('OPEN');

    // Close registration keeps event PUBLISHED while registrationStatus becomes CLOSED
    const closeRes = await request(app)
      .post(`/api/v1/events/${eventId}/close-registration`)
      .set('Origin', WEB_ORIGIN)
      .set('Cookie', orgACookie);
    expect(closeRes.status).toBe(200);
    expect(closeRes.body.data.event.status).toBe('PUBLISHED');
    expect(closeRes.body.data.event.registrationStatus).toBe('CLOSED');

    const reopenRes = await request(app)
      .post(`/api/v1/events/${eventId}/reopen-registration`)
      .set('Origin', WEB_ORIGIN)
      .set('Cookie', orgACookie);
    expect(reopenRes.status).toBe(200);
    expect(reopenRes.body.data.event.registrationStatus).toBe('OPEN');

    // Unpublish hides event from public resolution while preserving slug
    const unpubRes = await request(app)
      .post(`/api/v1/events/${eventId}/unpublish`)
      .set('Origin', WEB_ORIGIN)
      .set('Cookie', orgACookie);
    expect(unpubRes.status).toBe(200);
    expect(unpubRes.body.data.event.status).toBe('DRAFT');
    expect(unpubRes.body.data.event.slug).toBe(eventSlug);

    await request(app).get(`/api/v1/public/events/${eventSlug}`).expect(404);

    // Cancel locks status to CANCELLED and registrationStatus to CLOSED
    const cancelRes = await request(app)
      .post(`/api/v1/events/${eventId}/cancel`)
      .set('Origin', WEB_ORIGIN)
      .set('Cookie', orgACookie);
    expect(cancelRes.status).toBe(200);
    expect(cancelRes.body.data.event.status).toBe('CANCELLED');
    expect(cancelRes.body.data.event.registrationStatus).toBe('CLOSED');

    await request(app).get(`/api/v1/public/events/${eventSlug}`).expect(404);
  });
});
