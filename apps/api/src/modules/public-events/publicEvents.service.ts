import { AppError } from '../../middleware/errorHandler';
import { requirePrismaClient } from '../../utils/prisma';

export type TicketAvailabilityState =
  | 'AVAILABLE'
  | 'SOLD_OUT'
  | 'NOT_YET_OPEN'
  | 'EXPIRED';

export type PublicRegistrationState =
  | 'OPEN'
  | 'CLOSED'
  | 'SOLD_OUT'
  | 'NOT_YET_OPEN'
  | 'EXPIRED'
  | 'NO_TICKETS';

export function computeTicketAvailability(
  ticket: {
    capacity: number;
    registeredCount: number;
    registrationStartAt: Date | null;
    registrationEndAt: Date | null;
  },
  eventRemainingSeats: number | null,
  now: Date
): { remainingSeats: number; availabilityState: TicketAvailabilityState } {
  const ticketRemaining = Math.max(0, ticket.capacity - ticket.registeredCount);
  const remainingSeats =
    eventRemainingSeats === null
      ? ticketRemaining
      : Math.min(ticketRemaining, Math.max(0, eventRemainingSeats));

  if (ticket.registrationStartAt && now < ticket.registrationStartAt) {
    return { remainingSeats, availabilityState: 'NOT_YET_OPEN' };
  }
  if (ticket.registrationEndAt && now > ticket.registrationEndAt) {
    return { remainingSeats, availabilityState: 'EXPIRED' };
  }
  if (remainingSeats <= 0) {
    return { remainingSeats: 0, availabilityState: 'SOLD_OUT' };
  }

  return { remainingSeats, availabilityState: 'AVAILABLE' };
}

function buildFallbackLandingPage(event: {
  title: string;
  description: string;
  venue: string | null;
  mode: string;
  bannerUrl: string | null;
  organizerName: string;
  contactEmail: string;
  contactPhone: string | null;
}) {
  return {
    id: null,
    templateKey: 'classic',
    theme: {
      primaryColor: '#0f172a',
      fontFamily: 'sans',
      appearance: 'light',
    },
    sections: [
      {
        id: 'fallback-hero',
        type: 'HERO',
        position: 0,
        isVisible: true,
        content: {
          heading: event.title,
          subheading: event.description.slice(0, 240),
          ctaLabel: 'Register Now',
          highlights: [],
          imageUrl: event.bannerUrl,
        },
      },
      {
        id: 'fallback-about',
        type: 'ABOUT',
        position: 1,
        isVisible: true,
        content: {
          heading: 'About the Event',
          body: event.description,
          highlights: [],
        },
      },
      ...(event.venue
        ? [
            {
              id: 'fallback-venue',
              type: 'VENUE',
              position: 2,
              isVisible: true,
              content: {
                heading: 'Venue Details',
                venueName: event.venue,
                address: event.venue,
              },
            },
          ]
        : []),
      {
        id: 'fallback-contact',
        type: 'CONTACT',
        position: 3,
        isVisible: true,
        content: {
          heading: 'Contact Information',
          email: event.contactEmail,
          phone: event.contactPhone ?? undefined,
          note: `Hosted by ${event.organizerName}`,
        },
      },
    ],
  };
}

export async function getPublishedEventBySlug(slug: string) {
  const prisma = requirePrismaClient();
  const now = new Date();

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
      maxRegistrations: true,
      status: true,
      registrationStatus: true,
      organization: {
        select: {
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

  let eventRemainingSeats: number | null = null;
  if (event.maxRegistrations !== null) {
    const confirmedCount = await prisma.registration.count({
      where: { eventId: event.id, status: 'CONFIRMED' },
    });
    eventRemainingSeats = Math.max(0, event.maxRegistrations - confirmedCount);
  }

  const mappedTickets = event.ticketCategories.map(
    ({ capacity, registeredCount, ...ticket }) => {
      const { remainingSeats, availabilityState } = computeTicketAvailability(
        { capacity, registeredCount, ...ticket },
        eventRemainingSeats,
        now
      );
      return {
        ...ticket,
        remainingSeats,
        availabilityState,
      };
    }
  );

  let registrationState: PublicRegistrationState = 'OPEN';
  if (event.registrationStatus === 'CLOSED') {
    registrationState = 'CLOSED';
  } else if (now > event.endAt) {
    registrationState = 'EXPIRED';
  } else if (mappedTickets.length === 0) {
    registrationState = 'NO_TICKETS';
  } else if (eventRemainingSeats !== null && eventRemainingSeats <= 0) {
    registrationState = 'SOLD_OUT';
  } else if (mappedTickets.some((t) => t.availabilityState === 'AVAILABLE')) {
    registrationState = 'OPEN';
  } else if (mappedTickets.some((t) => t.availabilityState === 'NOT_YET_OPEN')) {
    registrationState = 'NOT_YET_OPEN';
  } else if (mappedTickets.every((t) => t.availabilityState === 'EXPIRED')) {
    registrationState = 'EXPIRED';
  } else {
    registrationState = 'SOLD_OUT';
  }

  const { maxRegistrations: _maxReg, ...publicEventFields } = event;

  return {
    ...publicEventFields,
    eventRemainingSeats,
    registrationState,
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
      : buildFallbackLandingPage(event),
    registrationFields: event.registrationFields.map((f) => ({
      id: f.id,
      key: f.key,
      label: f.label,
      type: f.type,
      required: f.required,
      position: f.position,
      options: Array.isArray(f.optionsJson) ? (f.optionsJson as string[]) : [],
      isActive: true,
    })),
    ticketCategories: mappedTickets,
  };
}
