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
      landingPage: {
        select: {
          id: true,
          templateKey: true,
          themeJson: true,
          sections: {
            where: { isVisible: true },
            orderBy: { position: 'asc' },
            select: {
              id: true,
              type: true,
              position: true,
              isVisible: true,
              contentJson: true,
            },
          },
        },
      },
      registrationFields: {
        where: { isActive: true },
        orderBy: { position: 'asc' },
        select: {
          id: true,
          key: true,
          label: true,
          type: true,
          required: true,
          position: true,
          optionsJson: true,
        },
      },
    },
  });

  if (!event) {
    throw new AppError(404, 'EVENT_NOT_FOUND', 'Published event was not found.');
  }

  return {
    ...event,
    landingPage: event.landingPage
      ? {
          id: event.landingPage.id,
          templateKey: event.landingPage.templateKey,
          theme: event.landingPage.themeJson,
          sections: event.landingPage.sections.map((s) => ({
            id: s.id,
            type: s.type,
            position: s.position,
            isVisible: s.isVisible,
            content: s.contentJson,
          })),
        }
      : null,
    registrationFields: event.registrationFields.map((f) => ({
      id: f.id,
      key: f.key,
      label: f.label,
      type: f.type,
      required: f.required,
      position: f.position,
      options: Array.isArray(f.optionsJson) ? (f.optionsJson as string[]) : [],
    })),
    ticketCategories: event.ticketCategories.map(({ capacity, registeredCount, ...ticket }) => ({
      ...ticket,
      remainingSeats: Math.max(0, capacity - registeredCount),
    })),
  };
}
