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

const orgAEmail = `phase2.events.a.${suffix}@example.com`;
const orgBEmail = `phase2.events.b.${suffix}@example.com`;
const password = 'StrongPassword#123';

function extractCookie(setCookie: string[] | string | undefined): string {
  const list = Array.isArray(setCookie) ? setCookie : setCookie ? [setCookie] : [];
  return (list.find((c) => c.startsWith(`${env.COOKIE_NAME}=`)) ?? '').split(';')[0] ?? '';
}

function validEventPayload(overrides: Record<string, unknown> = {}) {
  const startAt = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();
  const endAt = new Date(Date.now() + 48 * 60 * 60 * 1000).toISOString();
  return {
    title: `TechFest ${suffix}`,
    description: 'Full-stack developer summit with hands-on tracks.',
    category: 'Technology',
    mode: 'OFFLINE',
    venue: 'Main Auditorium, Bengaluru',
    startAt,
    endAt,
    timezone: 'Asia/Kolkata',
    organizerName: 'Event Team',
    contactEmail: 'events@example.com',
    contactPhone: '+91 9876543210',
    ...overrides,
  };
}

describe('Phase 2 Event CRUD & Tenant Isolation Tests', () => {
  let orgACookie = '';
  let orgBCookie = '';
  let orgAId = '';
  let orgBId = '';
  let eventAId = '';
  let eventBId = '';
  let regCleanupId = '';
  let ticketCleanupId = '';

  beforeAll(async () => {
    const resA = await request(app)
      .post('/api/v1/auth/organization/register')
      .set('Origin', WEB_ORIGIN)
      .send({ name: 'Events Org A', email: orgAEmail, phone: '+1 555-222-0001', password });
    orgAId = resA.body.data.organization.id;
    orgACookie = extractCookie(resA.headers['set-cookie']);

    const resB = await request(app)
      .post('/api/v1/auth/organization/register')
      .set('Origin', WEB_ORIGIN)
      .send({ name: 'Events Org B', email: orgBEmail, phone: '+1 555-222-0002', password });
    orgBId = resB.body.data.organization.id;
    orgBCookie = extractCookie(resB.headers['set-cookie']);
  });

  afterAll(async () => {
    if (regCleanupId) {
      await prisma.registration.deleteMany({ where: { id: regCleanupId } });
    }
    if (ticketCleanupId) {
      await prisma.ticketCategory.deleteMany({ where: { id: ticketCleanupId } });
    }
    await prisma.event.deleteMany({
      where: { organizationId: { in: [orgAId, orgBId].filter(Boolean) } },
    });
    await prisma.organization.deleteMany({
      where: { email: { in: [orgAEmail, orgBEmail] } },
    });
    await disconnectPrisma();
  });

  it('rejects invalid date ranges, missing offline venue, and client-supplied organizationId', async () => {
    const startAt = new Date(Date.now() + 48 * 60 * 60 * 1000).toISOString();
    const endAt = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();

    const badDates = await request(app)
      .post('/api/v1/events')
      .set('Origin', WEB_ORIGIN)
      .set('Cookie', orgACookie)
      .send(validEventPayload({ startAt, endAt }));
    expect(badDates.status).toBe(400);
    expect(badDates.body.error.code).toBe('VALIDATION_ERROR');

    const badVenue = await request(app)
      .post('/api/v1/events')
      .set('Origin', WEB_ORIGIN)
      .set('Cookie', orgACookie)
      .send(validEventPayload({ mode: 'HYBRID', venue: '' }));
    expect(badVenue.status).toBe(400);

    const injectedOrgId = await request(app)
      .post('/api/v1/events')
      .set('Origin', WEB_ORIGIN)
      .set('Cookie', orgACookie)
      .send(validEventPayload({ organizationId: orgBId }));
    expect(injectedOrgId.status).toBe(400);
  });

  it('creates events with collision-safe slugs and isolates listing/reading/updating/deleting across tenants', async () => {
    const createA = await request(app)
      .post('/api/v1/events')
      .set('Origin', WEB_ORIGIN)
      .set('Cookie', orgACookie)
      .send(validEventPayload({ title: `Shared Title ${suffix}` }));
    expect(createA.status).toBe(201);
    eventAId = createA.body.data.event.id;
    expect(createA.body.data.event.organizationId).toBe(orgAId);
    expect(createA.body.data.event.status).toBe('DRAFT');

    // Second event with identical title gets collision suffix -2
    const createB = await request(app)
      .post('/api/v1/events')
      .set('Origin', WEB_ORIGIN)
      .set('Cookie', orgBCookie)
      .send(validEventPayload({ title: `Shared Title ${suffix}` }));
    expect(createB.status).toBe(201);
    eventBId = createB.body.data.event.id;
    expect(createB.body.data.event.slug).toBe(`${createA.body.data.event.slug}-2`);

    // Org A listing excludes Org B event
    const listA = await request(app).get('/api/v1/events').set('Cookie', orgACookie);
    expect(listA.status).toBe(200);
    expect(listA.body.data.events.map((e: { id: string }) => e.id)).toEqual([eventAId]);

    // Org A cannot read, edit, or delete Org B event
    const readBAsA = await request(app)
      .get(`/api/v1/events/${eventBId}`)
      .set('Cookie', orgACookie);
    expect(readBAsA.status).toBe(404);

    const patchBAsA = await request(app)
      .patch(`/api/v1/events/${eventBId}`)
      .set('Origin', WEB_ORIGIN)
      .set('Cookie', orgACookie)
      .send({ title: 'Hijacked Title' });
    expect(patchBAsA.status).toBe(404);

    const deleteBAsA = await request(app)
      .delete(`/api/v1/events/${eventBId}`)
      .set('Origin', WEB_ORIGIN)
      .set('Cookie', orgACookie);
    expect(deleteBAsA.status).toBe(404);

    // Org A can update its own event while preserving slug
    const patchA = await request(app)
      .patch(`/api/v1/events/${eventAId}`)
      .set('Origin', WEB_ORIGIN)
      .set('Cookie', orgACookie)
      .send({ mode: 'ONLINE', venue: null });
    expect(patchA.status).toBe(200);
    expect(patchA.body.data.event.mode).toBe('ONLINE');
    expect(patchA.body.data.event.slug).toBe(createA.body.data.event.slug);

    // Partial update switching back to OFFLINE when venue is null must reject
    const badPatchMode = await request(app)
      .patch(`/api/v1/events/${eventAId}`)
      .set('Origin', WEB_ORIGIN)
      .set('Cookie', orgACookie)
      .send({ mode: 'OFFLINE' });
    expect(badPatchMode.status).toBe(400);
  });

  it('blocks deletion when registrations exist and allows safe deletion when empty', async () => {
    const ticket = await prisma.ticketCategory.create({
      data: { eventId: eventBId, name: 'General', capacity: 10, registeredCount: 1 },
    });
    ticketCleanupId = ticket.id;

    const reg = await prisma.registration.create({
      data: {
        eventId: eventBId,
        ticketCategoryId: ticket.id,
        registrationCode: `EV-${suffix.toUpperCase()}`,
        participantName: 'Registered Attendee',
        participantEmail: `attendee.${suffix}@example.com`,
      },
    });
    regCleanupId = reg.id;

    const blockedDelete = await request(app)
      .delete(`/api/v1/events/${eventBId}`)
      .set('Origin', WEB_ORIGIN)
      .set('Cookie', orgBCookie);
    expect(blockedDelete.status).toBe(409);
    expect(blockedDelete.body.error.code).toBe('EVENT_HAS_REGISTRATIONS');

    // Org A event has zero registrations -> safe delete succeeds
    const safeDelete = await request(app)
      .delete(`/api/v1/events/${eventAId}`)
      .set('Origin', WEB_ORIGIN)
      .set('Cookie', orgACookie);
    expect(safeDelete.status).toBe(200);
    expect(safeDelete.body.data.deleted).toBe(true);
  });
});
