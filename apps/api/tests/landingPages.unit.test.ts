import { describe, expect, it } from 'vitest';
import { saveLandingPageSchema } from '../src/modules/landing-pages/landingPages.schema';

describe('Phase 3 Landing Page Schema Unit Tests', () => {
  it('accepts valid theme allowlists and all 8 typed sections', () => {
    const parsed = saveLandingPageSchema.safeParse({
      templateKey: 'classic',
      theme: {
        primaryColor: '#1d4ed8',
        fontFamily: 'sans',
        appearance: 'light',
      },
      sections: [
        { type: 'HERO', position: 0, isVisible: true, content: { heading: 'Summit 2027', highlights: [] } },
        { type: 'ABOUT', position: 1, isVisible: true, content: { heading: 'About', body: 'Details', highlights: [] } },
        { type: 'SCHEDULE', position: 2, isVisible: true, content: { heading: 'Schedule', items: [{ time: '09:00', title: 'Keynote' }] } },
        { type: 'SPEAKERS', position: 3, isVisible: true, content: { heading: 'Speakers', items: [{ name: 'Ada', role: 'CTO' }] } },
        { type: 'SPONSORS', position: 4, isVisible: true, content: { heading: 'Sponsors', items: [{ name: 'Acme', tier: 'Gold' }] } },
        { type: 'VENUE', position: 5, isVisible: true, content: { heading: 'Venue', venueName: 'Hall A' } },
        { type: 'FAQ', position: 6, isVisible: true, content: { heading: 'FAQ', items: [{ question: 'Free?', answer: 'Yes' }] } },
        { type: 'CONTACT', position: 7, isVisible: true, content: { heading: 'Contact', email: 'org@example.com' } },
      ],
    });
    expect(parsed.success).toBe(true);
  });

  it('rejects unsafe theme colors, unsafe fonts, script tags, javascript URLs, and invalid section types', () => {
    const badColor = saveLandingPageSchema.safeParse({
      templateKey: 'classic',
      theme: { primaryColor: 'red; background:url(javascript:1)', fontFamily: 'sans', appearance: 'light' },
      sections: [],
    });
    expect(badColor.success).toBe(false);

    const badFont = saveLandingPageSchema.safeParse({
      templateKey: 'classic',
      theme: { primaryColor: '#0f172a', fontFamily: 'Comic Sans MS', appearance: 'light' },
      sections: [],
    });
    expect(badFont.success).toBe(false);

    const scriptContent = saveLandingPageSchema.safeParse({
      templateKey: 'classic',
      theme: { primaryColor: '#0f172a', fontFamily: 'sans', appearance: 'light' },
      sections: [
        { type: 'ABOUT', position: 0, isVisible: true, content: { heading: 'About', body: '<script>alert(1)</script>' } },
      ],
    });
    expect(scriptContent.success).toBe(false);

    const badSectionType = saveLandingPageSchema.safeParse({
      templateKey: 'classic',
      theme: { primaryColor: '#0f172a', fontFamily: 'sans', appearance: 'light' },
      sections: [{ type: 'CUSTOM_HTML', position: 0, isVisible: true, content: {} }],
    });
    expect(badSectionType.success).toBe(false);
  });
});
