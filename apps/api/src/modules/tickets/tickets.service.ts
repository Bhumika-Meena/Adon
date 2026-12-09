import { Prisma } from '@prisma/client';
import { AppError } from '../../middleware/errorHandler';
import { requirePrismaClient } from '../../utils/prisma';
import { requireOwnedEvent } from '../events/events.service';
import type { CreateTicketInput, UpdateTicketInput } from './tickets.schema';

const ticketSelect = {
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
} as const;

function mapTicket<T extends { capacity: number; registeredCount: number }>(ticket: T) {
  return {
    ...ticket,
    remainingSeats: Math.max(0, ticket.capacity - ticket.registeredCount),
  };
}

export async function listEventTickets(organizationId: string, eventId: string) {
  const prisma = requirePrismaClient();
  await requireOwnedEvent(organizationId, eventId);

  const tickets = await prisma.ticketCategory.findMany({
    where: { eventId },
    orderBy: { createdAt: 'asc' },
    select: ticketSelect,
  });

  return tickets.map(mapTicket);
}

export async function createEventTicket(
  organizationId: string,
  eventId: string,
  input: CreateTicketInput
) {
  const prisma = requirePrismaClient();
  await requireOwnedEvent(organizationId, eventId);

  try {
    const created = await prisma.ticketCategory.create({
      data: {
        eventId,
        name: input.name,
        description: input.description ?? null,
        capacity: input.capacity,
        registeredCount: 0,
        registrationStartAt: input.registrationStartAt ?? null,
        registrationEndAt: input.registrationEndAt ?? null,
        isActive: input.isActive,
      },
      select: ticketSelect,
    });
    return mapTicket(created);
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
      throw new AppError(
        409,
        'TICKET_NAME_EXISTS',
        'A ticket category with this name already exists for this event.'
      );
    }
    throw error;
  }
}

export async function updateEventTicket(
  organizationId: string,
  eventId: string,
  ticketId: string,
  input: UpdateTicketInput
) {
  const prisma = requirePrismaClient();

  try {
    const updated = await prisma.$transaction(async (tx) => {
      const existing = await tx.ticketCategory.findFirst({
        where: {
          id: ticketId,
          eventId,
          event: { organizationId, deletedAt: null },
        },
      });

      if (!existing) {
        throw new AppError(404, 'TICKET_NOT_FOUND', 'Ticket category was not found.');
      }

      const effectiveStart =
        input.registrationStartAt !== undefined
          ? input.registrationStartAt
          : existing.registrationStartAt;
      const effectiveEnd =
        input.registrationEndAt !== undefined
          ? input.registrationEndAt
          : existing.registrationEndAt;

      if (effectiveStart && effectiveEnd && effectiveEnd <= effectiveStart) {
        throw new AppError(
          400,
          'VALIDATION_ERROR',
          'Registration end date must be after registration start date.',
          [
            {
              field: 'registrationEndAt',
              message: 'Registration end date must be after registration start date.',
            },
          ]
        );
      }

      if (input.capacity !== undefined && input.capacity < existing.registeredCount) {
        throw new AppError(
          409,
          'CAPACITY_BELOW_REGISTRATIONS',
          `Capacity cannot be reduced below existing registrations (${existing.registeredCount}).`
        );
      }

      return tx.ticketCategory.update({
        where: { id: existing.id },
        data: {
          ...(input.name !== undefined ? { name: input.name } : {}),
          ...(input.description !== undefined ? { description: input.description } : {}),
          ...(input.capacity !== undefined ? { capacity: input.capacity } : {}),
          ...(input.registrationStartAt !== undefined
            ? { registrationStartAt: input.registrationStartAt }
            : {}),
          ...(input.registrationEndAt !== undefined
            ? { registrationEndAt: input.registrationEndAt }
            : {}),
          ...(input.isActive !== undefined ? { isActive: input.isActive } : {}),
        },
        select: ticketSelect,
      });
    });

    return mapTicket(updated);
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
      throw new AppError(
        409,
        'TICKET_NAME_EXISTS',
        'A ticket category with this name already exists for this event.'
      );
    }
    throw error;
  }
}

export async function deleteEventTicket(
  organizationId: string,
  eventId: string,
  ticketId: string
) {
  const prisma = requirePrismaClient();

  return prisma.$transaction(async (tx) => {
    const existing = await tx.ticketCategory.findFirst({
      where: {
        id: ticketId,
        eventId,
        event: { organizationId, deletedAt: null },
      },
      select: {
        id: true,
        registeredCount: true,
        _count: { select: { registrations: true } },
      },
    });

    if (!existing) {
      throw new AppError(404, 'TICKET_NOT_FOUND', 'Ticket category was not found.');
    }

    if (existing.registeredCount > 0 || existing._count.registrations > 0) {
      throw new AppError(
        409,
        'TICKET_HAS_REGISTRATIONS',
        'Ticket categories with existing registrations cannot be deleted. Deactivate the category instead.'
      );
    }

    await tx.ticketCategory.delete({
      where: { id: existing.id },
    });

    return { id: existing.id, deleted: true };
  });
}
