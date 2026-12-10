import type { Prisma } from '@prisma/client';
import { AppError } from '../../middleware/errorHandler';
import { requirePrismaClient } from '../../utils/prisma';
import type {
  ListAdminAuditLogsQuery,
  ListAdminEventsQuery,
  ListAdminOrganizationsQuery,
  TakedownEventInput,
  UpdateOrganizationStatusInput,
} from './admin.schema';

export async function getAdminOverview() {
  const prisma = requirePrismaClient();

  const [
    totalOrganizations,
    activeOrganizations,
    inactiveOrganizations,
    totalEvents,
    publishedEvents,
    takenDownEvents,
    totalRegistrations,
    recentAuditLogs,
  ] = await Promise.all([
    prisma.organization.count(),
    prisma.organization.count({ where: { status: 'ACTIVE' } }),
    prisma.organization.count({ where: { status: 'INACTIVE' } }),
    prisma.event.count({ where: { deletedAt: null } }),
    prisma.event.count({
      where: { deletedAt: null, status: 'PUBLISHED', takenDownAt: null },
    }),
    prisma.event.count({
      where: { deletedAt: null, takenDownAt: { not: null } },
    }),
    prisma.registration.count(),
    prisma.adminAuditLog.findMany({
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      take: 10,
      select: {
        id: true,
        action: true,
        targetType: true,
        targetId: true,
        reason: true,
        createdAt: true,
        admin: {
          select: {
            id: true,
            name: true,
            email: true,
          },
        },
      },
    }),
  ]);

  return {
    counts: {
      totalOrganizations,
      activeOrganizations,
      inactiveOrganizations,
      totalEvents,
      publishedEvents,
      takenDownEvents,
      totalRegistrations,
    },
    recentAuditLogs,
  };
}

export async function listAdminOrganizations(query: ListAdminOrganizationsQuery) {
  const prisma = requirePrismaClient();
  const skip = (query.page - 1) * query.limit;

  const where: Prisma.OrganizationWhereInput = {
    ...(query.status ? { status: query.status } : {}),
    ...(query.search
      ? {
          OR: [
            { name: { contains: query.search, mode: 'insensitive' } },
            { email: { contains: query.search, mode: 'insensitive' } },
          ],
        }
      : {}),
  };

  const [total, organizations] = await Promise.all([
    prisma.organization.count({ where }),
    prisma.organization.findMany({
      where,
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      skip,
      take: query.limit,
      select: {
        id: true,
        name: true,
        email: true,
        phone: true,
        description: true,
        logoUrl: true,
        status: true,
        createdAt: true,
        updatedAt: true,
        _count: {
          select: {
            events: {
              where: { deletedAt: null },
            },
          },
        },
      },
    }),
  ]);

  const orgIds = organizations.map((o) => o.id);
  const regCountByOrg = new Map<string, number>();

  if (orgIds.length > 0) {
    const rows = await prisma.$queryRaw<Array<{ organizationId: string; count: bigint }>>`
      SELECT e."organizationId" AS "organizationId", COUNT(r.id)::bigint AS "count"
      FROM "Registration" r
      INNER JOIN "Event" e ON e.id = r."eventId"
      WHERE e."deletedAt" IS NULL
        AND e."organizationId" = ANY(${orgIds}::uuid[])
      GROUP BY e."organizationId"
    `;
    for (const row of rows) {
      regCountByOrg.set(row.organizationId, Number(row.count));
    }
  }

  return {
    organizations: organizations.map((org) => {
      const { _count, ...rest } = org;
      return {
        ...rest,
        eventsCount: _count.events,
        registrationsCount: regCountByOrg.get(org.id) ?? 0,
      };
    }),
    pagination: {
      page: query.page,
      limit: query.limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / query.limit)),
    },
  };
}

export async function getAdminOrganizationDetail(organizationId: string) {
  const prisma = requirePrismaClient();

  const organization = await prisma.organization.findUnique({
    where: { id: organizationId },
    select: {
      id: true,
      name: true,
      email: true,
      phone: true,
      description: true,
      logoUrl: true,
      status: true,
      createdAt: true,
      updatedAt: true,
    },
  });

  if (!organization) {
    throw new AppError(404, 'ORGANIZATION_NOT_FOUND', 'Organization was not found.');
  }

  const [totalEvents, publishedEvents, takenDownEvents, totalRegistrations, events, auditLogs] =
    await Promise.all([
      prisma.event.count({
        where: { organizationId: organization.id, deletedAt: null },
      }),
      prisma.event.count({
        where: {
          organizationId: organization.id,
          deletedAt: null,
          status: 'PUBLISHED',
          takenDownAt: null,
        },
      }),
      prisma.event.count({
        where: {
          organizationId: organization.id,
          deletedAt: null,
          takenDownAt: { not: null },
        },
      }),
      prisma.registration.count({
        where: {
          event: { organizationId: organization.id, deletedAt: null },
        },
      }),
      prisma.event.findMany({
        where: { organizationId: organization.id, deletedAt: null },
        orderBy: [{ createdAt: 'desc' }],
        take: 25,
        select: {
          id: true,
          title: true,
          slug: true,
          category: true,
          mode: true,
          startAt: true,
          endAt: true,
          status: true,
          registrationStatus: true,
          takenDownAt: true,
          takenDownReason: true,
          _count: {
            select: { registrations: true },
          },
        },
      }),
      prisma.adminAuditLog.findMany({
        where: {
          targetType: 'ORGANIZATION',
          targetId: organization.id,
        },
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        take: 20,
        select: {
          id: true,
          action: true,
          targetType: true,
          targetId: true,
          reason: true,
          createdAt: true,
          admin: {
            select: { id: true, name: true, email: true },
          },
        },
      }),
    ]);

  return {
    organization,
    aggregates: {
      totalEvents,
      publishedEvents,
      takenDownEvents,
      totalRegistrations,
    },
    events: events.map((ev) => {
      const { _count, ...rest } = ev;
      return {
        ...rest,
        registrationsCount: _count.registrations,
      };
    }),
    auditLogs,
  };
}

export async function updateAdminOrganizationStatus(
  adminId: string,
  organizationId: string,
  input: UpdateOrganizationStatusInput
) {
  const prisma = requirePrismaClient();

  return prisma.$transaction(async (tx) => {
    const existing = await tx.organization.findUnique({
      where: { id: organizationId },
      select: {
        id: true,
        name: true,
        email: true,
        phone: true,
        description: true,
        logoUrl: true,
        status: true,
        createdAt: true,
        updatedAt: true,
      },
    });

    if (!existing) {
      throw new AppError(404, 'ORGANIZATION_NOT_FOUND', 'Organization was not found.');
    }

    if (existing.status === input.status) {
      throw new AppError(
        409,
        'INVALID_STATUS_TRANSITION',
        `Organization is already ${input.status}.`
      );
    }

    const updated = await tx.organization.update({
      where: { id: existing.id },
      data: { status: input.status },
      select: {
        id: true,
        name: true,
        email: true,
        phone: true,
        description: true,
        logoUrl: true,
        status: true,
        createdAt: true,
        updatedAt: true,
      },
    });

    const action =
      input.status === 'ACTIVE' ? 'ACTIVATE_ORGANIZATION' : 'DEACTIVATE_ORGANIZATION';
    const auditReason =
      input.reason ??
      (input.status === 'ACTIVE'
        ? 'Organization activated by platform administrator.'
        : 'Organization deactivated by platform administrator.');

    const auditLog = await tx.adminAuditLog.create({
      data: {
        adminId,
        action,
        targetType: 'ORGANIZATION',
        targetId: updated.id,
        reason: auditReason,
      },
      select: {
        id: true,
        adminId: true,
        action: true,
        targetType: true,
        targetId: true,
        reason: true,
        createdAt: true,
      },
    });

    return {
      organization: updated,
      auditLog,
    };
  });
}

export async function listAdminEvents(query: ListAdminEventsQuery) {
  const prisma = requirePrismaClient();
  const skip = (query.page - 1) * query.limit;

  const where: Prisma.EventWhereInput = {
    deletedAt: null,
    ...(query.status ? { status: query.status } : {}),
    ...(query.organizationId ? { organizationId: query.organizationId } : {}),
    ...(query.takenDown === 'only' ? { takenDownAt: { not: null } } : {}),
    ...(query.takenDown === 'active' ? { takenDownAt: null } : {}),
    ...(query.search
      ? {
          OR: [
            { title: { contains: query.search, mode: 'insensitive' } },
            { slug: { contains: query.search, mode: 'insensitive' } },
            { category: { contains: query.search, mode: 'insensitive' } },
            { organization: { name: { contains: query.search, mode: 'insensitive' } } },
          ],
        }
      : {}),
  };

  const [total, events] = await Promise.all([
    prisma.event.count({ where }),
    prisma.event.findMany({
      where,
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      skip,
      take: query.limit,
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
        takenDownReason: true,
        createdAt: true,
        updatedAt: true,
        organization: {
          select: {
            id: true,
            name: true,
            email: true,
            status: true,
          },
        },
        _count: {
          select: {
            registrations: true,
            ticketCategories: true,
          },
        },
      },
    }),
  ]);

  return {
    events: events.map((ev) => {
      const { _count, ...rest } = ev;
      return {
        ...rest,
        registrationsCount: _count.registrations,
        ticketCategoriesCount: _count.ticketCategories,
      };
    }),
    pagination: {
      page: query.page,
      limit: query.limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / query.limit)),
    },
  };
}

export async function getAdminEventDetail(eventId: string) {
  const prisma = requirePrismaClient();

  const event = await prisma.event.findFirst({
    where: { id: eventId, deletedAt: null },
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
      maxRegistrations: true,
      status: true,
      registrationStatus: true,
      takenDownAt: true,
      takenDownReason: true,
      createdAt: true,
      updatedAt: true,
      organization: {
        select: {
          id: true,
          name: true,
          email: true,
          status: true,
        },
      },
      ticketCategories: {
        orderBy: { createdAt: 'asc' },
        select: {
          id: true,
          name: true,
          capacity: true,
          registeredCount: true,
          isActive: true,
        },
      },
      _count: {
        select: {
          registrations: true,
        },
      },
    },
  });

  if (!event) {
    throw new AppError(404, 'EVENT_NOT_FOUND', 'Event was not found.');
  }

  const auditLogs = await prisma.adminAuditLog.findMany({
    where: {
      targetType: 'EVENT',
      targetId: event.id,
    },
    orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
    take: 20,
    select: {
      id: true,
      action: true,
      targetType: true,
      targetId: true,
      reason: true,
      createdAt: true,
      admin: {
        select: { id: true, name: true, email: true },
      },
    },
  });

  const { _count, ...rest } = event;

  return {
    event: {
      ...rest,
      registrationsCount: _count.registrations,
    },
    auditLogs,
  };
}

export async function takedownAdminEvent(
  adminId: string,
  eventId: string,
  input: TakedownEventInput
) {
  const prisma = requirePrismaClient();

  return prisma.$transaction(async (tx) => {
    const existing = await tx.event.findFirst({
      where: { id: eventId, deletedAt: null },
      select: {
        id: true,
        title: true,
        slug: true,
        status: true,
        registrationStatus: true,
        takenDownAt: true,
        takenDownReason: true,
      },
    });

    if (!existing) {
      throw new AppError(404, 'EVENT_NOT_FOUND', 'Event was not found.');
    }

    if (existing.takenDownAt) {
      throw new AppError(
        409,
        'EVENT_ALREADY_TAKEN_DOWN',
        'This event has already been taken down.'
      );
    }

    const updated = await tx.event.update({
      where: { id: existing.id },
      data: {
        takenDownAt: new Date(),
        takenDownReason: input.reason,
      },
      select: {
        id: true,
        title: true,
        slug: true,
        status: true,
        registrationStatus: true,
        takenDownAt: true,
        takenDownReason: true,
        updatedAt: true,
      },
    });

    const auditLog = await tx.adminAuditLog.create({
      data: {
        adminId,
        action: 'TAKEDOWN_EVENT',
        targetType: 'EVENT',
        targetId: updated.id,
        reason: input.reason,
      },
      select: {
        id: true,
        adminId: true,
        action: true,
        targetType: true,
        targetId: true,
        reason: true,
        createdAt: true,
      },
    });

    return {
      event: updated,
      auditLog,
    };
  });
}

export async function listAdminAuditLogs(query: ListAdminAuditLogsQuery) {
  const prisma = requirePrismaClient();
  const skip = (query.page - 1) * query.limit;

  const where: Prisma.AdminAuditLogWhereInput = {
    ...(query.action ? { action: query.action } : {}),
    ...(query.targetType ? { targetType: query.targetType } : {}),
  };

  const [total, auditLogs] = await Promise.all([
    prisma.adminAuditLog.count({ where }),
    prisma.adminAuditLog.findMany({
      where,
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      skip,
      take: query.limit,
      select: {
        id: true,
        action: true,
        targetType: true,
        targetId: true,
        reason: true,
        createdAt: true,
        admin: {
          select: {
            id: true,
            name: true,
            email: true,
          },
        },
      },
    }),
  ]);

  return {
    auditLogs,
    pagination: {
      page: query.page,
      limit: query.limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / query.limit)),
    },
  };
}
