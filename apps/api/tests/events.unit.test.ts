import { describe, expect, it } from 'vitest';
import { createEventSchema, isValidIanaTimezone } from '../src/modules/events/events.schema';
import { slugifyTitle } from '../src/utils/slug';

describe('Phase 2 Event Unit Tests', () => {
  it('slugifies titles cleanly into readable URL slugs', () => {
    expect(slugifyTitle('TechFest 2027 — Global Edition!')).toBe('techfest-2027-global-edition');
    expect(slugifyTitle('Café & AI Summit')).toBe('cafe-ai-summit');
    expect(slugifyTitle('   ***   ')).toBe('event');
  });

  it('validates IANA timezones and online/offline venue rules', () => {
    expect(isValidIanaTimezone('UTC')).toBe(true);
    expect(isValidIanaTimezone('Asia/Kolkata')).toBe(true);
    expect(isValidIanaTimezone('Mars/Olympus_Mons')).toBe(false);

    const startAt = new Date(Date.now() + 86400000).toISOString();
    const endAt = new Date(Date.now() + 2 * 86400000).toISOString();

    const offlineNoVenue = createEventSchema.safeParse({
      title: 'Offline Summit',
      description: 'Annual community summit with workshops.',
      category: 'Conference',
      mode: 'OFFLINE',
      startAt,
      endAt,
      timezone: 'UTC',
      organizerName: 'Org Team',
      contactEmail: 'team@example.com',
    });
    expect(offlineNoVenue.success).toBe(false);

    const onlineNoVenue = createEventSchema.safeParse({
      title: 'Online Webinar',
      description: 'Virtual developer keynote session.',
      category: 'Webinar',
      mode: 'ONLINE',
      startAt,
      endAt,
      timezone: 'UTC',
      organizerName: 'Org Team',
      contactEmail: 'team@example.com',
    });
    expect(onlineNoVenue.success).toBe(true);
  });
});
