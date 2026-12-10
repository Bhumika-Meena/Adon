import type { Prisma } from '@prisma/client';
import { AppError } from '../../middleware/errorHandler';
import { formatCsvRow } from '../../utils/csv';
import { requirePrismaClient } from '../../utils/prisma';
import { requireOwnedEvent } from '../events/events.service';
import type { ListParticipantsQuery, ParticipantFilterQuery } from './participants.schema';

const EXPORT_BATCH_SIZE = 500;
const EXPORT_MAX_ROWS = 25000;

function buildParticipantWhere(
  eventId: string,
  filters: ParticipantFilterQuery
): Prisma.RegistrationWhereInput {
  const createdAtFilter: Prisma.DateTimeFilter<'Registration'> = {};
  if (filters.dateFrom) createdAtFilter.gte = filters.dateFrom;
  if (filters.dateTo) createdAtFilter.lte = filters.dateTo;

  return {
    eventId,
    ...(filters.ticketCategoryId ? { ticketCategoryId: filters.ticketCategoryId } : {}),
    ...(filters.dateFrom || filters.dateTo ? { createdAt: createdAtFilter } : {}),
    ...(filters.search
      ? {
          OR: [
            { participantName: { contains: filters.search, mode: 'insensitive' } },
            { participantEmail: { contains: filters.search, mode: 'insensitive' } },
            { participantPhone: { contains: filters.search, mode: 'insensitive' } },
            { registrationCode: { contains: filters.search, mode: 'insensitive' } },
          ],
        }
      : {}),
  };
}

export async function listEventParticipants(
  organizationId: string,
  eventId: string,
  query: ListParticipantsQuery
) {
  const prisma = requirePrismaClient();
  const event = await requireOwnedEvent(organizationId, eventId);
  const where = buildParticipantWhere(event.id, query);
  const skip = (query.page - 1) * query.limit;

  const [total, participants, totalRegistrations, ticketCategories] = await Promise.all([
    prisma.registration.count({ where }),
    prisma.registration.findMany({
      where,
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      skip,
      take: query.limit,
      select: {
        id: true,
        registrationCode: true,
        participantName: true,
        participantEmail: true,
        participantPhone: true,
        status: true,
        emailDeliveryStatus: true,
        createdAt: true,
        ticketCategory: {
          select: {
            id: true,
            name: true,
          },
        },
      },
    }),
    prisma.registration.count({ where: { eventId: event.id } }),
    prisma.ticketCategory.findMany({
      where: { eventId: event.id },
      orderBy: { createdAt: 'asc' },
      select: {
        id: true,
        name: true,
        capacity: true,
        registeredCount: true,
      },
    }),
  ]);

  const totalPages = Math.max(1, Math.ceil(total / query.limit));

  return {
    event: {
      id: event.id,
      title: event.title,
      slug: event.slug,
      status: event.status,
      registrationStatus: event.registrationStatus,
    },
    participants,
    pagination: {
      page: query.page,
      limit: query.limit,
      total,
      totalPages,
    },
    summary: {
      totalRegistrations,
      filteredTotal: total,
      ticketCounts: ticketCategories.map((tc) => ({
        id: tc.id,
        name: tc.name,
        capacity: tc.capacity,
        registeredCount: tc.registeredCount,
      })),
    },
  };
}

export async function getEventParticipantDetail(
  organizationId: string,
  eventId: string,
  registrationId: string
) {
  const prisma = requirePrismaClient();
  const event = await requireOwnedEvent(organizationId, eventId);

  const registration = await prisma.registration.findFirst({
    where: {
      id: registrationId,
      eventId: event.id,
    },
    select: {
      id: true,
      registrationCode: true,
      participantName: true,
      participantEmail: true,
      participantPhone: true,
      status: true,
      emailDeliveryStatus: true,
      emailError: true,
      createdAt: true,
      updatedAt: true,
      ticketCategory: {
        select: {
          id: true,
          name: true,
          description: true,
        },
      },
      answers: {
        orderBy: {
          registrationField: {
            position: 'asc',
          },
        },
        select: {
          id: true,
          valueJson: true,
          registrationField: {
            select: {
              id: true,
              key: true,
              label: true,
              type: true,
              isActive: true,
            },
          },
        },
      },
    },
  });

  if (!registration) {
    throw new AppError(404, 'REGISTRATION_NOT_FOUND', 'Registration was not found for this event.');
  }

  return {
    event: {
      id: event.id,
      title: event.title,
      slug: event.slug,
    },
    participant: {
      id: registration.id,
      registrationCode: registration.registrationCode,
      participantName: registration.participantName,
      participantEmail: registration.participantEmail,
      participantPhone: registration.participantPhone,
      status: registration.status,
      emailDeliveryStatus: registration.emailDeliveryStatus,
      emailError: registration.emailError,
      createdAt: registration.createdAt,
      updatedAt: registration.updatedAt,
      ticketCategory: registration.ticketCategory,
      answers: registration.answers.map((ans) => ({
        id: ans.id,
        fieldId: ans.registrationField.id,
        key: ans.registrationField.key,
        label: ans.registrationField.label,
        type: ans.registrationField.type,
        isActiveField: ans.registrationField.isActive,
        value: ans.valueJson,
      })),
    },
  };
}

export interface CsvStreamWriter {
  onStart?: (filename: string) => void;
  write: (chunk: string) => void;
}

export async function exportEventParticipantsCsv(
  organizationId: string,
  eventId: string,
  filters: ParticipantFilterQuery,
  writer: CsvStreamWriter
): Promise<{ filename: string; exportedRows: number }> {
  const prisma = requirePrismaClient();
  const event = await requireOwnedEvent(organizationId, eventId);
  const where = buildParticipantWhere(event.id, filters);

  // Use deterministic schema column list ordered by position so all rows share identical columns.
  const fields = await prisma.registrationField.findMany({
    where: { eventId: event.id },
    orderBy: [{ position: 'asc' }, { createdAt: 'asc' }],
    select: {
      id: true,
      key: true,
      label: true,
    },
  });

  const safeSlug = event.slug.replace(/[^a-z0-9-_]/gi, '-').slice(0, 60) || 'event';
  const filename = `participants-${safeSlug}.csv`;

  const headers = [
    'Registration Code',
    'Participant Name',
    'Participant Email',
    'Participant Phone',
    'Ticket Category',
    'Status',
    'Email Delivery Status',
    'Registered At (UTC)',
    ...fields.map((f) => `${f.label} (${f.key})`),
  ];

  writer.onStart?.(filename);
  writer.write(formatCsvRow(headers));

  let cursorId: string | undefined;
  let exportedRows = 0;

  while (exportedRows < EXPORT_MAX_ROWS) {
    const remaining = EXPORT_MAX_ROWS - exportedRows;
    const take = Math.min(EXPORT_BATCH_SIZE, remaining);

    const batch = await prisma.registration.findMany({
      where,
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      take,
      ...(cursorId ? { cursor: { id: cursorId }, skip: 1 } : {}),
      select: {
        id: true,
        registrationCode: true,
        participantName: true,
        participantEmail: true,
        participantPhone: true,
        status: true,
        emailDeliveryStatus: true,
        createdAt: true,
        ticketCategory: {
          select: { name: true },
        },
        answers: {
          select: {
            registrationFieldId: true,
            valueJson: true,
          },
        },
      },
    });

    if (batch.length === 0) break;

    for (const row of batch) {
      const answerMap = new Map(row.answers.map((a) => [a.registrationFieldId, a.valueJson]));
      const cells: unknown[] = [
        row.registrationCode,
        row.participantName,
        row.participantEmail,
        row.participantPhone ?? '',
        row.ticketCategory.name,
        row.status,
        row.emailDeliveryStatus,
        row.createdAt.toISOString(),
        ...fields.map((field) => answerMap.get(field.id) ?? ''),
      ];
      writer.write(formatCsvRow(cells));
    }

    exportedRows += batch.length;
    cursorId = batch[batch.length - 1]?.id;

    if (batch.length < take) break;
  }

  return { filename, exportedRows };
}
