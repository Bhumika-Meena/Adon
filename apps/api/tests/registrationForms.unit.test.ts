import { describe, expect, it } from 'vitest';
import { saveRegistrationFormSchema } from '../src/modules/registration-forms/registrationForms.schema';

describe('Phase 3 Registration Form Schema Unit Tests', () => {
  it('accepts all 9 supported field types with valid options', () => {
    const valid = saveRegistrationFormSchema.safeParse({
      fields: [
        { key: 'full_name', label: 'Full Name', type: 'SHORT_TEXT', required: true, position: 0 },
        { key: 'bio', label: 'Bio', type: 'LONG_TEXT', required: false, position: 1 },
        { key: 'email', label: 'Email', type: 'EMAIL', required: true, position: 2 },
        { key: 'phone', label: 'Phone', type: 'PHONE', required: false, position: 3 },
        { key: 'age', label: 'Age', type: 'NUMBER', required: false, position: 4 },
        {
          key: 'track',
          label: 'Track',
          type: 'DROPDOWN',
          required: true,
          position: 5,
          options: ['Web', 'Cloud'],
        },
        {
          key: 'tshirt',
          label: 'T-Shirt Size',
          type: 'RADIO',
          required: false,
          position: 6,
          options: ['S', 'M', 'L'],
        },
        {
          key: 'topics',
          label: 'Topics',
          type: 'CHECKBOX',
          required: false,
          position: 7,
          options: ['AI', 'Security'],
        },
        { key: 'dob', label: 'Date of Birth', type: 'DATE', required: false, position: 8 },
      ],
    });
    expect(valid.success).toBe(true);
  });

  it('rejects duplicate keys, unsupported field types, and invalid choice options', () => {
    const dupKeys = saveRegistrationFormSchema.safeParse({
      fields: [
        { key: 'email', label: 'Email 1', type: 'EMAIL', required: true, position: 0 },
        { key: 'email', label: 'Email 2', type: 'EMAIL', required: true, position: 1 },
      ],
    });
    expect(dupKeys.success).toBe(false);

    const unsupported = saveRegistrationFormSchema.safeParse({
      fields: [{ key: 'resume', label: 'Resume', type: 'FILE_UPLOAD', required: true, position: 0 }],
    });
    expect(unsupported.success).toBe(false);

    const missingOptions = saveRegistrationFormSchema.safeParse({
      fields: [{ key: 'track', label: 'Track', type: 'DROPDOWN', required: true, position: 0, options: [] }],
    });
    expect(missingOptions.success).toBe(false);

    const dupOptions = saveRegistrationFormSchema.safeParse({
      fields: [
        {
          key: 'track',
          label: 'Track',
          type: 'RADIO',
          required: true,
          position: 0,
          options: ['Web', 'web'],
        },
      ],
    });
    expect(dupOptions.success).toBe(false);
  });
});
