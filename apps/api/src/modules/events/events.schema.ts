import { z } from 'zod';

export function isValidIanaTimezone(timezone: string): boolean {
  try {
    Intl.DateTimeFormat(undefined, { timeZone: timezone });
    return true;
  } catch {
    return false;
  }
}

export const eventIdParamSchema = z.object({
  eventId: z.string().uuid('Invalid event ID'),
});

export const listEventsQuerySchema = z.object({
  status: z.enum(['DRAFT', 'PUBLISHED', 'CANCELLED', 'ARCHIVED']).optional(),
  timeframe: z.enum(['all', 'upcoming', 'past']).optional().default('all'),
  search: z.string().trim().max(120).optional(),
});

const dateField = z
  .string()
  .trim()
  .refine((val) => !Number.isNaN(Date.parse(val)), { message: 'Invalid date/time value' })
  .transform((val) => new Date(val));

const optionalTrimmed = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .nullable()
    .optional()
    .transform((val) => (val && val.length > 0 ? val : null));

const baseEventFields = {
  title: z.string().trim().min(3, 'Event title must be at least 3 characters').max(140),
  description: z.string().trim().min(10, 'Description must be at least 10 characters').max(5000),
  category: z.string().trim().min(2, 'Category must be at least 2 characters').max(80),
  mode: z.enum(['ONLINE', 'OFFLINE', 'HYBRID']),
  venue: optionalTrimmed(300),
  startAt: dateField,
  endAt: dateField,
  timezone: z
    .string()
    .trim()
    .min(1, 'Timezone is required')
    .max(80)
    .refine(isValidIanaTimezone, { message: 'Must be a valid IANA timezone (e.g., UTC, Asia/Kolkata)' }),
  organizerName: z.string().trim().min(2, 'Organizer name must be at least 2 characters').max(120),
  contactEmail: z
    .string()
    .trim()
    .email('Contact email must be valid')
    .max(255)
    .transform((val) => val.toLowerCase()),
  contactPhone: z
    .string()
    .trim()
    .regex(/^[+\d\s()-]{7,25}$/, 'Contact phone must be a valid phone number')
    .nullable()
    .optional()
    .or(z.literal(''))
    .transform((val) => (val && val.length > 0 ? val : null)),
  maxRegistrations: z.number().int().min(1, 'Maximum registrations must be at least 1').nullable().optional(),
};

export const createEventSchema = z
  .object(baseEventFields)
  .strict()
  .superRefine((data, ctx) => {
    if (data.endAt <= data.startAt) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['endAt'],
        message: 'End date/time must be after start date/time.',
      });
    }
    if ((data.mode === 'OFFLINE' || data.mode === 'HYBRID') && (!data.venue || data.venue.length < 2)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['venue'],
        message: 'Venue/location is required for offline and hybrid events.',
      });
    }
  });

export const updateEventSchema = z
  .object({
    title: baseEventFields.title.optional(),
    description: baseEventFields.description.optional(),
    category: baseEventFields.category.optional(),
    mode: baseEventFields.mode.optional(),
    venue: baseEventFields.venue,
    startAt: baseEventFields.startAt.optional(),
    endAt: baseEventFields.endAt.optional(),
    timezone: baseEventFields.timezone.optional(),
    organizerName: baseEventFields.organizerName.optional(),
    contactEmail: baseEventFields.contactEmail.optional(),
    contactPhone: baseEventFields.contactPhone,
    maxRegistrations: baseEventFields.maxRegistrations,
  })
  .strict();

export type ListEventsQuery = z.infer<typeof listEventsQuerySchema>;
export type CreateEventInput = z.infer<typeof createEventSchema>;
export type UpdateEventInput = z.infer<typeof updateEventSchema>;

export const publishEventSchema = z
  .object({
    slug: z
      .string()
      .trim()
      .min(2)
      .max(64)
      .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'Slug must contain lowercase letters, numbers, and hyphens only')
      .optional(),
  })
  .strict()
  .optional()
  .default({});

export type PublishEventInput = z.infer<typeof publishEventSchema>;
