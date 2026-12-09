import { describe, expect, it } from 'vitest';
import {
  buildRegistrationEmailContent,
  isSmtpConfigured,
} from '../src/integrations/email/email.service';
import {
  validateAndExtractRegistrationData,
  type ActiveRegistrationFieldRecord,
} from '../src/modules/public-registrations/publicRegistrations.schema';
import { generateRegistrationCode } from '../src/utils/registrationCode';

const sampleFields: ActiveRegistrationFieldRecord[] = [
  { id: 'f1', key: 'full_name', label: 'Full Name', type: 'SHORT_TEXT', required: true, optionsJson: null },
  { id: 'f2', key: 'email', label: 'Email', type: 'EMAIL', required: true, optionsJson: null },
  { id: 'f3', key: 'phone', label: 'Phone', type: 'PHONE', required: false, optionsJson: null },
  { id: 'f4', key: 'age', label: 'Age', type: 'NUMBER', required: false, optionsJson: null },
  { id: 'f5', key: 'track', label: 'Track', type: 'DROPDOWN', required: true, optionsJson: ['Web', 'AI'] },
  { id: 'f6', key: 'topics', label: 'Topics', type: 'CHECKBOX', required: false, optionsJson: ['Cloud', 'Security'] },
];

describe('Phase 4 Registration & Email Unit Tests', () => {
  it('validates dynamic answers across field types and rejects unknown keys or bad values', () => {
    const valid = validateAndExtractRegistrationData(
      {
        ticketCategoryId: '11111111-1111-4111-8111-111111111111',
        answers: {
          full_name: 'Ada Lovelace',
          email: 'Ada@Example.com',
          phone: '+1 555-010-9999',
          age: '29',
          track: 'AI',
          topics: ['Security'],
        },
      },
      sampleFields
    );
    expect(valid.participantName).toBe('Ada Lovelace');
    expect(valid.participantEmail).toBe('ada@example.com');
    expect(valid.participantPhone).toBe('+1 555-010-9999');
    expect(valid.answerRows).toHaveLength(6);

    expect(() =>
      validateAndExtractRegistrationData(
        {
          ticketCategoryId: '11111111-1111-4111-8111-111111111111',
          answers: {
            full_name: 'Ada',
            email: 'not-an-email',
            track: 'InvalidChoice',
            unknown_key: 'injected',
          },
        },
        sampleFields
      )
    ).toThrow(/Please correct the submitted fields/);

    expect(() =>
      validateAndExtractRegistrationData(
        {
          ticketCategoryId: '11111111-1111-4111-8111-111111111111',
          answers: {
            full_name: ['array', 'for', 'text'],
            email: 'ada@example.com',
            track: 'Web',
            topics: 'string-instead-of-array',
          },
        },
        sampleFields
      )
    ).toThrow(/Please correct the submitted fields/);
  });

  it('generates collision-resistant human-friendly registration codes and safe escaped email HTML', () => {
    const code = generateRegistrationCode();
    expect(code).toMatch(/^EVT-[ABCDEFGHJKLMNPQRSTUVWXYZ23456789]{8}$/);

    const content = buildRegistrationEmailContent({
      to: 'ada@example.com',
      participantName: '<script>alert(1)</script> Ada',
      eventTitle: 'TechFest & Expo',
      eventSlug: 'techfest-expo',
      ticketName: 'General Pass',
      registrationCode: code,
      eventStartAt: new Date('2027-01-15T10:00:00Z'),
      eventEndAt: new Date('2027-01-15T18:00:00Z'),
      timezone: 'UTC',
      mode: 'OFFLINE',
      venue: 'Main Hall',
    });

    expect(content.subject).toContain('TechFest & Expo');
    expect(content.subject).toContain(code);
    expect(content.html).toContain('&lt;script&gt;alert(1)&lt;/script&gt; Ada');
    expect(content.html).not.toContain('<script>');
    expect(content.text).toContain('/event/techfest-expo');

    if (!process.env.SMTP_HOST) {
      expect(isSmtpConfigured()).toBe(false);
    }
  });
});
