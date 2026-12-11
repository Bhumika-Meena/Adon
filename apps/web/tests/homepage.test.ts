import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';

vi.mock('next/link', () => ({
  default: ({
    href,
    children,
    ...props
  }: {
    href: string;
    children: React.ReactNode;
    [key: string]: unknown;
  }) => React.createElement('a', { href, ...props }, children),
}));

import HealthPage from '../src/app/health/page';
import HomePage from '../src/app/page';

describe('Public Marketing Homepage & Preserved Health Route Tests', () => {
  it('renders Adon marketing homepage with semantic landmarks, valid routes, capabilities, and accurate claims', () => {
    const html = renderToStaticMarkup(React.createElement(HomePage));

    // Semantic landmarks and skip link
    expect(html).toContain('<header');
    expect(html).toContain('<main id="main-content"');
    expect(html).toContain('<footer');
    expect(html).toContain('href="#main-content"');

    // Single H1
    const h1Count = (html.match(/<h1\b/g) ?? []).length;
    expect(h1Count).toBe(1);

    // Adon branding and valid routes only
    expect(html).toContain('Adon');
    expect(html).toContain('href="/register"');
    expect(html).toContain('href="/login"');
    expect(html).toContain('href="/admin/login"');
    expect(html).toContain('href="/health"');

    // Public discovery route does not exist, so "Explore Events" must not appear
    expect(html).not.toContain('Explore Events');
    expect(html).not.toContain('Browse events');

    // Core capability sections
    expect(html).toContain('Event Management');
    expect(html).toContain('Custom Landing Page Builder');
    expect(html).toContain('Dynamic Registration Form Builder');
    expect(html).toContain('Ticket &amp; Capacity Management');
    expect(html).toContain('Participant Management');

    // Do not advertise deferred features
    expect(html.toLowerCase()).not.toContain('qr check-in');
    expect(html.toLowerCase()).not.toContain('payment gateway');
    expect(html.toLowerCase()).not.toContain('revenue chart');
  });

  it('preserves the runtime health page at /health', () => {
    const html = renderToStaticMarkup(React.createElement(HealthPage));
    expect(html).toContain('Platform Foundation Status');
    expect(html).toContain('Recheck health');
    expect(html).toContain('href="/"');
  });
});
