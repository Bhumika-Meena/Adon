import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { DynamicRegistrationForm } from '../src/components/public-event/DynamicRegistrationForm';
import { EventSectionRenderer } from '../src/components/public-event/EventSectionRenderer';

describe('Phase 3 Shared Public Rendering Component Tests', () => {
  it('preserves section order, omits hidden sections, survives unsupported types, and escapes HTML', () => {
    const html = renderToStaticMarkup(
      React.createElement(EventSectionRenderer, {
        templateKey: 'classic',
        theme: {
          primaryColor: '#1d4ed8',
          fontFamily: 'sans',
          appearance: 'light',
        },
        sections: [
          {
            id: 's3',
            type: 'CONTACT',
            position: 2,
            isVisible: true,
            content: { heading: 'Reach Us', email: 'team@example.com' },
          },
          {
            id: 's-hidden',
            type: 'FAQ',
            position: 1,
            isVisible: false,
            content: {
              heading: 'Secret Hidden FAQ',
              items: [{ question: 'Hidden Q', answer: 'Hidden A' }],
            },
          },
          {
            id: 's-unsupported',
            type: 'LEGACY_WIDGET_UNKNOWN',
            position: 3,
            isVisible: true,
            content: { foo: 'bar' },
          },
          {
            id: 's1',
            type: 'HERO',
            position: 0,
            isVisible: true,
            content: {
              heading: '<script>alert("xss")</script> Summit',
              subheading: 'First visible section',
              highlights: [],
            },
          },
        ],
      })
    );

    // Hidden section is omitted
    expect(html).not.toContain('Secret Hidden FAQ');
    // Unsupported section does not crash and produces no error
    expect(html).not.toContain('LEGACY_WIDGET_UNKNOWN');
    // Arbitrary HTML is escaped, never executed as <script>
    expect(html).not.toContain('<script>');
    expect(html).toContain('&lt;script&gt;alert(&quot;xss&quot;)&lt;/script&gt; Summit');
    // Section order (HERO position 0 before CONTACT position 2) is preserved
    expect(html.indexOf('First visible section')).toBeLessThan(html.indexOf('Reach Us'));
  });

  it('renders matching controls in position order from dynamic registration form schema', () => {
    const html = renderToStaticMarkup(
      React.createElement(DynamicRegistrationForm, {
        isPreview: true,
        fields: [
          {
            key: 'track',
            label: 'Preferred Track',
            type: 'DROPDOWN',
            required: true,
            position: 1,
            options: ['Frontend', 'Backend'],
            isActive: true,
          },
          {
            key: 'full_name',
            label: 'Full Name',
            type: 'SHORT_TEXT',
            required: true,
            position: 0,
            options: [],
            isActive: true,
          },
          {
            key: 'archived_field',
            label: 'Archived Hidden Field',
            type: 'SHORT_TEXT',
            required: false,
            position: 2,
            options: [],
            isActive: false,
          },
          {
            key: 'interests',
            label: 'Interests',
            type: 'CHECKBOX',
            required: false,
            position: 3,
            options: ['AI', 'Security'],
            isActive: true,
          },
        ],
      })
    );

    expect(html).toContain('name="full_name"');
    expect(html).toContain('type="text"');
    expect(html).toContain('<select');
    expect(html).toContain('name="track"');
    expect(html).toContain('<option value="Frontend">Frontend</option>');
    expect(html).toContain('type="checkbox"');
    expect(html).toContain('name="interests"');
    expect(html).not.toContain('Archived Hidden Field');
    // Order: full_name (pos 0) before track (pos 1) before interests (pos 3)
    expect(html.indexOf('full_name')).toBeLessThan(html.indexOf('Preferred Track'));
    expect(html.indexOf('Preferred Track')).toBeLessThan(html.indexOf('Interests'));
  });
});
