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

const orgAEmail = `phase3.lp.a.${suffix}@example.com`;
const orgBEmail = `phase3.lp.b.${suffix}@example.com`;
const password = 'StrongPassword#123';

function extractCookie(setCookie: string[] | string | undefined): string {
  const list = Array.isArray(setCookie) ? setCookie : setCookie ? [setCookie] : [];
  return (list.find((c) => c.startsWith(`${env.COOKIE_NAME}=`)) ?? '').split(';')[0] ?? '';
}

describe('Phase 3 Landing Page Builder API Integration Tests', () => {
  let orgACookie = '';
  let orgBCookie = '';
  let orgAId = '';
  let orgBId = '';
  let eventAId = '';
  let eventASlug = '';
  let eventBId = '';

  beforeAll(async () => {
    const resA = await request(app)
      .post('/api/v1/auth/organization/register')
      .set('Origin', WEB_ORIGIN)
      .send({ name: 'LP Org A', email: orgAEmail, phone: '+1 555-888-0001', password });
    orgAId = resA.body.data.organization.id;
    orgACookie = extractCookie(resA.headers['set-cookie']);

    const resB = await request(app)
      .post('/api/v1/auth/organization/register')
      .set('Origin', WEB_ORIGIN)
      .send({ name: 'LP Org B', email: orgBEmail, phone: '+1 555-888-0002', password });
    orgBId = resB.body.data.organization.id;
    orgBCookie = extractCookie(resB.headers['set-cookie']);

    const startAt = new Date(Date.now() + 86400000).toISOString();
    const endAt = new Date(Date.now() + 2 * 86400000).toISOString();

    const evA = await request(app)
      .post('/api/v1/events')
      .set('Origin', WEB_ORIGIN)
      .set('Cookie', orgACookie)
      .send({
        title: `Builder Event A ${suffix}`,
        description: 'Event A description for landing page builder.',
        category: 'Conference',
        mode: 'OFFLINE',
        venue: 'Grand Hall',
        startAt,
        endAt,
        timezone: 'UTC',
        organizerName: 'LP Org A',
        contactEmail: orgAEmail,
      });
    eventAId = evA.body.data.event.id;
    eventASlug = evA.body.data.event.slug;

    const evB = await request(app)
      .post('/api/v1/events')
      .set('Origin', WEB_ORIGIN)
      .set('Cookie', orgBCookie)
      .send({
        title: `Builder Event B ${suffix}`,
        description: 'Event B description for landing page builder.',
        category: 'Conference',
        mode: 'ONLINE',
        startAt,
        endAt,
        timezone: 'UTC',
        organizerName: 'LP Org B',
        contactEmail: orgBEmail,
      });
    eventBId = evB.body.data.event.id;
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

  it('prevents cross-tenant access to landing page configuration', async () => {
    await request(app)
      .get(`/api/v1/events/${eventBId}/landing-page`)
      .set('Cookie', orgACookie)
      .expect(404);

    await request(app)
      .put(`/api/v1/events/${eventBId}/landing-page`)
      .set('Origin', WEB_ORIGIN)
      .set('Cookie', orgACookie)
      .send({
        templateKey: 'classic',
        theme: { primaryColor: '#0f172a', fontFamily: 'sans', appearance: 'light' },
        sections: [],
      })
      .expect(404);
  });

  it('rejects invalid section type, invalid section content, and unsafe theme/font values', async () => {
    const badType = await request(app)
      .put(`/api/v1/events/${eventAId}/landing-page`)
      .set('Origin', WEB_ORIGIN)
      .set('Cookie', orgACookie)
      .send({
        templateKey: 'classic',
        theme: { primaryColor: '#0f172a', fontFamily: 'sans', appearance: 'light' },
        sections: [{ type: 'RAW_HTML', position: 0, isVisible: true, content: { html: '<p>x</p>' } }],
      });
    expect(badType.status).toBe(400);

    const badContent = await request(app)
      .put(`/api/v1/events/${eventAId}/landing-page`)
      .set('Origin', WEB_ORIGIN)
      .set('Cookie', orgACookie)
      .send({
        templateKey: 'classic',
        theme: { primaryColor: '#0f172a', fontFamily: 'sans', appearance: 'light' },
        sections: [{ type: 'CONTACT', position: 0, isVisible: true, content: { heading: 'Contact', email: 'not-an-email' } }],
      });
    expect(badContent.status).toBe(400);

    const badTheme = await request(app)
      .put(`/api/v1/events/${eventAId}/landing-page`)
      .set('Origin', WEB_ORIGIN)
      .set('Cookie', orgACookie)
      .send({
        templateKey: 'classic',
        theme: { primaryColor: '#123456', fontFamily: 'Papyrus', appearance: 'light' },
        sections: [],
      });
    expect(badTheme.status).toBe(400);
  });

  it('persists section order, visibility, theme, and omits hidden sections on public resolution', async () => {
    // Initial GET provides default draft before first save
    const initial = await request(app)
      .get(`/api/v1/events/${eventAId}/landing-page`)
      .set('Cookie', orgACookie);
    expect(initial.status).toBe(200);
    expect(initial.body.data.landingPage.isPersisted).toBe(false);
    expect(initial.body.data.landingPage.sections.length).toBeGreaterThan(0);

    const saveRes = await request(app)
      .put(`/api/v1/events/${eventAId}/landing-page`)
      .set('Origin', WEB_ORIGIN)
      .set('Cookie', orgACookie)
      .send({
        templateKey: 'modern',
        theme: {
          primaryColor: '#1d4ed8',
          fontFamily: 'serif',
          appearance: 'soft-slate',
        },
        sections: [
          {
            type: 'FAQ',
            position: 2,
            isVisible: false,
            content: {
              heading: 'Hidden FAQ',
              items: [{ question: 'Will this hide?', answer: 'Yes' }],
            },
          },
          {
            type: 'HERO',
            position: 0,
            isVisible: true,
            content: {
              heading: 'Custom Hero Title',
              subheading: 'Saved in Neon',
              ctaLabel: 'Claim Seat',
              highlights: ['Free Entry', 'Live Q&A'],
              imageUrl: null,
            },
          },
          {
            type: 'SCHEDULE',
            position: 1,
            isVisible: true,
            content: {
              heading: 'Agenda',
              items: [{ time: '10:00 AM', title: 'Opening Remarks', description: 'Main stage' }],
            },
          },
        ],
      });

    expect(saveRes.status).toBe(200);
    expect(saveRes.body.data.landingPage.isPersisted).toBe(true);
    expect(saveRes.body.data.landingPage.templateKey).toBe('modern');
    expect(saveRes.body.data.landingPage.theme.primaryColor).toBe('#1d4ed8');
    expect(saveRes.body.data.landingPage.sections.map((s: { type: string }) => s.type)).toEqual([
      'HERO',
      'SCHEDULE',
      'FAQ',
    ]);

    // Reload preserves exact order and visibility
    const reload = await request(app)
      .get(`/api/v1/events/${eventAId}/landing-page`)
      .set('Cookie', orgACookie);
    expect(reload.status).toBe(200);
    expect(reload.body.data.landingPage.sections.map((s: { type: string }) => s.type)).toEqual([
      'HERO',
      'SCHEDULE',
      'FAQ',
    ]);
    expect(reload.body.data.landingPage.sections[2].isVisible).toBe(false);

    // Publish event -> public endpoint returns ONLY visible sections in order
    await request(app)
      .post(`/api/v1/events/${eventAId}/publish`)
      .set('Origin', WEB_ORIGIN)
      .set('Cookie', orgACookie)
      .send({})
      .expect(200);

    const publicRes = await request(app).get(`/api/v1/public/events/${eventASlug}`);
    expect(publicRes.status).toBe(200);
    expect(
      publicRes.body.data.event.landingPage.sections.map((s: { type: string }) => s.type)
    ).toEqual(['HERO', 'SCHEDULE']);
  });
});
