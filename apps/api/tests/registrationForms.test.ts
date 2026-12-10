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

const orgAEmail = `phase3.form.a.${suffix}@example.com`;
const orgBEmail = `phase3.form.b.${suffix}@example.com`;
const password = 'StrongPassword#123';

function extractCookie(setCookie: string[] | string | undefined): string {
  const list = Array.isArray(setCookie) ? setCookie : setCookie ? [setCookie] : [];
  return (list.find((c) => c.startsWith(`${env.COOKIE_NAME}=`)) ?? '').split(';')[0] ?? '';
}

describe('Phase 3 Dynamic Registration Form API Integration Tests', () => {
  let orgACookie = '';
  let orgBCookie = '';
  let orgAId = '';
  let orgBId = '';
  let eventAId = '';
  let eventASlug = '';
  let eventBId = '';
  let ticketCleanupId = '';
  let regCleanupId = '';

  beforeAll(async () => {
    const resA = await request(app)
      .post('/api/v1/auth/organization/register')
      .set('Origin', WEB_ORIGIN)
      .send({ name: 'Form Org A', email: orgAEmail, phone: '+1 555-999-0001', password });
    orgAId = resA.body.data.organization.id;
    orgACookie = extractCookie(resA.headers['set-cookie']);

    const resB = await request(app)
      .post('/api/v1/auth/organization/register')
      .set('Origin', WEB_ORIGIN)
      .send({ name: 'Form Org B', email: orgBEmail, phone: '+1 555-999-0002', password });
    orgBId = resB.body.data.organization.id;
    orgBCookie = extractCookie(resB.headers['set-cookie']);

    const startAt = new Date(Date.now() + 86400000).toISOString();
    const endAt = new Date(Date.now() + 2 * 86400000).toISOString();

    const evA = await request(app)
      .post('/api/v1/events')
      .set('Origin', WEB_ORIGIN)
      .set('Cookie', orgACookie)
      .send({
        title: `Form Event A ${suffix}`,
        description: 'Event A description for dynamic form builder.',
        category: 'Workshop',
        mode: 'ONLINE',
        startAt,
        endAt,
        timezone: 'UTC',
        organizerName: 'Form Org A',
        contactEmail: orgAEmail,
      });
    eventAId = evA.body.data.event.id;
    eventASlug = evA.body.data.event.slug;

    const evB = await request(app)
      .post('/api/v1/events')
      .set('Origin', WEB_ORIGIN)
      .set('Cookie', orgBCookie)
      .send({
        title: `Form Event B ${suffix}`,
        description: 'Event B description for dynamic form builder.',
        category: 'Workshop',
        mode: 'ONLINE',
        startAt,
        endAt,
        timezone: 'UTC',
        organizerName: 'Form Org B',
        contactEmail: orgBEmail,
      });
    eventBId = evB.body.data.event.id;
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

  it('prevents cross-tenant access to registration form schema', async () => {
    await request(app)
      .get(`/api/v1/events/${eventBId}/registration-form`)
      .set('Cookie', orgACookie)
      .expect(404);

    await request(app)
      .put(`/api/v1/events/${eventBId}/registration-form`)
      .set('Origin', WEB_ORIGIN)
      .set('Cookie', orgACookie)
      .send({ fields: [] })
      .expect(404);
  });

  it('rejects duplicate keys, invalid choice options, and unsupported field types', async () => {
    await request(app)
      .put(`/api/v1/events/${eventAId}/registration-form`)
      .set('Origin', WEB_ORIGIN)
      .set('Cookie', orgACookie)
      .send({
        fields: [
          { key: 'college', label: 'College', type: 'SHORT_TEXT', required: true, position: 0 },
          { key: 'college', label: 'College Duplicate', type: 'SHORT_TEXT', required: false, position: 1 },
        ],
      })
      .expect(400);

    await request(app)
      .put(`/api/v1/events/${eventAId}/registration-form`)
      .set('Origin', WEB_ORIGIN)
      .set('Cookie', orgACookie)
      .send({
        fields: [
          { key: 'track', label: 'Track', type: 'DROPDOWN', required: true, position: 0, options: [] },
        ],
      })
      .expect(400);

    await request(app)
      .put(`/api/v1/events/${eventAId}/registration-form`)
      .set('Origin', WEB_ORIGIN)
      .set('Cookie', orgACookie)
      .send({
        fields: [{ key: 'id_card', label: 'Upload ID', type: 'FILE', required: true, position: 0 }],
      })
      .expect(400);
  });

  it('persists, reorders, removes fields, exposes active fields on public event, and preserves historical answers', async () => {
    const save1 = await request(app)
      .put(`/api/v1/events/${eventAId}/registration-form`)
      .set('Origin', WEB_ORIGIN)
      .set('Cookie', orgACookie)
      .send({
        fields: [
          { key: 'full_name', label: 'Full Name', type: 'SHORT_TEXT', required: true, position: 0 },
          { key: 'email', label: 'Email Address', type: 'EMAIL', required: true, position: 1 },
          {
            key: 'year_of_study',
            label: 'Year of Study',
            type: 'DROPDOWN',
            required: false,
            position: 2,
            options: ['1st Year', '2nd Year', '3rd Year', '4th Year'],
          },
        ],
      });
    expect(save1.status).toBe(200);
    expect(save1.body.data.fields.map((f: { key: string }) => f.key)).toEqual([
      'full_name',
      'email',
      'year_of_study',
    ]);

    // Reorder and remove 'year_of_study' (has 0 answers yet -> deleted)
    const save2 = await request(app)
      .put(`/api/v1/events/${eventAId}/registration-form`)
      .set('Origin', WEB_ORIGIN)
      .set('Cookie', orgACookie)
      .send({
        fields: [
          { key: 'email', label: 'Email Address', type: 'EMAIL', required: true, position: 0 },
          { key: 'full_name', label: 'Full Name', type: 'SHORT_TEXT', required: true, position: 1 },
        ],
      });
    expect(save2.status).toBe(200);
    expect(save2.body.data.fields.map((f: { key: string }) => f.key)).toEqual([
      'email',
      'full_name',
    ]);

    const reload = await request(app)
      .get(`/api/v1/events/${eventAId}/registration-form`)
      .set('Cookie', orgACookie);
    expect(reload.status).toBe(200);
    expect(reload.body.data.fields.map((f: { key: string }) => f.key)).toEqual([
      'email',
      'full_name',
    ]);

    // Publish event -> public endpoint returns ordered active registrationFields
    await request(app)
      .post(`/api/v1/events/${eventAId}/publish`)
      .set('Origin', WEB_ORIGIN)
      .set('Cookie', orgACookie)
      .send({})
      .expect(200);

    const publicRes = await request(app).get(`/api/v1/public/events/${eventASlug}`);
    expect(publicRes.status).toBe(200);
    expect(
      publicRes.body.data.event.registrationFields.map((f: { key: string }) => f.key)
    ).toEqual(['email', 'full_name']);

    // Simulate an existing RegistrationAnswer referencing full_name -> removing full_name soft-archives it instead of failing FK
    const fullNameField = reload.body.data.fields.find((f: { key: string }) => f.key === 'full_name');
    const ticket = await prisma.ticketCategory.create({
      data: { eventId: eventAId, name: 'General', capacity: 20, registeredCount: 1 },
    });
    ticketCleanupId = ticket.id;

    const reg = await prisma.registration.create({
      data: {
        eventId: eventAId,
        ticketCategoryId: ticket.id,
        registrationCode: `FM-${suffix.toUpperCase()}`,
        participantName: 'Form Visitor',
        participantEmail: `visitor.${suffix}@example.com`,
        answers: {
          create: {
            registrationFieldId: fullNameField.id,
            valueJson: 'Form Visitor',
          },
        },
      },
    });
    regCleanupId = reg.id;

    const removeWithAnswer = await request(app)
      .put(`/api/v1/events/${eventAId}/registration-form`)
      .set('Origin', WEB_ORIGIN)
      .set('Cookie', orgACookie)
      .send({
        fields: [{ key: 'email', label: 'Email Address', type: 'EMAIL', required: true, position: 0 }],
      });
    expect(removeWithAnswer.status).toBe(200);
    expect(removeWithAnswer.body.data.fields.map((f: { key: string }) => f.key)).toEqual(['email']);

    // Verify historical answer & field row remain intact in PostgreSQL with isActive = false
    const archivedField = await prisma.registrationField.findUnique({
      where: { id: fullNameField.id },
    });
    expect(archivedField?.isActive).toBe(false);
    const answerCount = await prisma.registrationAnswer.count({
      where: { registrationFieldId: fullNameField.id },
    });
    expect(answerCount).toBe(1);
  });
});
