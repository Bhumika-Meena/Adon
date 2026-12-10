import { z } from 'zod';

export const registrationIdParamSchema = z.object({
  eventId: z.string().uuid('Invalid event ID'),
  registrationId: z.string().uuid('Invalid registration ID'),
});

function parseDateBoundary(raw: string, boundary: 'start' | 'end'): Date {
  const trimmed = raw.trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
    return new Date(`${trimmed}T${boundary === 'start' ? '00:00:00.000' : '23:59:59.999'}Z`);
  }
  return new Date(trimmed);
}

const optionalDateParam = (boundary: 'start' | 'end') =>
  z
    .string()
    .trim()
    .optional()
    .refine((val) => !val || !Number.isNaN(Date.parse(val)), {
      message: 'Invalid date filter format',
    })
    .transform((val) => (val ? parseDateBoundary(val, boundary) : undefined));

const baseParticipantFilterFields = {
  search: z
    .string()
    .trim()
    .max(120, 'Search query must be at most 120 characters')
    .optional()
    .transform((val) => (val && val.length > 0 ? val : undefined)),
  ticketCategoryId: z
    .string()
    .trim()
    .optional()
    .refine((val) => !val || z.string().uuid().safeParse(val).success, {
      message: 'Invalid ticket category ID filter',
    })
    .transform((val) => (val && val.length > 0 ? val : undefined)),
  dateFrom: optionalDateParam('start'),
  dateTo: optionalDateParam('end'),
};

export const participantFilterQuerySchema = z
  .object(baseParticipantFilterFields)
  .superRefine((data, ctx) => {
    if (data.dateFrom && data.dateTo && data.dateTo < data.dateFrom) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['dateTo'],
        message: 'End date filter must be on or after start date filter.',
      });
    }
  });

export const listParticipantsQuerySchema = z
  .object({
    ...baseParticipantFilterFields,
    page: z.coerce
      .number()
      .int('Page must be an integer')
      .min(1, 'Page must be at least 1')
      .max(10000, 'Page is out of range')
      .default(1),
    limit: z.coerce
      .number()
      .int('Limit must be an integer')
      .min(1, 'Limit must be at least 1')
      .max(100, 'Limit must not exceed 100')
      .default(20),
  })
  .superRefine((data, ctx) => {
    if (data.dateFrom && data.dateTo && data.dateTo < data.dateFrom) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['dateTo'],
        message: 'End date filter must be on or after start date filter.',
      });
    }
  });

export type ParticipantFilterQuery = z.infer<typeof participantFilterQuerySchema>;
export type ListParticipantsQuery = z.infer<typeof listParticipantsQuerySchema>;
