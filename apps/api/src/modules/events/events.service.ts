import { Prisma } from '@prisma/client';
import { AppError } from '../../middleware/errorHandler';
import { requirePrismaClient } from '../../utils/prisma';
import { generateUniqueEventSlug } from '../../utils/slug';
import type { CreateEventInput, ListEventsQuery, UpdateEventInput } from './events.schema';

const eventSelect = {
  id: true,
  organizationId: true,
  title: true,
  slug: true,
  description: true,
  category: true,
  mode: true,
  venue: true,
  startAt: true,
  endAt: true,
  timezone: true,
  organizerName: true,
  contactEmail: true,
  contactPhone: true,
  bannerUrl: true,
  bannerPublicId: true,
  logoUrl: true,
  logoPublicId: true,
  maxRegistrations: true,
  status: true,
  registrationStatus: true,
  takenDownAt: true,
  takenDownReason: true,
  createdAt: true,
  updatedAt: true,
  _count: {
    select: {
      registrations: true,
      ticketCategories: true,
    },
  },
} as const;

function mapEventSummary<T extends { _count: { registrations: number; ticketCategories: number } }>(
  event: T
) {
  const { _count, ...rest } = event;
  return {
    ...rest,
    registrationsCount: _count.registrations,
    ticketCategoriesCount: _count.ticketCategories,
  };
}

export async function requireOwnedEvent(organizationId: string, eventId: string) {
  const prisma = requirePrismaClient();
  const event = await prisma.event.findFirst({
    where: {
      id: eventId,
      organizationId,
      deletedAt: null,
    },
  });

  if (!event) {
    throw new AppError(404, 'EVENT_NOT_FOUND', 'Event was not found.');
  }

  return event;
}

export async function listOrganizationEvents(organizationId: string, query: ListEventsQuery) {
  const prisma = requirePrismaClient();
  const now = new Date();

  const where: Prisma.EventWhereInput = {
    organizationId,
    deletedAt: null,
    ...(query.status ? { status: query.status } : {}),
    ...(query.timeframe === 'upcoming' ? { endAt: { gte: now } } : {}),
    ...(query.timeframe === 'past' ? { endAt: { lt: now } } : {}),
    ...(query.search
      ? {
          OR: [
            { title: { contains: query.search, mode: 'insensitive' } },
            { category: { contains: query.search, mode: 'insensitive' } },
          ],
        }
      : {}),
  };

  const events = await prisma.event.findMany({
    where,
    orderBy: [{ startAt: 'asc' }, { createdAt: 'desc' }],
    select: eventSelect,
  });

  return events.map(mapEventSummary);
}

export async function getOrganizationEventById(organizationId: string, eventId: string) {
  const prisma = requirePrismaClient();
  const event = await prisma.event.findFirst({
    where: {
      id: eventId,
      organizationId,
      deletedAt: null,
    },
    select: {
      ...eventSelect,
      ticketCategories: {
        orderBy: { createdAt: 'asc' },
        select: {
          id: true,
          eventId: true,
          name: true,
          description: true,
          capacity: true,
          registeredCount: true,
          registrationStartAt: true,
          registrationEndAt: true,
          isActive: true,
          createdAt: true,
          updatedAt: true,
        },
      },
    },
  });

  if (!event) {
    throw new AppError(404, 'EVENT_NOT_FOUND', 'Event was not found.');
  }

  const { _count, ticketCategories, ...rest } = event;
  return {
    ...rest,
    registrationsCount: _count.registrations,
    ticketCategoriesCount: _count.ticketCategories,
    ticketCategories: ticketCategories.map((ticket) => ({
      ...ticket,
      remainingSeats: Math.max(0, ticket.capacity - ticket.registeredCount),
    })),
  };
}

export async function createOrganizationEvent(organizationId: string, input: CreateEventInput) {
  const prisma = requirePrismaClient();

  for (let attempt = 0; attempt < 3; attempt += 1) {
    const slug = await generateUniqueEventSlug(prisma, input.title);
    try {
      const created = await prisma.event.create({
        data: {
          organizationId,
          title: input.title,
          slug,
          description: input.description,
          category: input.category,
          mode: input.mode,
          venue: input.mode === 'ONLINE' ? input.venue ?? null : input.venue,
          startAt: input.startAt,
          endAt: input.endAt,
          timezone: input.timezone,
          organizerName: input.organizerName,
          contactEmail: input.contactEmail,
          contactPhone: input.contactPhone ?? null,
          maxRegistrations: input.maxRegistrations ?? null,
          status: 'DRAFT',
          registrationStatus: 'OPEN',
        },
        select: eventSelect,
      });
      return mapEventSummary(created);
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        continue;
      }
      throw error;
    }
  }

  throw new AppError(409, 'SLUG_CONFLICT', 'Unable to allocate a unique event slug. Please retry.');
}

export async function updateOrganizationEvent(
  organizationId: string,
  eventId: string,
  input: UpdateEventInput
) {
  const prisma = requirePrismaClient();
  const existing = await requireOwnedEvent(organizationId, eventId);

  const effectiveStartAt = input.startAt ?? existing.startAt;
  const effectiveEndAt = input.endAt ?? existing.endAt;
  if (effectiveEndAt <= effectiveStartAt) {
    throw new AppError(400, 'VALIDATION_ERROR', 'End date/time must be after start date/time.', [
      { field: 'endAt', message: 'End date/time must be after start date/time.' },
    ]);
  }

  const effectiveMode = input.mode ?? existing.mode;
  const effectiveVenue = input.venue !== undefined ? input.venue : existing.venue;
  if (
    (effectiveMode === 'OFFLINE' || effectiveMode === 'HYBRID') &&
    (!effectiveVenue || effectiveVenue.trim().length < 2)
  ) {
    throw new AppError(
      400,
      'VALIDATION_ERROR',
      'Venue/location is required for offline and hybrid events.',
      [{ field: 'venue', message: 'Venue/location is required for offline and hybrid events.' }]
    );
  }

  if (input.maxRegistrations !== undefined && input.maxRegistrations !== null) {
    const registrationCount = await prisma.registration.count({ where: { eventId } });
    if (input.maxRegistrations < registrationCount) {
      throw new AppError(
        409,
        'CAPACITY_BELOW_REGISTRATIONS',
        `Maximum registrations cannot be reduced below existing registrations (${registrationCount}).`
      );
    }
  }

  const updated = await prisma.event.update({
    where: { id: existing.id },
    data: {
      ...(input.title !== undefined ? { title: input.title } : {}),
      ...(input.description !== undefined ? { description: input.description } : {}),
      ...(input.category !== undefined ? { category: input.category } : {}),
      ...(input.mode !== undefined ? { mode: input.mode } : {}),
      ...(input.venue !== undefined ? { venue: input.venue } : {}),
      ...(input.startAt !== undefined ? { startAt: input.startAt } : {}),
      ...(input.endAt !== undefined ? { endAt: input.endAt } : {}),
      ...(input.timezone !== undefined ? { timezone: input.timezone } : {}),
      ...(input.organizerName !== undefined ? { organizerName: input.organizerName } : {}),
      ...(input.contactEmail !== undefined ? { contactEmail: input.contactEmail } : {}),
      ...(input.contactPhone !== undefined ? { contactPhone: input.contactPhone } : {}),
      ...(input.maxRegistrations !== undefined
        ? { maxRegistrations: input.maxRegistrations }
        : {}),
    },
    select: eventSelect,
  });

  return mapEventSummary(updated);
}

export async function deleteOrganizationEvent(organizationId: string, eventId: string) {
  const prisma = requirePrismaClient();
  const existing = await requireOwnedEvent(organizationId, eventId);

  const registrationCount = await prisma.registration.count({
    where: { eventId: existing.id },
  });

  if (registrationCount > 0) {
    throw new AppError(
      409,
      'EVENT_HAS_REGISTRATIONS',
      'Events with existing registrations cannot be deleted. Cancel the event instead to preserve registration history.'
    );
  }

  await prisma.event.delete({
    where: { id: existing.id },
  });

  return { id: existing.id, deleted: true };
}
