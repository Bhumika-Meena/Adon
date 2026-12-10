import { z } from 'zod';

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

export const CHOICE_FIELD_TYPES = new Set<string>(['DROPDOWN', 'RADIO', 'CHECKBOX']);

export const registrationFieldSchema = z
  .object({
    id: z.string().uuid().optional(),
    key: z
      .string()
      .trim()
      .min(2, 'Field key must be at least 2 characters')
      .max(60, 'Field key must be at most 60 characters')
      .regex(
        /^[a-z][a-z0-9_]*$/,
        'Field key must start with a lowercase letter and contain only lowercase letters, numbers, and underscores'
      ),
    label: z
      .string()
      .trim()
      .min(1, 'Field label is required')
      .max(120, 'Field label must be at most 120 characters')
      .refine((val) => !/<\s*script\b/i.test(val), 'Label cannot contain script tags'),
    type: z.enum(REGISTRATION_FIELD_TYPES, {
      errorMap: () => ({ message: 'Unsupported registration field type' }),
    }),
    required: z.boolean().default(false),
    position: z.number().int().min(0),
    options: z
      .array(
        z
          .string()
          .trim()
          .min(1, 'Option cannot be empty')
          .max(120, 'Option must be at most 120 characters')
      )
      .max(50, 'At most 50 options are allowed')
      .optional()
      .default([]),
    isActive: z.boolean().optional().default(true),
  })
  .strict()
  .superRefine((field, ctx) => {
    if (CHOICE_FIELD_TYPES.has(field.type)) {
      if (!field.options || field.options.length === 0) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['options'],
          message: `${field.type} fields require at least one option.`,
        });
      } else {
        const seen = new Set<string>();
        for (const opt of field.options) {
          const normalized = opt.toLowerCase();
          if (seen.has(normalized)) {
            ctx.addIssue({
              code: z.ZodIssueCode.custom,
              path: ['options'],
              message: `Duplicate option "${opt}" is not allowed.`,
            });
            break;
          }
          seen.add(normalized);
        }
      }
    }
  });

export const saveRegistrationFormSchema = z
  .object({
    fields: z.array(registrationFieldSchema).max(40, 'At most 40 fields are allowed per form'),
  })
  .strict()
  .superRefine((data, ctx) => {
    const seenKeys = new Set<string>();
    data.fields.forEach((field, index) => {
      if (seenKeys.has(field.key)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['fields', index, 'key'],
          message: `Duplicate field key "${field.key}".`,
        });
      }
      seenKeys.add(field.key);
    });
  });

export type RegistrationFieldInput = z.infer<typeof registrationFieldSchema>;
export type SaveRegistrationFormInput = z.infer<typeof saveRegistrationFormSchema>;
