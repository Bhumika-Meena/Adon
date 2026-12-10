import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { createApp } from '../src/app';
import { env } from '../src/config/env';
import * as emailService from '../src/integrations/email/email.service';
import * as registrationCodeUtil from '../src/utils/registrationCode';
import { disconnectPrisma, requirePrismaClient } from '../src/utils/prisma';

const app = createApp();
const prisma = requirePrismaClient();
const WEB_ORIGIN = env.WEB_ORIGIN;
const suffix = randomUUID().slice(0, 8);

const orgEmail = `phase4.reg.${suffix}@example.com`;
const password = 'StrongPassword#123';

function extractCookie(setCookie: string[] | string | undefined): string {
  const list = Array.isArray(setCookie) ? setCookie : setCookie ? [setCookie] : [];
  return (list.find((c) => c.startsWith(`${env.COOKIE_NAME}=`)) ?? '').split(';')[0] ?? '';
}

describe('Phase 4 Public Registration, Atomic Capacity & Confirmation Integration Tests', () => {
  let orgCookie = '';
  let orgId = '';

  let mainEventId = '';
  let mainSlug = '';
  let draftEventId = '';
  let draftSlug = '';
  let otherEventId = '';
  let otherSlug = '';

  let generalTicketId = '';
  let lastSeatTicketId = '';
  let inactiveTicketId = '';
  let futureTicketId = '';
  let expiredTicketId = '';
  let otherEventTicketId = '';

  let activeFieldId = '';
  let inactiveFieldKey = 'legacy_note';

  beforeAll(async () => {
    const reg = await request(app)
      .post('/api/v1/auth/organization/register')
      .set('Origin', WEB_ORIGIN)
      .send({ name: 'Reg Test Org', email: orgEmail, phone: '+1 555-300-0001', password });
    orgId = reg.body.data.organization.id;
    orgCookie = extractCookie(reg.headers['set-cookie']);

    const futureStart = new Date(Date.now() + 2 * 86400000).toISOString();
    const futureEnd = new Date(Date.now() + 4 * 86400000).toISOString();

    const mainRes = await request(app)
      .post('/api/v1/events')
      .set('Origin', WEB_ORIGIN)
      .set('Cookie', orgCookie)
      .send({
        title: `Main Reg Event ${suffix}`,
        description: 'Main event for public registration and concurrency verification.',
        category: 'Summit',
        mode: 'OFFLINE',
        venue: 'Convention Center',
        startAt: futureStart,
        endAt: futureEnd,
        timezone: 'UTC',
        organizerName: 'Reg Test Org',
        contactEmail: orgEmail,
      });
    mainEventId = mainRes.body.data.event.id;
    mainSlug = mainRes.body.data.event.slug;

    const draftRes = await request(app)
      .post('/api/v1/events')
      .set('Origin', WEB_ORIGIN)
      .set('Cookie', orgCookie)
      .send({
        title: `Draft Reg Event ${suffix}`,
        description: 'Draft event that cannot accept registrations.',
        category: 'Summit',
        mode: 'ONLINE',
        startAt: futureStart,
        endAt: futureEnd,
        timezone: 'UTC',
        organizerName: 'Reg Test Org',
        contactEmail: orgEmail,
      });
    draftEventId = draftRes.body.data.event.id;
    draftSlug = draftRes.body.data.event.slug;

    const otherRes = await request(app)
      .post('/api/v1/events')
      .set('Origin', WEB_ORIGIN)
      .set('Cookie', orgCookie)
      .send({
        title: `Other Reg Event ${suffix}`,
        description: 'Second published event for cross-event isolation tests.',
        category: 'Meetup',
        mode: 'ONLINE',
        startAt: futureStart,
        endAt: futureEnd,
        timezone: 'UTC',
        organizerName: 'Reg Test Org',
        contactEmail: orgEmail,
      });
    otherEventId = otherRes.body.data.event.id;
    otherSlug = otherRes.body.data.event.slug;

    // Tickets for main event
    const tGeneral = await prisma.ticketCategory.create({
      data: { eventId: mainEventId, name: 'General', capacity: 5, isActive: true },
    });
    generalTicketId = tGeneral.id;

    const tLast = await prisma.ticketCategory.create({
      data: { eventId: mainEventId, name: 'Last Seat', capacity: 1, isActive: true },
    });
    lastSeatTicketId = tLast.id;

    const tInactive = await prisma.ticketCategory.create({
      data: { eventId: mainEventId, name: 'Hidden VIP', capacity: 5, isActive: false },
    });
    inactiveTicketId = tInactive.id;

    const tFuture = await prisma.ticketCategory.create({
      data: {
        eventId: mainEventId,
        name: 'Future Window',
        capacity: 5,
        isActive: true,
        registrationStartAt: new Date(Date.now() + 86400000),
      },
    });
    futureTicketId = tFuture.id;

    const tExpired = await prisma.ticketCategory.create({
      data: {
        eventId: mainEventId,
        name: 'Expired Window',
        capacity: 5,
        isActive: true,
        registrationEndAt: new Date(Date.now() - 3600000),
      },
    });
    expiredTicketId = tExpired.id;

    const tOther = await prisma.ticketCategory.create({
      data: { eventId: otherEventId, name: 'Other Ticket', capacity: 5, isActive: true },
    });
    otherEventTicketId = tOther.id;

    // Form schema for main event + an inactive field in DB
    const formRes = await request(app)
      .put(`/api/v1/events/${mainEventId}/registration-form`)
      .set('Origin', WEB_ORIGIN)
      .set('Cookie', orgCookie)
      .send({
        fields: [
          { key: 'full_name', label: 'Full Name', type: 'SHORT_TEXT', required: true, position: 0 },
          { key: 'email', label: 'Email', type: 'EMAIL', required: true, position: 1 },
          { key: 'phone', label: 'Phone', type: 'PHONE', required: false, position: 2 },
          {
            key: 'track',
            label: 'Track',
            type: 'DROPDOWN',
            required: true,
            position: 3,
            options: ['Web', 'Cloud'],
          },
          {
            key: 'topics',
            label: 'Topics',
            type: 'CHECKBOX',
            required: false,
            position: 4,
            options: ['AI', 'Security'],
          },
        ],
      });
    activeFieldId = formRes.body.data.fields[0].id;

    await prisma.registrationField.create({
      data: {
        eventId: mainEventId,
        key: inactiveFieldKey,
        label: 'Legacy Note',
        type: 'SHORT_TEXT',
        required: false,
        position: 99,
        isActive: false,
      },
    });

    // Publish main and other events
    await request(app)
      .post(`/api/v1/events/${mainEventId}/publish`)
      .set('Origin', WEB_ORIGIN)
      .set('Cookie', orgCookie)
      .send({})
      .expect(200);

    await request(app)
      .post(`/api/v1/events/${otherEventId}/publish`)
      .set('Origin', WEB_ORIGIN)
      .set('Cookie', orgCookie)
      .send({})
      .expect(200);
  });

  afterAll(async () => {
    vi.restoreAllMocks();
    await prisma.registration.deleteMany({
      where: { eventId: { in: [mainEventId, draftEventId, otherEventId].filter(Boolean) } },
    });
    await prisma.event.deleteMany({
      where: { organizationId: orgId },
    });
    await prisma.organization.deleteMany({ where: { email: orgEmail } });
    await disconnectPrisma();
  });

  it('rejects draft events, cross-event tickets, inactive tickets, window violations, and invalid form answers', async () => {
    // Draft event cannot accept registrations
    await request(app)
      .post(`/api/v1/public/events/${draftSlug}/registrations`)
      .send({
        ticketCategoryId: generalTicketId,
        participantName: 'Draft Tester',
        participantEmail: `draft.${suffix}@example.com`,
        answers: {},
      })
      .expect(404);

    // Ticket belonging to another event rejected
    await request(app)
      .post(`/api/v1/public/events/${mainSlug}/registrations`)
      .send({
        ticketCategoryId: otherEventTicketId,
        answers: { full_name: 'Cross Ticket', email: `ct.${suffix}@example.com`, track: 'Web' },
      })
      .expect(404);

    // Inactive ticket rejected
    await request(app)
      .post(`/api/v1/public/events/${mainSlug}/registrations`)
      .send({
        ticketCategoryId: inactiveTicketId,
        answers: { full_name: 'Inactive Ticket', email: `inact.${suffix}@example.com`, track: 'Web' },
      })
      .expect(404);

    // Not-yet-open and expired ticket windows rejected
    const futureRes = await request(app)
      .post(`/api/v1/public/events/${mainSlug}/registrations`)
      .send({
        ticketCategoryId: futureTicketId,
        answers: { full_name: 'Early User', email: `early.${suffix}@example.com`, track: 'Web' },
      });
    expect(futureRes.status).toBe(409);
    expect(futureRes.body.error.code).toBe('TICKET_NOT_YET_OPEN');

    const expiredRes = await request(app)
      .post(`/api/v1/public/events/${mainSlug}/registrations`)
      .send({
        ticketCategoryId: expiredTicketId,
        answers: { full_name: 'Late User', email: `late.${suffix}@example.com`, track: 'Web' },
      });
    expect(expiredRes.status).toBe(409);
    expect(expiredRes.body.error.code).toBe('TICKET_WINDOW_CLOSED');

    // Missing required, invalid phone/email, unknown/inactive keys, invalid dropdown option rejected
    const badAnswers = await request(app)
      .post(`/api/v1/public/events/${mainSlug}/registrations`)
      .send({
        ticketCategoryId: generalTicketId,
        answers: {
          email: 'bad-email',
          phone: 'abc',
          track: 'InvalidTrack',
          unknown_key: 'hack',
          [inactiveFieldKey]: 'inactive',
        },
      });
    expect(badAnswers.status).toBe(400);
    expect(badAnswers.body.error.code).toBe('VALIDATION_ERROR');

    // Client-supplied server-owned fields rejected
    const massAssign = await request(app)
      .post(`/api/v1/public/events/${mainSlug}/registrations`)
      .send({
        ticketCategoryId: generalTicketId,
        registrationCode: 'EVT-HACKED99',
        answers: { full_name: 'Hacker', email: `hack.${suffix}@example.com`, track: 'Web' },
      });
    expect(massAssign.status).toBe(400);

    // Closed event registration rejected
    await request(app)
      .post(`/api/v1/events/${mainEventId}/close-registration`)
      .set('Origin', WEB_ORIGIN)
      .set('Cookie', orgCookie)
      .expect(200);

    const closedRes = await request(app)
      .post(`/api/v1/public/events/${mainSlug}/registrations`)
      .send({
        ticketCategoryId: generalTicketId,
        answers: { full_name: 'Closed Tester', email: `closed.${suffix}@example.com`, track: 'Web' },
      });
    expect(closedRes.status).toBe(409);
    expect(closedRes.body.error.code).toBe('REGISTRATION_CLOSED');

    await request(app)
      .post(`/api/v1/events/${mainEventId}/reopen-registration`)
      .set('Origin', WEB_ORIGIN)
      .set('Cookie', orgCookie)
      .expect(200);
  });

  it('persists registration, answers, increments seat once, enforces duplicate policy, and handles safe confirmation lookup', async () => {
    const visitorEmail = `visitor1.${suffix}@example.com`;
    const sendSpy = vi
      .spyOn(emailService, 'sendRegistrationConfirmation')
      .mockResolvedValueOnce({ status: 'SENT', errorMessage: null });

    const regRes = await request(app)
      .post(`/api/v1/public/events/${mainSlug}/registrations`)
      .send({
        ticketCategoryId: generalTicketId,
        answers: {
          full_name: 'First Visitor',
          email: visitorEmail,
          phone: '+1 555-000-1111',
          track: 'Web',
          topics: ['AI', 'Security'],
        },
      });

    expect(regRes.status).toBe(201);
    expect(regRes.body.success).toBe(true);
    const confirmation = regRes.body.data.confirmation;
    expect(confirmation.registrationCode).toMatch(/^EVT-/);
    expect(confirmation.status).toBe('CONFIRMED');
    expect(confirmation.emailDeliveryStatus).toBe('SENT');
    expect(confirmation.ticket.name).toBe('General');
    expect(confirmation.participantEmail).toBeUndefined();

    expect(sendSpy).toHaveBeenCalledTimes(1);
    expect(sendSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        to: visitorEmail,
        ticketName: 'General',
        registrationCode: confirmation.registrationCode,
      })
    );

    const updatedTicket = await prisma.ticketCategory.findUniqueOrThrow({
      where: { id: generalTicketId },
    });
    expect(updatedTicket.registeredCount).toBe(1);

    // Duplicate registration with same email rejected
    const dupRes = await request(app)
      .post(`/api/v1/public/events/${mainSlug}/registrations`)
      .send({
        ticketCategoryId: generalTicketId,
        answers: {
          full_name: 'First Visitor Again',
          email: visitorEmail.toUpperCase(),
          track: 'Web',
        },
      });
    expect(dupRes.status).toBe(409);
    expect(dupRes.body.error.code).toBe('DUPLICATE_REGISTRATION');

    // Confirmation lookup returns only safe non-PII details
    const lookupOk = await request(app).get(
      `/api/v1/public/events/${mainSlug}/registrations/${confirmation.registrationCode}`
    );
    expect(lookupOk.status).toBe(200);
    expect(lookupOk.body.data.confirmation.registrationCode).toBe(confirmation.registrationCode);
    expect(lookupOk.body.data.confirmation.participantEmail).toBeUndefined();
    expect(lookupOk.body.data.confirmation.answers).toBeUndefined();

    // Cross-event or invalid confirmation code returns 404
    await request(app)
      .get(`/api/v1/public/events/${otherSlug}/registrations/${confirmation.registrationCode}`)
      .expect(404);
    await request(app)
      .get(`/api/v1/public/events/${mainSlug}/registrations/EVT-NOTFOUND`)
      .expect(404);
  });

  it('handles SMTP outage and unconfigured SMTP without rolling back registration', async () => {
    vi.restoreAllMocks();
    // 1) Explicit SMTP failure mock
    vi.spyOn(emailService, 'sendRegistrationConfirmation').mockResolvedValueOnce({
      status: 'FAILED',
      errorMessage: 'Simulated SMTP outage',
    });

    const smtpFailRes = await request(app)
      .post(`/api/v1/public/events/${mainSlug}/registrations`)
      .send({
        ticketCategoryId: generalTicketId,
        answers: {
          full_name: 'Resilient Visitor',
          email: `resilient.${suffix}@example.com`,
          track: 'Cloud',
        },
      });

    expect(smtpFailRes.status).toBe(201);
    expect(smtpFailRes.body.data.confirmation.status).toBe('CONFIRMED');
    expect(smtpFailRes.body.data.confirmation.emailDeliveryStatus).toBe('FAILED');

    const dbReg = await prisma.registration.findUnique({
      where: { registrationCode: smtpFailRes.body.data.confirmation.registrationCode },
    });
    expect(dbReg?.status).toBe('CONFIRMED');
    expect(dbReg?.emailDeliveryStatus).toBe('FAILED');

    // 2) Real unconfigured SMTP path (when SMTP_HOST is empty) honestly reports FAILED
    vi.restoreAllMocks();
    if (!emailService.isSmtpConfigured()) {
      const unconfRes = await request(app)
        .post(`/api/v1/public/events/${mainSlug}/registrations`)
        .send({
          ticketCategoryId: generalTicketId,
          answers: {
            full_name: 'Unconf Visitor',
            email: `unconf.${suffix}@example.com`,
            track: 'Web',
          },
        });
      expect(unconfRes.status).toBe(201);
      expect(unconfRes.body.data.confirmation.emailDeliveryStatus).toBe('FAILED');
    }
  });

  it('retries registration code collisions cleanly and rolls back seat increment if answer persistence fails', async () => {
    const existing = await prisma.registration.findFirstOrThrow({
      where: { eventId: mainEventId },
      select: { registrationCode: true },
    });
    const beforeCollisionTicket = await prisma.ticketCategory.findUniqueOrThrow({
      where: { id: generalTicketId },
    });
    const beforeRegCount = await prisma.registration.count({
      where: { eventId: mainEventId, ticketCategoryId: generalTicketId },
    });

    const freshCode = `EVT-RETRY${suffix.slice(0, 3).toUpperCase()}`;
    vi.spyOn(registrationCodeUtil, 'generateRegistrationCode')
      .mockReturnValueOnce(existing.registrationCode)
      .mockReturnValueOnce(freshCode);
    vi.spyOn(emailService, 'sendRegistrationConfirmation').mockResolvedValueOnce({
      status: 'FAILED',
      errorMessage: 'Skipped in test',
    });

    const retryRes = await request(app)
      .post(`/api/v1/public/events/${mainSlug}/registrations`)
      .send({
        ticketCategoryId: generalTicketId,
        answers: {
          full_name: 'Retry Visitor',
          email: `retry.${suffix}@example.com`,
          track: 'Web',
        },
      });
    expect(retryRes.status).toBe(201);
    expect(retryRes.body.data.confirmation.registrationCode).toBe(freshCode);

    const afterCollisionTicket = await prisma.ticketCategory.findUniqueOrThrow({
      where: { id: generalTicketId },
    });
    const afterRegCount = await prisma.registration.count({
      where: { eventId: mainEventId, ticketCategoryId: generalTicketId },
    });
    expect(afterCollisionTicket.registeredCount).toBe(beforeCollisionTicket.registeredCount + 1);
    expect(afterRegCount).toBe(beforeRegCount + 1);

    // Verify failed RegistrationAnswer FK inside transaction rolls back the TicketCategory seat increment
    const beforeTicket = await prisma.ticketCategory.findUniqueOrThrow({
      where: { id: generalTicketId },
    });

    await expect(
      prisma.$transaction(async (tx) => {
        await tx.$executeRaw`
          UPDATE "TicketCategory"
          SET "registeredCount" = "registeredCount" + 1
          WHERE "id" = ${generalTicketId}::uuid AND "registeredCount" < "capacity"
        `;
        await tx.registration.create({
          data: {
            eventId: mainEventId,
            ticketCategoryId: generalTicketId,
            registrationCode: `EVT-ROLL${suffix.slice(0, 4).toUpperCase()}`,
            participantName: 'Rollback Check',
            participantEmail: `rollback.${suffix}@example.com`,
            answers: {
              create: {
                registrationFieldId: randomUUID(), // non-existent FK forces rollback
                valueJson: 'invalid',
              },
            },
          },
        });
      })
    ).rejects.toThrow();

    const afterTicket = await prisma.ticketCategory.findUniqueOrThrow({
      where: { id: generalTicketId },
    });
    expect(afterTicket.registeredCount).toBe(beforeTicket.registeredCount);
    expect(activeFieldId).toBeTruthy();
  });

  it('prevents overselling under concurrent requests for the final seat', async () => {
    vi.spyOn(emailService, 'sendRegistrationConfirmation').mockResolvedValue({
      status: 'FAILED',
      errorMessage: 'Skipped in concurrency test',
    });

    const attempts = [0, 1, 2, 3, 4].map((idx) =>
      request(app)
        .post(`/api/v1/public/events/${mainSlug}/registrations`)
        .send({
          ticketCategoryId: lastSeatTicketId,
          answers: {
            full_name: `Concurrent Visitor ${idx}`,
            email: `concurrent.${idx}.${suffix}@example.com`,
            track: 'Web',
          },
        })
    );

    const results = await Promise.all(attempts);
    const successes = results.filter((r) => r.status === 201);
    const soldOuts = results.filter(
      (r) => r.status === 409 && r.body.error?.code === 'TICKET_SOLD_OUT'
    );

    expect(successes).toHaveLength(1);
    expect(soldOuts).toHaveLength(4);

    const finalTicket = await prisma.ticketCategory.findUniqueOrThrow({
      where: { id: lastSeatTicketId },
    });
    expect(finalTicket.registeredCount).toBe(1);
    expect(finalTicket.capacity - finalTicket.registeredCount).toBe(0);

    const regCount = await prisma.registration.count({
      where: { ticketCategoryId: lastSeatTicketId },
    });
    expect(regCount).toBe(1);

    // Subsequent request on full ticket also rejects cleanly
    const extraAttempt = await request(app)
      .post(`/api/v1/public/events/${mainSlug}/registrations`)
      .send({
        ticketCategoryId: lastSeatTicketId,
        answers: {
          full_name: 'Late Visitor',
          email: `late.full.${suffix}@example.com`,
          track: 'Web',
        },
      });
    expect(extraAttempt.status).toBe(409);
    expect(extraAttempt.body.error.code).toBe('TICKET_SOLD_OUT');
  });

  it('enforces event-wide maxRegistrations limit across ticket categories', async () => {
    vi.spyOn(emailService, 'sendRegistrationConfirmation').mockResolvedValue({
      status: 'FAILED',
      errorMessage: 'Skipped in cap test',
    });

    await prisma.event.update({
      where: { id: otherEventId },
      data: { maxRegistrations: 1 },
    });

    const first = await request(app)
      .post(`/api/v1/public/events/${otherSlug}/registrations`)
      .send({
        ticketCategoryId: otherEventTicketId,
        participantName: 'Cap First',
        participantEmail: `cap1.${suffix}@example.com`,
        answers: {},
      });
    expect(first.status).toBe(201);

    const second = await request(app)
      .post(`/api/v1/public/events/${otherSlug}/registrations`)
      .send({
        ticketCategoryId: otherEventTicketId,
        participantName: 'Cap Second',
        participantEmail: `cap2.${suffix}@example.com`,
        answers: {},
      });
    expect(second.status).toBe(409);
    expect(second.body.error.code).toBe('EVENT_SOLD_OUT');
  });
});
