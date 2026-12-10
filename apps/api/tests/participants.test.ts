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

const orgAEmail = `phase5.part.a.${suffix}@example.com`;
const orgBEmail = `phase5.part.b.${suffix}@example.com`;
const password = 'StrongPassword#123';

function extractCookie(setCookie: string[] | string | undefined): string {
  const list = Array.isArray(setCookie) ? setCookie : setCookie ? [setCookie] : [];
  return (list.find((c) => c.startsWith(`${env.COOKIE_NAME}=`)) ?? '').split(';')[0] ?? '';
}

describe('Phase 5 Participant Management & Safe CSV Export Tests', () => {
  let orgACookie = '';
  let orgBCookie = '';
  let orgAId = '';
  let orgBId = '';
  let eventAId = '';
  let otherEventAId = '';
  let ticketGeneralId = '';
  let ticketVipId = '';
  let otherTicketId = '';
  let reg1Id = '';
  let reg2Id = '';
  let reg3Id = '';
  let otherEventRegId = '';

  const olderTimestamp = new Date('2026-01-10T10:00:00.000Z');
  const middleTimestamp = new Date('2026-02-15T12:00:00.000Z');
  const newestTimestamp = new Date('2026-03-20T15:30:00.000Z');

  beforeAll(async () => {
    const regA = await request(app)
      .post('/api/v1/auth/organization/register')
      .set('Origin', WEB_ORIGIN)
      .send({ name: 'Part Org A', email: orgAEmail, phone: '+1 555-201-0001', password });
    orgAId = regA.body.data.organization.id;
    orgACookie = extractCookie(regA.headers['set-cookie']);

    const regB = await request(app)
      .post('/api/v1/auth/organization/register')
      .set('Origin', WEB_ORIGIN)
      .send({ name: 'Part Org B', email: orgBEmail, phone: '+1 555-201-0002', password });
    orgBId = regB.body.data.organization.id;
    orgBCookie = extractCookie(regB.headers['set-cookie']);

    const startAt = new Date(Date.now() + 86400000).toISOString();
    const endAt = new Date(Date.now() + 2 * 86400000).toISOString();

    const evA = await request(app)
      .post('/api/v1/events')
      .set('Origin', WEB_ORIGIN)
      .set('Cookie', orgACookie)
      .send({
        title: `Participant Summit ${suffix}`,
        description: 'Event for testing participant search, pagination, and CSV export.',
        category: 'Conference',
        mode: 'ONLINE',
        startAt,
        endAt,
        timezone: 'UTC',
        organizerName: 'Part Org A',
        contactEmail: orgAEmail,
      });
    eventAId = evA.body.data.event.id;

    const otherEv = await request(app)
      .post('/api/v1/events')
      .set('Origin', WEB_ORIGIN)
      .set('Cookie', orgACookie)
      .send({
        title: `Other Summit ${suffix}`,
        description: 'Separate event owned by Org A for cross-event isolation checks.',
        category: 'Meetup',
        mode: 'ONLINE',
        startAt,
        endAt,
        timezone: 'UTC',
        organizerName: 'Part Org A',
        contactEmail: orgAEmail,
      });
    otherEventAId = otherEv.body.data.event.id;

    const tkGen = await request(app)
      .post(`/api/v1/events/${eventAId}/tickets`)
      .set('Origin', WEB_ORIGIN)
      .set('Cookie', orgACookie)
      .send({ name: 'General', capacity: 20 });
    ticketGeneralId = tkGen.body.data.ticket.id;

    const tkVip = await request(app)
      .post(`/api/v1/events/${eventAId}/tickets`)
      .set('Origin', WEB_ORIGIN)
      .set('Cookie', orgACookie)
      .send({ name: 'VIP', capacity: 10 });
    ticketVipId = tkVip.body.data.ticket.id;

    const tkOther = await request(app)
      .post(`/api/v1/events/${otherEventAId}/tickets`)
      .set('Origin', WEB_ORIGIN)
      .set('Cookie', orgACookie)
      .send({ name: 'Standard', capacity: 10 });
    otherTicketId = tkOther.body.data.ticket.id;

    const formRes = await request(app)
      .put(`/api/v1/events/${eventAId}/registration-form`)
      .set('Origin', WEB_ORIGIN)
      .set('Cookie', orgACookie)
      .send({
        fields: [
          { key: 'company', label: 'Company Name', type: 'SHORT_TEXT', required: false, position: 0 },
          {
            key: 'dietary',
            label: 'Dietary Note',
            type: 'LONG_TEXT',
            required: false,
            position: 1,
          },
        ],
      });
    const companyFieldId = formRes.body.data.fields[0].id as string;
    const dietaryFieldId = formRes.body.data.fields[1].id as string;

    // Seed isolated registrations with distinct timestamps & CSV edge-case payloads
    const r1 = await prisma.registration.create({
      data: {
        eventId: eventAId,
        ticketCategoryId: ticketGeneralId,
        registrationCode: `EVT-${suffix.toUpperCase()}01`,
        participantName: 'Alice Anderson',
        participantEmail: `alice.${suffix}@example.com`,
        participantPhone: '+1-555-111-2222',
        status: 'CONFIRMED',
        emailDeliveryStatus: 'SENT',
        createdAt: olderTimestamp,
        answers: {
          create: [
            { registrationFieldId: companyFieldId, valueJson: 'Acme, "Corp"' },
            { registrationFieldId: dietaryFieldId, valueJson: 'Line 1\nLine 2' },
          ],
        },
      },
    });
    reg1Id = r1.id;

    const r2 = await prisma.registration.create({
      data: {
        eventId: eventAId,
        ticketCategoryId: ticketVipId,
        registrationCode: `EVT-${suffix.toUpperCase()}02`,
        participantName: '=SUM(A1:A2)',
        participantEmail: `bob.${suffix}@example.com`,
        participantPhone: '+1-555-333-4444',
        status: 'CONFIRMED',
        emailDeliveryStatus: 'PENDING',
        createdAt: middleTimestamp,
        answers: {
          create: [
            { registrationFieldId: companyFieldId, valueJson: '+cmd|calc' },
            { registrationFieldId: dietaryFieldId, valueJson: '@IMPORTXML' },
          ],
        },
      },
    });
    reg2Id = r2.id;

    const r3 = await prisma.registration.create({
      data: {
        eventId: eventAId,
        ticketCategoryId: ticketGeneralId,
        registrationCode: `EVT-${suffix.toUpperCase()}03`,
        participantName: 'Charlie Chen',
        participantEmail: `charlie.${suffix}@example.com`,
        participantPhone: '+1-555-999-8888',
        status: 'CONFIRMED',
        emailDeliveryStatus: 'FAILED',
        createdAt: newestTimestamp,
        answers: {
          create: [{ registrationFieldId: companyFieldId, valueJson: '-1+1' }],
        },
      },
    });
    reg3Id = r3.id;

    const rOther = await prisma.registration.create({
      data: {
        eventId: otherEventAId,
        ticketCategoryId: otherTicketId,
        registrationCode: `EVT-${suffix.toUpperCase()}99`,
        participantName: 'Other Event Attendee',
        participantEmail: `other.${suffix}@example.com`,
        status: 'CONFIRMED',
        emailDeliveryStatus: 'SENT',
      },
    });
    otherEventRegId = rOther.id;
  }, 30000);

  afterAll(async () => {
    await prisma.registration.deleteMany({
      where: { event: { organization: { email: { in: [orgAEmail, orgBEmail] } } } },
    });
    await prisma.event.deleteMany({
      where: { organization: { email: { in: [orgAEmail, orgBEmail] } } },
    });
    await prisma.organization.deleteMany({ where: { email: { in: [orgAEmail, orgBEmail] } } });
    await disconnectPrisma();
  }, 30000);

  it('rejects cross-tenant and cross-event participant access cleanly', async () => {
    await request(app).get(`/api/v1/events/${eventAId}/registrations`).expect(401);

    await request(app)
      .get(`/api/v1/events/${eventAId}/registrations`)
      .set('Cookie', orgBCookie)
      .expect(404);

    await request(app)
      .get(`/api/v1/events/${eventAId}/registrations/${reg1Id}`)
      .set('Cookie', orgBCookie)
      .expect(404);

    await request(app)
      .get(`/api/v1/events/${eventAId}/registrations/export`)
      .set('Cookie', orgBCookie)
      .expect(404);

    // Registration from another event owned by the SAME organization must still be rejected
    await request(app)
      .get(`/api/v1/events/${eventAId}/registrations/${otherEventRegId}`)
      .set('Cookie', orgACookie)
      .expect(404);
  });

  it('supports search, ticket filtering, date filtering, pagination, and ordered detail answers', async () => {
    // Reject invalid reversed date range
    await request(app)
      .get(`/api/v1/events/${eventAId}/registrations?dateFrom=2026-03-01&dateTo=2026-02-01`)
      .set('Cookie', orgACookie)
      .expect(400);

    // Default newest-first pagination (limit 2)
    const page1 = await request(app)
      .get(`/api/v1/events/${eventAId}/registrations?page=1&limit=2`)
      .set('Cookie', orgACookie)
      .expect(200);

    expect(page1.body.data.pagination).toEqual({
      page: 1,
      limit: 2,
      total: 3,
      totalPages: 2,
    });
    expect(page1.body.data.participants.map((p: { id: string }) => p.id)).toEqual([reg3Id, reg2Id]);
    expect(page1.body.data.participants[0].answers).toBeUndefined();

    const page2 = await request(app)
      .get(`/api/v1/events/${eventAId}/registrations?page=2&limit=2`)
      .set('Cookie', orgACookie)
      .expect(200);
    expect(page2.body.data.participants.map((p: { id: string }) => p.id)).toEqual([reg1Id]);

    // Search by name
    const byName = await request(app)
      .get(`/api/v1/events/${eventAId}/registrations?search=charlie`)
      .set('Cookie', orgACookie)
      .expect(200);
    expect(byName.body.data.participants.map((p: { id: string }) => p.id)).toEqual([reg3Id]);

    // Search by email
    const byEmail = await request(app)
      .get(`/api/v1/events/${eventAId}/registrations?search=bob.${suffix}`)
      .set('Cookie', orgACookie)
      .expect(200);
    expect(byEmail.body.data.participants.map((p: { id: string }) => p.id)).toEqual([reg2Id]);

    // Search by phone
    const byPhone = await request(app)
      .get(`/api/v1/events/${eventAId}/registrations?search=111-2222`)
      .set('Cookie', orgACookie)
      .expect(200);
    expect(byPhone.body.data.participants.map((p: { id: string }) => p.id)).toEqual([reg1Id]);

    // Ticket category filter
    const vipOnly = await request(app)
      .get(`/api/v1/events/${eventAId}/registrations?ticketCategoryId=${ticketVipId}`)
      .set('Cookie', orgACookie)
      .expect(200);
    expect(vipOnly.body.data.participants.map((p: { id: string }) => p.id)).toEqual([reg2Id]);

    // Date range filter
    const febOnly = await request(app)
      .get(`/api/v1/events/${eventAId}/registrations?dateFrom=2026-02-01&dateTo=2026-02-28`)
      .set('Cookie', orgACookie)
      .expect(200);
    expect(febOnly.body.data.participants.map((p: { id: string }) => p.id)).toEqual([reg2Id]);

    // Detail endpoint includes dynamic answers with labels
    const detailRes = await request(app)
      .get(`/api/v1/events/${eventAId}/registrations/${reg1Id}`)
      .set('Cookie', orgACookie)
      .expect(200);
    expect(detailRes.body.data.participant.participantName).toBe('Alice Anderson');
    expect(detailRes.body.data.participant.ticketCategory.name).toBe('General');
    expect(
      detailRes.body.data.participant.answers.map((a: { label: string; value: string }) => ({
        label: a.label,
        value: a.value,
      }))
    ).toEqual([
      { label: 'Company Name', value: 'Acme, "Corp"' },
      { label: 'Dietary Note', value: 'Line 1\nLine 2' },
    ]);
  });

  it('exports filtered CSV with RFC-4180 quoting and formula-injection neutralization', async () => {
    // Unfiltered export contains headers + all 3 records from eventAId, never otherEventRegId
    const fullCsvRes = await request(app)
      .get(`/api/v1/events/${eventAId}/registrations/export`)
      .set('Cookie', orgACookie)
      .expect(200);

    expect(fullCsvRes.headers['content-type']).toContain('text/csv');
    expect(fullCsvRes.headers['content-disposition']).toContain('attachment; filename="participants-');

    const csvText = fullCsvRes.text;
    expect(csvText).toContain('Registration Code');
    expect(csvText).toContain('Company Name (company)');
    expect(csvText).toContain('Alice Anderson');
    expect(csvText).toContain('Charlie Chen');
    expect(csvText).not.toContain('Other Event Attendee');

    // Formula neutralization assertions
    expect(csvText).toContain('"\'=SUM(A1:A2)"');
    expect(csvText).toContain('"\'+cmd|calc"');
    expect(csvText).toContain('"\'@IMPORTXML"');
    expect(csvText).toContain('"\'-1+1"');

    // Commas, embedded double quotes, and embedded newlines properly quoted
    expect(csvText).toContain('"Acme, ""Corp"""');
    expect(csvText).toContain('"Line 1\nLine 2"');

    // Filtered export matches list filters (VIP ticket only -> only Bob, excludes Alice & Charlie)
    const filteredCsvRes = await request(app)
      .get(`/api/v1/events/${eventAId}/registrations/export?ticketCategoryId=${ticketVipId}`)
      .set('Cookie', orgACookie)
      .expect(200);

    expect(filteredCsvRes.text).toContain('bob.');
    expect(filteredCsvRes.text).not.toContain('Alice Anderson');
    expect(filteredCsvRes.text).not.toContain('Charlie Chen');
  });
});
