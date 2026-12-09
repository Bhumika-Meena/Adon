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

const orgAEmail = `phase2.ticket.a.${suffix}@example.com`;
const orgBEmail = `phase2.ticket.b.${suffix}@example.com`;
const password = 'StrongPassword#123';

function extractCookie(setCookie: string[] | string | undefined): string {
  const list = Array.isArray(setCookie) ? setCookie : setCookie ? [setCookie] : [];
  return (list.find((c) => c.startsWith(`${env.COOKIE_NAME}=`)) ?? '').split(';')[0] ?? '';
}

describe('Phase 2 Ticket Categories & Capacity Integration Tests', () => {
  let orgACookie = '';
  let orgBCookie = '';
  let orgAId = '';
  let orgBId = '';
  let eventAId = '';
  let eventBId = '';
  let regCleanupId = '';

  beforeAll(async () => {
    const resA = await request(app)
      .post('/api/v1/auth/organization/register')
      .set('Origin', WEB_ORIGIN)
      .send({ name: 'Tickets Org A', email: orgAEmail, phone: '+1 555-444-0001', password });
    orgAId = resA.body.data.organization.id;
    orgACookie = extractCookie(resA.headers['set-cookie']);

    const resB = await request(app)
      .post('/api/v1/auth/organization/register')
      .set('Origin', WEB_ORIGIN)
      .send({ name: 'Tickets Org B', email: orgBEmail, phone: '+1 555-444-0002', password });
    orgBId = resB.body.data.organization.id;
    orgBCookie = extractCookie(resB.headers['set-cookie']);

    const startAt = new Date(Date.now() + 86400000).toISOString();
    const endAt = new Date(Date.now() + 2 * 86400000).toISOString();

    const evA = await request(app)
      .post('/api/v1/events')
      .set('Origin', WEB_ORIGIN)
      .set('Cookie', orgACookie)
      .send({
        title: `Ticket Event A ${suffix}`,
        description: 'Event A description for ticket testing.',
        category: 'Workshop',
        mode: 'ONLINE',
        startAt,
        endAt,
        timezone: 'UTC',
        organizerName: 'Tickets Org A',
        contactEmail: orgAEmail,
      });
    eventAId = evA.body.data.event.id;

    const evB = await request(app)
      .post('/api/v1/events')
      .set('Origin', WEB_ORIGIN)
      .set('Cookie', orgBCookie)
      .send({
        title: `Ticket Event B ${suffix}`,
        description: 'Event B description for ticket testing.',
        category: 'Workshop',
        mode: 'ONLINE',
        startAt,
        endAt,
        timezone: 'UTC',
        organizerName: 'Tickets Org B',
        contactEmail: orgBEmail,
      });
    eventBId = evB.body.data.event.id;
  });

  afterAll(async () => {
    if (regCleanupId) {
      await prisma.registration.deleteMany({ where: { id: regCleanupId } });
    }
    await prisma.event.deleteMany({
      where: { organizationId: { in: [orgAId, orgBId].filter(Boolean) } },
    });
    await prisma.organization.deleteMany({
      where: { email: { in: [orgAEmail, orgBEmail] } },
    });
    await disconnectPrisma();
  });

  it('rejects negative/zero capacity, invalid windows, and duplicate ticket names', async () => {
    const negCap = await request(app)
      .post(`/api/v1/events/${eventAId}/tickets`)
      .set('Origin', WEB_ORIGIN)
      .set('Cookie', orgACookie)
      .send({ name: 'General', capacity: -5 });
    expect(negCap.status).toBe(400);

    const zeroCap = await request(app)
      .post(`/api/v1/events/${eventAId}/tickets`)
      .set('Origin', WEB_ORIGIN)
      .set('Cookie', orgACookie)
      .send({ name: 'General', capacity: 0 });
    expect(zeroCap.status).toBe(400);

    const badWindow = await request(app)
      .post(`/api/v1/events/${eventAId}/tickets`)
      .set('Origin', WEB_ORIGIN)
      .set('Cookie', orgACookie)
      .send({
        name: 'Early Bird',
        capacity: 20,
        registrationStartAt: new Date(Date.now() + 500000).toISOString(),
        registrationEndAt: new Date(Date.now() + 100000).toISOString(),
      });
    expect(badWindow.status).toBe(400);

    const created = await request(app)
      .post(`/api/v1/events/${eventAId}/tickets`)
      .set('Origin', WEB_ORIGIN)
      .set('Cookie', orgACookie)
      .send({ name: 'General', description: 'Standard free pass', capacity: 25 });
    expect(created.status).toBe(201);
    expect(created.body.data.ticket.remainingSeats).toBe(25);
    expect(created.body.data.ticket.registeredCount).toBe(0);

    const dupName = await request(app)
      .post(`/api/v1/events/${eventAId}/tickets`)
      .set('Origin', WEB_ORIGIN)
      .set('Cookie', orgACookie)
      .send({ name: 'General', capacity: 10 });
    expect(dupName.status).toBe(409);
    expect(dupName.body.error.code).toBe('TICKET_NAME_EXISTS');
  });

  it('prevents cross-tenant ticket access and blocks capacity reduction or deletion below registrations', async () => {
    const createB = await request(app)
      .post(`/api/v1/events/${eventBId}/tickets`)
      .set('Origin', WEB_ORIGIN)
      .set('Cookie', orgBCookie)
      .send({ name: 'VIP', capacity: 5 });
    expect(createB.status).toBe(201);
    const ticketBId = createB.body.data.ticket.id;

    // Org A cannot list, create, update, or delete Org B tickets
    await request(app)
      .get(`/api/v1/events/${eventBId}/tickets`)
      .set('Cookie', orgACookie)
      .expect(404);

    await request(app)
      .post(`/api/v1/events/${eventBId}/tickets`)
      .set('Origin', WEB_ORIGIN)
      .set('Cookie', orgACookie)
      .send({ name: 'Injected', capacity: 10 })
      .expect(404);

    await request(app)
      .patch(`/api/v1/events/${eventBId}/tickets/${ticketBId}`)
      .set('Origin', WEB_ORIGIN)
      .set('Cookie', orgACookie)
      .send({ capacity: 100 })
      .expect(404);

    await request(app)
      .delete(`/api/v1/events/${eventBId}/tickets/${ticketBId}`)
      .set('Origin', WEB_ORIGIN)
      .set('Cookie', orgACookie)
      .expect(404);

    // Simulate 3 registrations on ticketB
    await prisma.ticketCategory.update({
      where: { id: ticketBId },
      data: { registeredCount: 3 },
    });
    const reg = await prisma.registration.create({
      data: {
        eventId: eventBId,
        ticketCategoryId: ticketBId,
        registrationCode: `TK-${suffix.toUpperCase()}`,
        participantName: 'Ticket Holder',
        participantEmail: `holder.${suffix}@example.com`,
      },
    });
    regCleanupId = reg.id;

    const shrinkFail = await request(app)
      .patch(`/api/v1/events/${eventBId}/tickets/${ticketBId}`)
      .set('Origin', WEB_ORIGIN)
      .set('Cookie', orgBCookie)
      .send({ capacity: 2 });
    expect(shrinkFail.status).toBe(409);
    expect(shrinkFail.body.error.code).toBe('CAPACITY_BELOW_REGISTRATIONS');

    const shrinkExact = await request(app)
      .patch(`/api/v1/events/${eventBId}/tickets/${ticketBId}`)
      .set('Origin', WEB_ORIGIN)
      .set('Cookie', orgBCookie)
      .send({ capacity: 3 });
    expect(shrinkExact.status).toBe(200);
    expect(shrinkExact.body.data.ticket.remainingSeats).toBe(0);

    const deleteWithRegs = await request(app)
      .delete(`/api/v1/events/${eventBId}/tickets/${ticketBId}`)
      .set('Origin', WEB_ORIGIN)
      .set('Cookie', orgBCookie);
    expect(deleteWithRegs.status).toBe(409);
    expect(deleteWithRegs.body.error.code).toBe('TICKET_HAS_REGISTRATIONS');
  });
});
