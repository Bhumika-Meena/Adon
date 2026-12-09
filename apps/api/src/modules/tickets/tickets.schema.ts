import { z } from 'zod';

export const ticketParamsSchema = z.object({
  eventId: z.string().uuid('Invalid event ID'),
  ticketId: z.string().uuid('Invalid ticket category ID'),
});

const optionalDateField = z
  .string()
  .trim()
  .refine((val) => !Number.isNaN(Date.parse(val)), { message: 'Invalid date/time value' })
  .transform((val) => new Date(val))
  .nullable()
  .optional();

const optionalDescription = z
  .string()
  .trim()
  .max(500)
  .nullable()
  .optional()
  .transform((val) => (val && val.length > 0 ? val : null));

export const createTicketSchema = z
  .object({
    name: z.string().trim().min(2, 'Ticket category name must be at least 2 characters').max(80),
    description: optionalDescription,
    capacity: z.number().int().min(1, 'Capacity must be at least 1'),
    registrationStartAt: optionalDateField,
    registrationEndAt: optionalDateField,
    isActive: z.boolean().optional().default(true),
  })
  .strict()
  .superRefine((data, ctx) => {
    if (
      data.registrationStartAt &&
      data.registrationEndAt &&
      data.registrationEndAt <= data.registrationStartAt
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['registrationEndAt'],
        message: 'Registration end date must be after registration start date.',
      });
    }
  });

export const updateTicketSchema = z
  .object({
    name: z.string().trim().min(2, 'Ticket category name must be at least 2 characters').max(80).optional(),
    description: optionalDescription,
    capacity: z.number().int().min(1, 'Capacity must be at least 1').optional(),
    registrationStartAt: optionalDateField,
    registrationEndAt: optionalDateField,
    isActive: z.boolean().optional(),
  })
  .strict();

export type CreateTicketInput = z.infer<typeof createTicketSchema>;
export type UpdateTicketInput = z.infer<typeof updateTicketSchema>;
