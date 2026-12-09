import type { Prisma } from '@prisma/client';
import { requirePrismaClient } from '../../utils/prisma';
import { requireOwnedEvent } from '../events/events.service';
import type {
  LandingPageTheme,
  SaveLandingPageInput,
} from './landingPages.schema';

const DEFAULT_THEME: LandingPageTheme = {
  primaryColor: '#0f172a',
  fontFamily: 'sans',
  appearance: 'light',
};

function buildDefaultLandingPage(event: {
  id: string;
  title: string;
  description: string;
  venue: string | null;
  mode: string;
  bannerUrl: string | null;
  organizerName: string;
  contactEmail: string;
  contactPhone: string | null;
}) {
  const sections = [
    {
      id: 'default-hero',
      type: 'HERO' as const,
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
      id: 'default-about',
      type: 'ABOUT' as const,
      position: 1,
      isVisible: true,
      content: {
        heading: 'About the Event',
        body: event.description,
        highlights: [],
      },
    },
    {
      id: 'default-venue',
      type: 'VENUE' as const,
      position: 2,
      isVisible: Boolean(event.venue),
      content: {
        heading: 'Venue Details',
        venueName: event.venue || (event.mode === 'ONLINE' ? 'Online Event' : 'To be announced'),
        address: event.venue ?? undefined,
      },
    },
    {
      id: 'default-contact',
      type: 'CONTACT' as const,
      position: 3,
      isVisible: true,
      content: {
        heading: 'Contact Information',
        email: event.contactEmail,
        phone: event.contactPhone ?? undefined,
        note: `Hosted by ${event.organizerName}`,
      },
    },
  ];

  return {
    id: null,
    eventId: event.id,
    templateKey: 'classic' as const,
    theme: DEFAULT_THEME,
    sections,
    isPersisted: false,
    updatedAt: null,
  };
}

export async function getEventLandingPage(organizationId: string, eventId: string) {
  const prisma = requirePrismaClient();
  const event = await requireOwnedEvent(organizationId, eventId);

  const page = await prisma.landingPage.findUnique({
    where: { eventId: event.id },
    include: {
      sections: {
        orderBy: { position: 'asc' },
      },
    },
  });

  if (!page) {
    return buildDefaultLandingPage(event);
  }

  return {
    id: page.id,
    eventId: page.eventId,
    templateKey: page.templateKey,
    theme: page.themeJson as LandingPageTheme,
    sections: page.sections.map((section) => ({
      id: section.id,
      type: section.type,
      position: section.position,
      isVisible: section.isVisible,
      content: section.contentJson,
    })),
    isPersisted: true,
    updatedAt: page.updatedAt,
  };
}

export async function saveEventLandingPage(
  organizationId: string,
  eventId: string,
  input: SaveLandingPageInput
) {
  const prisma = requirePrismaClient();
  const event = await requireOwnedEvent(organizationId, eventId);

  const orderedSections = [...input.sections]
    .sort((a, b) => a.position - b.position)
    .map((section, index) => ({
      type: section.type,
      position: index,
      isVisible: section.isVisible,
      contentJson: section.content as Prisma.InputJsonValue,
    }));

  const savedPage = await prisma.$transaction(async (tx) => {
    const landingPage = await tx.landingPage.upsert({
      where: { eventId: event.id },
      create: {
        eventId: event.id,
        templateKey: input.templateKey,
        themeJson: input.theme as Prisma.InputJsonValue,
      },
      update: {
        templateKey: input.templateKey,
        themeJson: input.theme as Prisma.InputJsonValue,
      },
    });

    await tx.pageSection.deleteMany({
      where: { landingPageId: landingPage.id },
    });

    if (orderedSections.length > 0) {
      await tx.pageSection.createMany({
        data: orderedSections.map((sec) => ({
          landingPageId: landingPage.id,
          type: sec.type,
          position: sec.position,
          isVisible: sec.isVisible,
          contentJson: sec.contentJson,
        })),
      });
    }

    return tx.landingPage.findUniqueOrThrow({
      where: { id: landingPage.id },
      include: {
        sections: {
          orderBy: { position: 'asc' },
        },
      },
    });
  });

  return {
    id: savedPage.id,
    eventId: savedPage.eventId,
    templateKey: savedPage.templateKey,
    theme: savedPage.themeJson as LandingPageTheme,
    sections: savedPage.sections.map((section) => ({
      id: section.id,
      type: section.type,
      position: section.position,
      isVisible: section.isVisible,
      content: section.contentJson,
    })),
    isPersisted: true,
    updatedAt: savedPage.updatedAt,
  };
}
