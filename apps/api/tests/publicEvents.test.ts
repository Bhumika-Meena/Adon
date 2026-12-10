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

const orgEmail = `phase4.pub.${suffix}@example.com`;
const password = 'StrongPassword#123';

function extractCookie(setCookie: string[] | string | undefined): string {
  const list = Array.isArray(setCookie) ? setCookie : setCookie ? [setCookie] : [];
  return (list.find((c) => c.startsWith(`${env.COOKIE_NAME}=`)) ?? '').split(';')[0] ?? '';
}

describe('Phase 4 Public Event Visibility & Projection Tests', () => {
  let orgCookie = '';
  let orgId = '';
  let eventId = '';
  let eventSlug = '';

  beforeAll(async () => {
    const reg = await request(app)
      .post('/api/v1/auth/organization/register')
      .set('Origin', WEB_ORIGIN)
      .send({ name: 'Public Showcase Org', email: orgEmail, phone: '+1 555-100-0001', password });
    orgId = reg.body.data.organization.id;
    orgCookie = extractCookie(reg.headers['set-cookie']);

    const ev = await request(app)
      .post('/api/v1/events')
      .set('Origin', WEB_ORIGIN)
      .set('Cookie', orgCookie)
      .send({
        title: `Public Expo ${suffix}`,
        description: 'Public event visibility and projection verification.',
        category: 'Expo',
        mode: 'OFFLINE',
        venue: 'City Hall',
        startAt: new Date(Date.now() + 86400000).toISOString(),
        endAt: new Date(Date.now() + 2 * 86400000).toISOString(),
        timezone: 'UTC',
        organizerName: 'Public Showcase Org',
        contactEmail: orgEmail,
      });
    eventId = ev.body.data.event.id;
    eventSlug = ev.body.data.event.slug;

    await request(app)
      .post(`/api/v1/events/${eventId}/tickets`)
      .set('Origin', WEB_ORIGIN)
      .set('Cookie', orgCookie)
      .send({ name: 'General', description: 'Free pass', capacity: 25 });

    await request(app)
      .put(`/api/v1/events/${eventId}/landing-page`)
      .set('Origin', WEB_ORIGIN)
      .set('Cookie', orgCookie)
      .send({
        templateKey: 'classic',
        theme: { primaryColor: '#1d4ed8', fontFamily: 'sans', appearance: 'light' },
        sections: [
          { type: 'HERO', position: 0, isVisible: true, content: { heading: 'Expo Hero', highlights: [] } },
          { type: 'FAQ', position: 1, isVisible: false, content: { heading: 'Secret FAQ', items: [{ question: 'Q', answer: 'A' }] } },
        ],
      });

    await request(app)
      .put(`/api/v1/events/${eventId}/registration-form`)
      .set('Origin', WEB_ORIGIN)
      .set('Cookie', orgCookie)
      .send({
        fields: [
          { key: 'full_name', label: 'Full Name', type: 'SHORT_TEXT', required: true, position: 0 },
          { key: 'email', label: 'Email', type: 'EMAIL', required: true, position: 1 },
        ],
      });
  });

  afterAll(async () => {
    await prisma.event.deleteMany({ where: { organizationId: orgId } });
    await prisma.organization.deleteMany({ where: { email: orgEmail } });
    await disconnectPrisma();
  });

  it('hides draft, cancelled, taken-down, and inactive-organization events while exposing safe published data', async () => {
    // Draft event is not publicly accessible
    await request(app).get(`/api/v1/public/events/${eventSlug}`).expect(404);

    // Publish event -> publicly accessible with safe fields only
    await request(app)
      .post(`/api/v1/events/${eventId}/publish`)
      .set('Origin', WEB_ORIGIN)
      .set('Cookie', orgCookie)
      .send({})
      .expect(200);

    const pubRes = await request(app).get(`/api/v1/public/events/${eventSlug}`);
    expect(pubRes.status).toBe(200);
    const ev = pubRes.body.data.event;

    expect(ev.slug).toBe(eventSlug);
    expect(ev.registrationState).toBe('OPEN');
    expect(ev.organization).toEqual({ name: 'Public Showcase Org', logoUrl: null });
    expect(ev.organization.id).toBeUndefined();
    expect(ev.organization.passwordHash).toBeUndefined();
    expect(ev.landingPage.sections.map((s: { type: string }) => s.type)).toEqual(['HERO']);
    expect(ev.registrationFields.map((f: { key: string }) => f.key)).toEqual(['full_name', 'email']);
    expect(ev.ticketCategories[0]).toMatchObject({
      name: 'General',
      remainingSeats: 25,
      availabilityState: 'AVAILABLE',
    });
    expect(ev.ticketCategories[0].capacity).toBeUndefined();
    expect(ev.ticketCategories[0].registeredCount).toBeUndefined();

    // Taken-down event is hidden
    await prisma.event.update({
      where: { id: eventId },
      data: { takenDownAt: new Date(), takenDownReason: 'Policy test' },
    });
    await request(app).get(`/api/v1/public/events/${eventSlug}`).expect(404);

    // Restore takedown, deactivate organization -> hidden
    await prisma.event.update({
      where: { id: eventId },
      data: { takenDownAt: null, takenDownReason: null },
    });
    await prisma.organization.update({
      where: { id: orgId },
      data: { status: 'INACTIVE' },
    });
    await request(app).get(`/api/v1/public/events/${eventSlug}`).expect(404);

    // Reactivate org and cancel event -> hidden
    await prisma.organization.update({
      where: { id: orgId },
      data: { status: 'ACTIVE' },
    });
    await request(app)
      .post(`/api/v1/events/${eventId}/cancel`)
      .set('Origin', WEB_ORIGIN)
      .set('Cookie', orgCookie)
      .expect(200);
    await request(app).get(`/api/v1/public/events/${eventSlug}`).expect(404);
  });
});
