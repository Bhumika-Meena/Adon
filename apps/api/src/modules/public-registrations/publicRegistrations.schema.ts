import type { Prisma } from '@prisma/client';
import { z } from 'zod';
import { AppError } from '../../middleware/errorHandler';

export const publicRegistrationParamsSchema = z.object({
  slug: z.string().trim().min(1).max(80),
});

export const confirmationLookupParamsSchema = z.object({
  slug: z.string().trim().min(1).max(80),
  registrationCode: z
    .string()
    .trim()
    .min(4, 'Invalid registration code')
    .max(32, 'Invalid registration code')
    .transform((v) => v.toUpperCase()),
});

const answerValueSchema = z.union([
  z.string().max(3000, 'Answer is too long'),
  z.array(z.string().max(200)).max(50, 'Too many selections'),
]);

export const submitPublicRegistrationSchema = z
  .object({
    ticketCategoryId: z.string().uuid('Please select a valid ticket category'),
    participantName: z
      .string()
      .trim()
      .min(2, 'Full name must be at least 2 characters')
      .max(120)
      .optional(),
    participantEmail: z
      .string()
      .trim()
      .email('Please enter a valid email address')
      .max(255)
      .transform((v) => v.toLowerCase())
      .optional(),
    participantPhone: z
      .string()
      .trim()
      .regex(/^[+\d\s()-]{7,25}$/, 'Please enter a valid phone number')
      .optional()
      .or(z.literal(''))
      .transform((v) => (v ? v : undefined)),
    answers: z
      .record(z.string().trim().min(1).max(60), answerValueSchema)
      .refine((obj) => Object.keys(obj).length <= 50, 'Too many submitted fields')
      .default({}),
  })
  .strict();

export type SubmitPublicRegistrationInput = z.infer<typeof submitPublicRegistrationSchema>;

export interface ActiveRegistrationFieldRecord {
  id: string;
  key: string;
  label: string;
  type: string;
  required: boolean;
  optionsJson: Prisma.JsonValue | null;
}

export interface ValidatedAnswerRow {
  registrationFieldId: string;
  valueJson: Prisma.InputJsonValue;
}

export function validateAndExtractRegistrationData(
  input: SubmitPublicRegistrationInput,
  activeFields: ActiveRegistrationFieldRecord[]
): {
  participantName: string;
  participantEmail: string;
  participantPhone: string | null;
  answerRows: ValidatedAnswerRow[];
} {
  const details: Array<{ field: string; message: string }> = [];
  const fieldByKey = new Map(activeFields.map((f) => [f.key, f]));

  // Reject any unknown or inactive field keys
  for (const submittedKey of Object.keys(input.answers)) {
    if (!fieldByKey.has(submittedKey)) {
      details.push({
        field: `answers.${submittedKey}`,
        message: `Unknown or inactive registration field "${submittedKey}".`,
      });
    }
  }

  const answerRows: ValidatedAnswerRow[] = [];
  let inferredName: string | undefined;
  let inferredEmail: string | undefined;
  let inferredPhone: string | undefined;

  for (const field of activeFields) {
    const raw = input.answers[field.key];
    const options = Array.isArray(field.optionsJson) ? (field.optionsJson as string[]) : [];

    if (field.type === 'CHECKBOX') {
      if (raw !== undefined && !Array.isArray(raw)) {
        details.push({
          field: `answers.${field.key}`,
          message: `${field.label} must be a list of selected options.`,
        });
        continue;
      }

      const selected = Array.isArray(raw)
        ? Array.from(new Set(raw.map((item) => item.trim()).filter(Boolean)))
        : [];

      if (field.required && selected.length === 0) {
        details.push({
          field: `answers.${field.key}`,
          message: `${field.label} requires at least one selection.`,
        });
        continue;
      }

      const invalidOption = selected.find((opt) => !options.includes(opt));
      if (invalidOption) {
        details.push({
          field: `answers.${field.key}`,
          message: `Invalid option "${invalidOption}" for ${field.label}.`,
        });
        continue;
      }

      if (selected.length > 0) {
        answerRows.push({
          registrationFieldId: field.id,
          valueJson: selected,
        });
      }
      continue;
    }

    if (raw !== undefined && typeof raw !== 'string') {
      details.push({
        field: `answers.${field.key}`,
        message: `${field.label} must be a text value.`,
      });
      continue;
    }

    const strVal = typeof raw === 'string' ? raw.trim() : '';

    if (field.required && !strVal) {
      details.push({
        field: `answers.${field.key}`,
        message: `${field.label} is required.`,
      });
      continue;
    }

    if (!strVal) {
      continue;
    }

    switch (field.type) {
      case 'SHORT_TEXT':
        if (strVal.length > 300) {
          details.push({
            field: `answers.${field.key}`,
            message: `${field.label} must be at most 300 characters.`,
          });
        }
        if (
          !inferredName &&
          (field.key === 'full_name' || field.key === 'name' || field.key === 'participant_name')
        ) {
          inferredName = strVal;
        }
        break;

      case 'LONG_TEXT':
        if (strVal.length > 3000) {
          details.push({
            field: `answers.${field.key}`,
            message: `${field.label} must be at most 3000 characters.`,
          });
        }
        break;

      case 'EMAIL':
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(strVal) || strVal.length > 255) {
          details.push({
            field: `answers.${field.key}`,
            message: `${field.label} must be a valid email address.`,
          });
        } else if (!inferredEmail) {
          inferredEmail = strVal.toLowerCase();
        }
        break;

      case 'PHONE':
        if (!/^[+\d\s()-]{7,25}$/.test(strVal)) {
          details.push({
            field: `answers.${field.key}`,
            message: `${field.label} must be a valid phone number.`,
          });
        } else if (!inferredPhone) {
          inferredPhone = strVal;
        }
        break;

      case 'NUMBER':
        if (!Number.isFinite(Number(strVal))) {
          details.push({
            field: `answers.${field.key}`,
            message: `${field.label} must be a valid number.`,
          });
        }
        break;

      case 'DATE':
        if (Number.isNaN(Date.parse(strVal))) {
          details.push({
            field: `answers.${field.key}`,
            message: `${field.label} must be a valid date.`,
          });
        }
        break;

      case 'DROPDOWN':
      case 'RADIO':
        if (!options.includes(strVal)) {
          details.push({
            field: `answers.${field.key}`,
            message: `Selected value is not a valid option for ${field.label}.`,
          });
        }
        break;
    }

    answerRows.push({
      registrationFieldId: field.id,
      valueJson:
        field.type === 'NUMBER' && Number.isFinite(Number(strVal)) ? Number(strVal) : strVal,
    });
  }

  // Fallback for name if not named full_name/name
  if (!inferredName) {
    const firstShortText = activeFields.find((f) => f.type === 'SHORT_TEXT');
    if (firstShortText && typeof input.answers[firstShortText.key] === 'string') {
      const candidate = (input.answers[firstShortText.key] as string).trim();
      if (candidate.length >= 2) {
        inferredName = candidate;
      }
    }
  }

  const participantName = (input.participantName ?? inferredName ?? '').trim();
  const participantEmail = (input.participantEmail ?? inferredEmail ?? '').trim().toLowerCase();
  const participantPhone = (input.participantPhone ?? inferredPhone ?? '').trim() || null;

  if (participantName.length < 2) {
    details.push({
      field: 'participantName',
      message: 'Participant name (at least 2 characters) is required.',
    });
  }

  if (!participantEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(participantEmail)) {
    details.push({
      field: 'participantEmail',
      message: 'A valid participant email address is required.',
    });
  }

  if (details.length > 0) {
    throw new AppError(400, 'VALIDATION_ERROR', 'Please correct the submitted fields.', details);
  }

  return {
    participantName,
    participantEmail,
    participantPhone,
    answerRows,
  };
}
