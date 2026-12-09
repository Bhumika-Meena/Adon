import { z } from 'zod';

const optionalTrimmedString = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .optional()
    .or(z.literal(''))
    .transform((value) => (value ? value : undefined));

export const organizationRegisterSchema = z
  .object({
    name: z.string().trim().min(2, 'Organization name must be at least 2 characters').max(120),
    email: z
      .string()
      .trim()
      .email('Please provide a valid email address')
      .max(255)
      .transform((value) => value.toLowerCase()),
    phone: z
      .string()
      .trim()
      .regex(/^[+\d\s()-]{7,25}$/, 'Please provide a valid phone number'),
    password: z
      .string()
      .min(8, 'Password must be at least 8 characters')
      .max(128, 'Password must be at most 128 characters'),
    description: optionalTrimmedString(1000),
    logoUrl: z
      .string()
      .trim()
      .url('Logo URL must be a valid URL')
      .max(500)
      .optional()
      .or(z.literal(''))
      .transform((value) => (value ? value : undefined)),
  })
  .strict();

export const loginSchema = z
  .object({
    email: z
      .string()
      .trim()
      .email('Please provide a valid email address')
      .max(255)
      .transform((value) => value.toLowerCase()),
    password: z.string().min(1, 'Password is required').max(128),
  })
  .strict();

export type OrganizationRegisterInput = z.infer<typeof organizationRegisterSchema>;
export type LoginInput = z.infer<typeof loginSchema>;
