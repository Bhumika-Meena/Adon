import { AppError } from '../../middleware/errorHandler';
import { requirePrismaClient } from '../../utils/prisma';

export async function getPublishedEventBySlug(slug: string) {
  const prisma = requirePrismaClient();

  const event = await prisma.event.findFirst({
    where: {
      slug: slug.trim().toLowerCase(),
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
      logoUrl: true,
      status: true,
      registrationStatus: true,
      organization: {
        select: {
          id: true,
          name: true,
          logoUrl: true,
        },
      },
      ticketCategories: {
        where: { isActive: true },
        orderBy: { createdAt: 'asc' },
        select: {
          id: true,
          name: true,
          description: true,
          capacity: true,
          registeredCount: true,
          registrationStartAt: true,
          registrationEndAt: true,
        },
      },
    },
  });

  if (!event) {
    throw new AppError(404, 'EVENT_NOT_FOUND', 'Published event was not found.');
  }

  return {
    ...event,
    ticketCategories: event.ticketCategories.map(({ capacity, registeredCount, ...ticket }) => ({
      ...ticket,
      remainingSeats: Math.max(0, capacity - registeredCount),
    })),
  };
}
