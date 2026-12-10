import { Prisma } from '@prisma/client';
import { sendRegistrationConfirmation } from '../../integrations/email/email.service';
import { AppError } from '../../middleware/errorHandler';
import { requirePrismaClient } from '../../utils/prisma';
import { generateRegistrationCode } from '../../utils/registrationCode';
import {
  validateAndExtractRegistrationData,
  type SubmitPublicRegistrationInput,
} from './publicRegistrations.schema';

const MAX_CODE_ATTEMPTS = 5;

export async function createPublicRegistration(
  slug: string,
  input: SubmitPublicRegistrationInput
) {
  const prisma = requirePrismaClient();
  const normalizedSlug = slug.trim().toLowerCase();

  let committedResult:
    | {
        registrationId: string;
        registrationCode: string;
        participantName: string;
        participantEmail: string;
        createdAt: Date;
        ticketName: string;
        eventTitle: string;
        eventSlug: string;
        eventStartAt: Date;
        eventEndAt: Date;
        timezone: string;
        mode: string;
        venue: string | null;
      }
    | undefined;

  for (let attempt = 0; attempt < MAX_CODE_ATTEMPTS; attempt += 1) {
    const candidateCode = generateRegistrationCode();

    try {
      committedResult = await prisma.$transaction(
        async (tx) => {
          const now = new Date();

          const event = await tx.event.findFirst({
            where: {
              slug: normalizedSlug,
              status: 'PUBLISHED',
              takenDownAt: null,
              deletedAt: null,
              organization: {
                status: 'ACTIVE',
              },
            },
            select: {
              id: true,
              title: true,
              slug: true,
              startAt: true,
              endAt: true,
              timezone: true,
              mode: true,
              venue: true,
              maxRegistrations: true,
              registrationStatus: true,
            },
          });

          if (!event) {
            throw new AppError(404, 'EVENT_NOT_FOUND', 'Published event was not found.');
          }

          if (event.registrationStatus !== 'OPEN') {
            throw new AppError(
              409,
              'REGISTRATION_CLOSED',
              'Registrations are currently closed for this event.'
            );
          }

          if (now > event.endAt) {
            throw new AppError(
              409,
              'REGISTRATION_EXPIRED',
              'Registration has ended for this event.'
            );
          }

          const activeFields = await tx.registrationField.findMany({
            where: { eventId: event.id, isActive: true },
            orderBy: { position: 'asc' },
            select: {
              id: true,
              key: true,
              label: true,
              type: true,
              required: true,
              optionsJson: true,
            },
          });

          const { participantName, participantEmail, participantPhone, answerRows } =
            validateAndExtractRegistrationData(input, activeFields);

          // Serialize event-level duplicate & maxRegistrations checks cleanly when configured.
          await tx.$executeRaw`
            SELECT id FROM "Event" WHERE id = ${event.id}::uuid FOR UPDATE
          `;

          const existingDuplicate = await tx.registration.findFirst({
            where: {
              eventId: event.id,
              participantEmail,
              status: 'CONFIRMED',
            },
            select: { id: true },
          });

          if (existingDuplicate) {
            throw new AppError(
              409,
              'DUPLICATE_REGISTRATION',
              'This email address is already registered for this event.'
            );
          }

          if (event.maxRegistrations !== null) {
            const totalConfirmed = await tx.registration.count({
              where: { eventId: event.id, status: 'CONFIRMED' },
            });
            if (totalConfirmed >= event.maxRegistrations) {
              throw new AppError(
                409,
                'EVENT_SOLD_OUT',
                'This event has reached its maximum registration capacity.'
              );
            }
          }

          const ticket = await tx.ticketCategory.findFirst({
            where: {
              id: input.ticketCategoryId,
              eventId: event.id,
              isActive: true,
            },
            select: {
              id: true,
              name: true,
              registrationStartAt: true,
              registrationEndAt: true,
            },
          });

          if (!ticket) {
            throw new AppError(
              404,
              'TICKET_NOT_FOUND',
              'Selected ticket category is not available for this event.'
            );
          }

          if (ticket.registrationStartAt && now < ticket.registrationStartAt) {
            throw new AppError(
              409,
              'TICKET_NOT_YET_OPEN',
              'Registration for the selected ticket category has not opened yet.'
            );
          }

          if (ticket.registrationEndAt && now > ticket.registrationEndAt) {
            throw new AppError(
              409,
              'TICKET_WINDOW_CLOSED',
              'The registration window for the selected ticket category has closed.'
            );
          }

          // Atomic conditional seat increment: prevents negative seats & overselling under concurrency.
          const updatedRows = await tx.$executeRaw`
            UPDATE "TicketCategory"
            SET "registeredCount" = "registeredCount" + 1, "updatedAt" = NOW()
            WHERE "id" = ${ticket.id}::uuid
              AND "eventId" = ${event.id}::uuid
              AND "isActive" = true
              AND "registeredCount" < "capacity"
          `;

          if (updatedRows !== 1) {
            throw new AppError(
              409,
              'TICKET_SOLD_OUT',
              'The selected ticket category is sold out.'
            );
          }

          const createdRegistration = await tx.registration.create({
            data: {
              eventId: event.id,
              ticketCategoryId: ticket.id,
              registrationCode: candidateCode,
              participantName,
              participantEmail,
              participantPhone,
              status: 'CONFIRMED',
              emailDeliveryStatus: 'PENDING',
              answers: {
                create: answerRows.map((row) => ({
                  registrationFieldId: row.registrationFieldId,
                  valueJson: row.valueJson,
                })),
              },
            },
            select: {
              id: true,
              registrationCode: true,
              createdAt: true,
            },
          });

          return {
            registrationId: createdRegistration.id,
            registrationCode: createdRegistration.registrationCode,
            participantName,
            participantEmail,
            createdAt: createdRegistration.createdAt,
            ticketName: ticket.name,
            eventTitle: event.title,
            eventSlug: event.slug,
            eventStartAt: event.startAt,
            eventEndAt: event.endAt,
            timezone: event.timezone,
            mode: event.mode,
            venue: event.venue,
          };
        },
        {
          maxWait: 5000,
          timeout: 15000,
        }
      );
      break;
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        const target = error.meta?.target;
        const isCodeCollision =
          !target ||
          (Array.isArray(target)
            ? target.includes('registrationCode')
            : String(target).includes('registrationCode'));
        if (isCodeCollision && attempt < MAX_CODE_ATTEMPTS - 1) {
          continue;
        }
      }
      throw error;
    }
  }

  if (!committedResult) {
    throw new AppError(
      409,
      'REGISTRATION_CODE_CONFLICT',
      'Unable to generate a unique registration code. Please try again.'
    );
  }

  // Send confirmation email strictly AFTER transaction commits; never roll back on email error.
  let emailDeliveryStatus: 'SENT' | 'FAILED' = 'FAILED';
  try {
    const emailResult = await sendRegistrationConfirmation({
      to: committedResult.participantEmail,
      participantName: committedResult.participantName,
      eventTitle: committedResult.eventTitle,
      eventSlug: committedResult.eventSlug,
      ticketName: committedResult.ticketName,
      registrationCode: committedResult.registrationCode,
      eventStartAt: committedResult.eventStartAt,
      eventEndAt: committedResult.eventEndAt,
      timezone: committedResult.timezone,
      mode: committedResult.mode,
      venue: committedResult.venue,
    });
    emailDeliveryStatus = emailResult.status;

    await prisma.registration
      .update({
        where: { id: committedResult.registrationId },
        data: {
          emailDeliveryStatus: emailResult.status,
          emailError: emailResult.errorMessage,
        },
      })
      .catch(() => {
        // Non-fatal metadata update failure
      });
  } catch {
    emailDeliveryStatus = 'FAILED';
  }

  return {
    registrationCode: committedResult.registrationCode,
    status: 'CONFIRMED' as const,
    emailDeliveryStatus,
    registeredAt: committedResult.createdAt,
    ticket: {
      name: committedResult.ticketName,
    },
    event: {
      title: committedResult.eventTitle,
      slug: committedResult.eventSlug,
      startAt: committedResult.eventStartAt,
      endAt: committedResult.eventEndAt,
      timezone: committedResult.timezone,
      mode: committedResult.mode,
      venue: committedResult.venue,
    },
  };
}

export async function getPublicRegistrationConfirmation(
  slug: string,
  registrationCode: string
) {
  const prisma = requirePrismaClient();

  const record = await prisma.registration.findFirst({
    where: {
      registrationCode: registrationCode.trim().toUpperCase(),
      event: {
        slug: slug.trim().toLowerCase(),
        status: 'PUBLISHED',
        takenDownAt: null,
        deletedAt: null,
        organization: {
          status: 'ACTIVE',
        },
      },
    },
    select: {
      registrationCode: true,
      status: true,
      emailDeliveryStatus: true,
      createdAt: true,
      ticketCategory: {
        select: {
          name: true,
        },
      },
      event: {
        select: {
          title: true,
          slug: true,
          startAt: true,
          endAt: true,
          timezone: true,
          mode: true,
          venue: true,
          organizerName: true,
          contactEmail: true,
        },
      },
    },
  });

  if (!record) {
    throw new AppError(
      404,
      'REGISTRATION_NOT_FOUND',
      'Registration confirmation was not found.'
    );
  }

  return {
    registrationCode: record.registrationCode,
    status: record.status,
    emailDeliveryStatus: record.emailDeliveryStatus,
    registeredAt: record.createdAt,
    ticket: {
      name: record.ticketCategory.name,
    },
    event: record.event,
  };
}
