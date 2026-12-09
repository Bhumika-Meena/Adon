export const ALLOWED_TEMPLATE_KEYS = ['classic', 'modern'] as const;
export type TemplateKey = (typeof ALLOWED_TEMPLATE_KEYS)[number];

export const ALLOWED_PRIMARY_COLORS = [
  { hex: '#0f172a', label: 'Slate' },
  { hex: '#1d4ed8', label: 'Royal Blue' },
  { hex: '#047857', label: 'Emerald' },
  { hex: '#7c3aed', label: 'Violet' },
  { hex: '#be123c', label: 'Crimson' },
  { hex: '#b45309', label: 'Amber' },
  { hex: '#0369a1', label: 'Sky' },
] as const;

export type AllowedPrimaryColor = (typeof ALLOWED_PRIMARY_COLORS)[number]['hex'];

export const ALLOWED_FONT_FAMILIES = ['sans', 'serif', 'mono'] as const;
export type AllowedFontFamily = (typeof ALLOWED_FONT_FAMILIES)[number];

export const ALLOWED_APPEARANCES = ['light', 'soft-slate', 'warm-stone'] as const;
export type AllowedAppearance = (typeof ALLOWED_APPEARANCES)[number];

export const PAGE_SECTION_TYPES = [
  'HERO',
  'ABOUT',
  'SCHEDULE',
  'SPEAKERS',
  'SPONSORS',
  'VENUE',
  'FAQ',
  'CONTACT',
] as const;
export type PageSectionType = (typeof PAGE_SECTION_TYPES)[number];

export const SECTION_TYPE_LABELS: Record<PageSectionType, string> = {
  HERO: 'Hero Banner',
  ABOUT: 'About the Event',
  SCHEDULE: 'Event Schedule',
  SPEAKERS: 'Speakers / Guests',
  SPONSORS: 'Sponsors',
  VENUE: 'Venue Details',
  FAQ: 'FAQs',
  CONTACT: 'Contact Information',
};

export interface LandingPageTheme {
  primaryColor: AllowedPrimaryColor;
  fontFamily: AllowedFontFamily;
  appearance: AllowedAppearance;
}

export interface HeroContent {
  heading: string;
  subheading?: string;
  ctaLabel?: string;
  highlights?: string[];
  imageUrl?: string | null;
}

export interface AboutContent {
  heading: string;
  body: string;
  highlights?: string[];
}

export interface ScheduleContent {
  heading: string;
  items: Array<{ time: string; title: string; description?: string }>;
}

export interface SpeakersContent {
  heading: string;
  items: Array<{ name: string; role: string; bio?: string; imageUrl?: string | null }>;
}

export interface SponsorsContent {
  heading: string;
  items: Array<{
    name: string;
    tier?: string;
    logoUrl?: string | null;
    websiteUrl?: string | null;
  }>;
}

export interface VenueContent {
  heading: string;
  venueName: string;
  address?: string;
  instructions?: string;
}

export interface FaqContent {
  heading: string;
  items: Array<{ question: string; answer: string }>;
}

export interface ContactContent {
  heading: string;
  email: string;
  phone?: string;
  note?: string;
}

export type PageSectionRecord =
  | { id?: string; type: 'HERO'; position: number; isVisible: boolean; content: HeroContent }
  | { id?: string; type: 'ABOUT'; position: number; isVisible: boolean; content: AboutContent }
  | { id?: string; type: 'SCHEDULE'; position: number; isVisible: boolean; content: ScheduleContent }
  | { id?: string; type: 'SPEAKERS'; position: number; isVisible: boolean; content: SpeakersContent }
  | { id?: string; type: 'SPONSORS'; position: number; isVisible: boolean; content: SponsorsContent }
  | { id?: string; type: 'VENUE'; position: number; isVisible: boolean; content: VenueContent }
  | { id?: string; type: 'FAQ'; position: number; isVisible: boolean; content: FaqContent }
  | { id?: string; type: 'CONTACT'; position: number; isVisible: boolean; content: ContactContent };

export interface LandingPageData {
  id: string | null;
  eventId: string;
  templateKey: TemplateKey;
  theme: LandingPageTheme;
  sections: PageSectionRecord[];
  isPersisted: boolean;
  updatedAt: string | null;
}

export function createDefaultSection(
  type: PageSectionType,
  position: number,
  eventContext?: {
    title?: string;
    description?: string;
    venue?: string | null;
    bannerUrl?: string | null;
    contactEmail?: string;
    contactPhone?: string | null;
  }
): PageSectionRecord {
  switch (type) {
    case 'HERO':
      return {
        type: 'HERO',
        position,
        isVisible: true,
        content: {
          heading: eventContext?.title || 'Event Title',
          subheading: eventContext?.description?.slice(0, 180) || 'Join us for this upcoming event.',
          ctaLabel: 'Register Now',
          highlights: ['Free Registration'],
          imageUrl: eventContext?.bannerUrl ?? null,
        },
      };
    case 'ABOUT':
      return {
        type: 'ABOUT',
        position,
        isVisible: true,
        content: {
          heading: 'About the Event',
          body: eventContext?.description || 'Share key details about what attendees can expect.',
          highlights: [],
        },
      };
    case 'SCHEDULE':
      return {
        type: 'SCHEDULE',
        position,
        isVisible: true,
        content: {
          heading: 'Event Schedule',
          items: [{ time: '10:00 AM', title: 'Opening Session', description: 'Welcome remarks' }],
        },
      };
    case 'SPEAKERS':
      return {
        type: 'SPEAKERS',
        position,
        isVisible: true,
        content: {
          heading: 'Speakers & Guests',
          items: [{ name: 'Guest Speaker', role: 'Keynote Speaker', bio: '' }],
        },
      };
    case 'SPONSORS':
      return {
        type: 'SPONSORS',
        position,
        isVisible: true,
        content: {
          heading: 'Sponsors & Partners',
          items: [{ name: 'Partner Organization', tier: 'Community Partner' }],
        },
      };
    case 'VENUE':
      return {
        type: 'VENUE',
        position,
        isVisible: true,
        content: {
          heading: 'Venue Details',
          venueName: eventContext?.venue || 'Main Venue',
          address: eventContext?.venue || '',
          instructions: '',
        },
      };
    case 'FAQ':
      return {
        type: 'FAQ',
        position,
        isVisible: true,
        content: {
          heading: 'Frequently Asked Questions',
          items: [
            {
              question: 'Is registration free?',
              answer: 'Yes, all tickets for this event are completely free.',
            },
          ],
        },
      };
    case 'CONTACT':
      return {
        type: 'CONTACT',
        position,
        isVisible: true,
        content: {
          heading: 'Contact Information',
          email: eventContext?.contactEmail || 'organizer@example.com',
          phone: eventContext?.contactPhone || undefined,
          note: '',
        },
      };
  }
}

export const REGISTRATION_FIELD_TYPES = [
  'SHORT_TEXT',
  'LONG_TEXT',
  'EMAIL',
  'PHONE',
  'NUMBER',
  'DROPDOWN',
  'RADIO',
  'CHECKBOX',
  'DATE',
] as const;

export type RegistrationFieldType = (typeof REGISTRATION_FIELD_TYPES)[number];

export const FIELD_TYPE_LABELS: Record<RegistrationFieldType, string> = {
  SHORT_TEXT: 'Short Text',
  LONG_TEXT: 'Long Text',
  EMAIL: 'Email',
  PHONE: 'Phone',
  NUMBER: 'Number',
  DROPDOWN: 'Dropdown',
  RADIO: 'Radio Buttons',
  CHECKBOX: 'Checkboxes',
  DATE: 'Date',
};

export const CHOICE_FIELD_TYPES = new Set<RegistrationFieldType>([
  'DROPDOWN',
  'RADIO',
  'CHECKBOX',
]);

export interface RegistrationFieldConfig {
  id?: string;
  key: string;
  label: string;
  type: RegistrationFieldType;
  required: boolean;
  position: number;
  options: string[];
  isActive: boolean;
}
