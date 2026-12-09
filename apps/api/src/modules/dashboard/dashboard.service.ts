import { requirePrismaClient } from '../../utils/prisma';

export async function getOrganizationDashboardOverview(organizationId: string) {
  const prisma = requirePrismaClient();
  const now = new Date();

  const baseEventWhere = {
    organizationId,
    deletedAt: null,
  };

  const upcomingWhere = {
    ...baseEventWhere,
    status: { in: ['DRAFT' as const, 'PUBLISHED' as const] },
    endAt: { gte: now },
  };

  const pastWhere = {
    ...baseEventWhere,
    endAt: { lt: now },
  };

  const [
    totalEvents,
    publishedEvents,
    upcomingCount,
    pastCount,
    totalRegistrations,
    upcomingEvents,
    pastEvents,
    recentRegistrations,
  ] = await Promise.all([
    prisma.event.count({ where: baseEventWhere }),
    prisma.event.count({
      where: {
        ...baseEventWhere,
        status: 'PUBLISHED',
        takenDownAt: null,
      },
    }),
    prisma.event.count({ where: upcomingWhere }),
    prisma.event.count({ where: pastWhere }),
    prisma.registration.count({
      where: {
        event: baseEventWhere,
      },
    }),
    prisma.event.findMany({
      where: upcomingWhere,
      orderBy: { startAt: 'asc' },
      take: 5,
      select: {
        id: true,
        title: true,
        slug: true,
        category: true,
        mode: true,
        venue: true,
        startAt: true,
        endAt: true,
        timezone: true,
        status: true,
        registrationStatus: true,
        takenDownAt: true,
        _count: { select: { registrations: true } },
      },
    }),
    prisma.event.findMany({
      where: pastWhere,
      orderBy: { startAt: 'desc' },
      take: 5,
      select: {
        id: true,
        title: true,
        slug: true,
        category: true,
        mode: true,
        venue: true,
        startAt: true,
        endAt: true,
        timezone: true,
        status: true,
        registrationStatus: true,
        takenDownAt: true,
        _count: { select: { registrations: true } },
      },
    }),
    prisma.registration.findMany({
      where: {
        event: baseEventWhere,
      },
      orderBy: { createdAt: 'desc' },
      take: 10,
      select: {
        id: true,
        registrationCode: true,
        participantName: true,
        participantEmail: true,
        status: true,
        createdAt: true,
        event: {
          select: {
            id: true,
            title: true,
            slug: true,
          },
        },
        ticketCategory: {
          select: {
            id: true,
            name: true,
          },
        },
      },
    }),
  ]);

  return {
    counts: {
      totalEvents,
      publishedEvents,
      upcomingEvents: upcomingCount,
      pastEvents: pastCount,
      totalRegistrations,
    },
    upcomingEvents: upcomingEvents.map(({ _count, ...event }) => ({
      ...event,
      registrationsCount: _count.registrations,
    })),
    pastEvents: pastEvents.map(({ _count, ...event }) => ({
      ...event,
      registrationsCount: _count.registrations,
    })),
    recentRegistrations,
  };
}
