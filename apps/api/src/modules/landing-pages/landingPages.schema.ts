import { z } from 'zod';

export const ALLOWED_TEMPLATE_KEYS = ['classic', 'modern'] as const;
export const ALLOWED_PRIMARY_COLORS = [
  '#0f172a',
  '#1d4ed8',
  '#047857',
  '#7c3aed',
  '#be123c',
  '#b45309',
  '#0369a1',
] as const;
export const ALLOWED_FONT_FAMILIES = ['sans', 'serif', 'mono'] as const;
export const ALLOWED_APPEARANCES = ['light', 'soft-slate', 'warm-stone'] as const;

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

const safeText = (min: number, max: number, label: string) =>
  z
    .string()
    .trim()
    .min(min, `${label} must be at least ${min} character(s)`)
    .max(max, `${label} must be at most ${max} characters`)
    .refine((val) => !/<\s*script\b/i.test(val), `${label} cannot contain script tags`);

const safeOptionalText = (max: number, label: string) =>
  z
    .string()
    .trim()
    .max(max, `${label} must be at most ${max} characters`)
    .refine((val) => !/<\s*script\b/i.test(val), `${label} cannot contain script tags`)
    .optional()
    .nullable()
    .transform((val) => (val && val.length > 0 ? val : undefined));

const safeHttpUrl = z
  .string()
  .trim()
  .max(500)
  .refine(
    (val) => val === '' || /^https?:\/\/.+/i.test(val),
    'URL must start with http:// or https://'
  )
  .optional()
  .nullable()
  .transform((val) => (val && val.length > 0 ? val : null));

export const themeSchema = z
  .object({
    primaryColor: z.enum(ALLOWED_PRIMARY_COLORS),
    fontFamily: z.enum(ALLOWED_FONT_FAMILIES),
    appearance: z.enum(ALLOWED_APPEARANCES),
  })
  .strict();

export const heroContentSchema = z
  .object({
    heading: safeText(1, 140, 'Hero heading'),
    subheading: safeOptionalText(400, 'Hero subheading'),
    ctaLabel: safeOptionalText(50, 'CTA label'),
    highlights: z.array(safeText(1, 120, 'Highlight')).max(6).optional().default([]),
    imageUrl: safeHttpUrl,
  })
  .strict();

export const aboutContentSchema = z
  .object({
    heading: safeText(1, 120, 'About heading'),
    body: safeText(1, 4000, 'About description'),
    highlights: z.array(safeText(1, 120, 'Highlight')).max(8).optional().default([]),
  })
  .strict();

export const scheduleContentSchema = z
  .object({
    heading: safeText(1, 120, 'Schedule heading'),
    items: z
      .array(
        z
          .object({
            time: safeText(1, 60, 'Time'),
            title: safeText(1, 140, 'Session title'),
            description: safeOptionalText(400, 'Session description'),
          })
          .strict()
      )
      .max(30),
  })
  .strict();

export const speakersContentSchema = z
  .object({
    heading: safeText(1, 120, 'Speakers heading'),
    items: z
      .array(
        z
          .object({
            name: safeText(1, 100, 'Speaker name'),
            role: safeText(1, 120, 'Speaker role'),
            bio: safeOptionalText(500, 'Speaker bio'),
            imageUrl: safeHttpUrl,
          })
          .strict()
      )
      .max(24),
  })
  .strict();

export const sponsorsContentSchema = z
  .object({
    heading: safeText(1, 120, 'Sponsors heading'),
    items: z
      .array(
        z
          .object({
            name: safeText(1, 100, 'Sponsor name'),
            tier: safeOptionalText(60, 'Sponsor tier'),
            logoUrl: safeHttpUrl,
            websiteUrl: safeHttpUrl,
          })
          .strict()
      )
      .max(30),
  })
  .strict();

export const venueContentSchema = z
  .object({
    heading: safeText(1, 120, 'Venue heading'),
    venueName: safeText(1, 160, 'Venue name'),
    address: safeOptionalText(300, 'Venue address'),
    instructions: safeOptionalText(1000, 'Venue instructions'),
  })
  .strict();

export const faqContentSchema = z
  .object({
    heading: safeText(1, 120, 'FAQ heading'),
    items: z
      .array(
        z
          .object({
            question: safeText(1, 200, 'Question'),
            answer: safeText(1, 1000, 'Answer'),
          })
          .strict()
      )
      .max(25),
  })
  .strict();

export const contactContentSchema = z
  .object({
    heading: safeText(1, 120, 'Contact heading'),
    email: z.string().trim().email('Contact email must be valid').max(255),
    phone: safeOptionalText(30, 'Contact phone'),
    note: safeOptionalText(400, 'Contact note'),
  })
  .strict();

export const pageSectionSchema = z.discriminatedUnion('type', [
  z.object({
    id: z.string().uuid().optional(),
    type: z.literal('HERO'),
    position: z.number().int().min(0),
    isVisible: z.boolean().default(true),
    content: heroContentSchema,
  }),
  z.object({
    id: z.string().uuid().optional(),
    type: z.literal('ABOUT'),
    position: z.number().int().min(0),
    isVisible: z.boolean().default(true),
    content: aboutContentSchema,
  }),
  z.object({
    id: z.string().uuid().optional(),
    type: z.literal('SCHEDULE'),
    position: z.number().int().min(0),
    isVisible: z.boolean().default(true),
    content: scheduleContentSchema,
  }),
  z.object({
    id: z.string().uuid().optional(),
    type: z.literal('SPEAKERS'),
    position: z.number().int().min(0),
    isVisible: z.boolean().default(true),
    content: speakersContentSchema,
  }),
  z.object({
    id: z.string().uuid().optional(),
    type: z.literal('SPONSORS'),
    position: z.number().int().min(0),
    isVisible: z.boolean().default(true),
    content: sponsorsContentSchema,
  }),
  z.object({
    id: z.string().uuid().optional(),
    type: z.literal('VENUE'),
    position: z.number().int().min(0),
    isVisible: z.boolean().default(true),
    content: venueContentSchema,
  }),
  z.object({
    id: z.string().uuid().optional(),
    type: z.literal('FAQ'),
    position: z.number().int().min(0),
    isVisible: z.boolean().default(true),
    content: faqContentSchema,
  }),
  z.object({
    id: z.string().uuid().optional(),
    type: z.literal('CONTACT'),
    position: z.number().int().min(0),
    isVisible: z.boolean().default(true),
    content: contactContentSchema,
  }),
]);

export const saveLandingPageSchema = z
  .object({
    templateKey: z.enum(ALLOWED_TEMPLATE_KEYS),
    theme: themeSchema,
    sections: z.array(pageSectionSchema).max(30, 'Maximum 30 sections per landing page'),
  })
  .strict();

export type SaveLandingPageInput = z.infer<typeof saveLandingPageSchema>;
export type LandingPageSectionInput = z.infer<typeof pageSectionSchema>;
export type LandingPageTheme = z.infer<typeof themeSchema>;
