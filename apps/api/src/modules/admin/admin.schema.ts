import { z } from 'zod';

export const adminOrganizationIdParamSchema = z.object({
  organizationId: z.string().uuid('Invalid organization ID'),
});

export const adminEventIdParamSchema = z.object({
  eventId: z.string().uuid('Invalid event ID'),
});

const paginationFields = {
  page: z.coerce
    .number()
    .int('Page must be an integer')
    .min(1, 'Page must be at least 1')
    .max(10000)
    .default(1),
  limit: z.coerce
    .number()
    .int('Limit must be an integer')
    .min(1, 'Limit must be at least 1')
    .max(100)
    .default(20),
};

export const listAdminOrganizationsQuerySchema = z.object({
  ...paginationFields,
  search: z
    .string()
    .trim()
    .max(120)
    .optional()
    .transform((val) => (val && val.length > 0 ? val : undefined)),
  status: z.enum(['ACTIVE', 'INACTIVE']).optional(),
});

export const updateOrganizationStatusSchema = z
  .object({
    status: z.enum(['ACTIVE', 'INACTIVE']),
    reason: z
      .string()
      .trim()
      .max(500, 'Reason must be at most 500 characters')
      .optional()
      .transform((val) => (val && val.length > 0 ? val : undefined)),
  })
  .strict();

export const listAdminEventsQuerySchema = z.object({
  ...paginationFields,
  search: z
    .string()
    .trim()
    .max(120)
    .optional()
    .transform((val) => (val && val.length > 0 ? val : undefined)),
  status: z.enum(['DRAFT', 'PUBLISHED', 'CANCELLED', 'ARCHIVED']).optional(),
  organizationId: z
    .string()
    .trim()
    .optional()
    .refine((val) => !val || z.string().uuid().safeParse(val).success, {
      message: 'Invalid organization ID filter',
    })
    .transform((val) => (val && val.length > 0 ? val : undefined)),
  takenDown: z.enum(['all', 'only', 'active']).optional().default('all'),
});

export const takedownEventSchema = z
  .object({
    reason: z
      .string()
      .trim()
      .min(5, 'Takedown reason must be at least 5 characters')
      .max(500, 'Takedown reason must be at most 500 characters'),
  })
  .strict();

export const listAdminAuditLogsQuerySchema = z.object({
  ...paginationFields,
  action: z
    .enum(['ACTIVATE_ORGANIZATION', 'DEACTIVATE_ORGANIZATION', 'TAKEDOWN_EVENT', 'RESTORE_EVENT'])
    .optional(),
  targetType: z.enum(['ORGANIZATION', 'EVENT']).optional(),
});

export type ListAdminOrganizationsQuery = z.infer<typeof listAdminOrganizationsQuerySchema>;
export type UpdateOrganizationStatusInput = z.infer<typeof updateOrganizationStatusSchema>;
export type ListAdminEventsQuery = z.infer<typeof listAdminEventsQuerySchema>;
export type TakedownEventInput = z.infer<typeof takedownEventSchema>;
export type ListAdminAuditLogsQuery = z.infer<typeof listAdminAuditLogsQuerySchema>;
