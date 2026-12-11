import Link from 'next/link';
import {
  ArrowRight,
  CalendarDays,
  ClipboardList,
  LayoutTemplate,
  ShieldCheck,
  Ticket,
  Users,
} from 'lucide-react';
import { LandingHeader } from '@/components/home/LandingHeader';
import { ProductPreviewShowcase } from '@/components/home/ProductPreviewShowcase';

const secondaryCapabilities = [
  {
    title: 'Custom Landing Page Builder',
    description:
      'Compose polished event pages from 8 structured section types—Hero, About, Schedule, Speakers, Sponsors, Venue, FAQ, and Contact—with Up/Down ordering, show/hide toggles, and allowlisted themes.',
    detail: 'Previewed and published with the same shared renderer.',
    icon: LayoutTemplate,
  },
  {
    title: 'Dynamic Registration Form Builder',
    description:
      'Build event-specific attendee forms across 9 field types including short/long text, email, phone, numbers, dates, dropdowns, radios, and checkboxes with server-enforced validation.',
    detail: 'Preserves submitted answers even if form fields are later archived.',
    icon: ClipboardList,
  },
  {
    title: 'Ticket & Capacity Management',
    description:
      'Create free ticket categories with independent capacities and registration windows. Atomic database seat reservations prevent overselling during concurrent signups.',
    detail: 'Generates collision-safe EVT- codes and confirmation summaries.',
    icon: Ticket,
  },
  {
    title: 'Participant Management',
    description:
      'Search registered attendees by name, email, phone, or code, filter by ticket tier or registration date, inspect full form answers, and export filtered CSV files safely.',
    detail: 'Applies formula-injection escaping on downloaded CSV cells.',
    icon: Users,
  },
  {
    title: 'Platform Governance',
    description:
      'Separate Platform Administrator workspace monitors organization accounts, toggles organization access, enforces event takedowns with mandatory reasons, and keeps audit logs.',
    detail: 'Isolated admin authentication separate from tenant workspaces.',
    icon: ShieldCheck,
  },
];

const workflowSteps = [
  {
    step: '01',
    title: 'Create your event & customize builders',
    description:
      'Sign up as an organization, define schedule, timezone, and venue details, configure landing sections, design registration questions, and add free ticket tiers.',
  },
  {
    step: '02',
    title: 'Publish your shareable /event/[slug] page',
    description:
      'Validate readiness and publish to generate a clean public URL showing only visible sections, active ticket counts, and open registration state.',
  },
  {
    step: '03',
    title: 'Collect bookings & export participants',
    description:
      'Visitors receive verified confirmation codes and optional email updates while organizers search registrations and export filtered CSV records.',
  },
];

export default function HomePage() {
  return (
    <div className="flex min-h-screen flex-col bg-slate-50 text-slate-900">
      <LandingHeader />

      <main id="main-content" tabIndex={-1} className="flex-1 focus:outline-none">
        <section className="border-b border-slate-200 bg-white">
          <div className="mx-auto grid max-w-6xl gap-10 px-4 py-14 sm:px-6 lg:grid-cols-12 lg:items-center lg:py-20">
            <div className="space-y-6 lg:col-span-6">
              <span className="inline-flex items-center rounded-full border border-slate-200 bg-slate-100 px-3 py-1 text-xs font-medium text-slate-700">
                Multi-Tenant Event &amp; Registration Platform
              </span>

              <h1 className="text-3xl font-semibold tracking-tight text-slate-900 sm:text-5xl sm:leading-tight">
                Run custom event pages, registration forms, and attendee management in one workspace.
              </h1>

              <p className="max-w-xl text-base leading-relaxed text-slate-600 sm:text-lg">
                Adon gives organizations everything needed to create and publish events, customize
                structured landing pages, configure dynamic registration forms, enforce free ticket
                capacity limits, and track participants cleanly.
              </p>

              <div className="flex flex-wrap items-center gap-3">
                <Link
                  href="/register"
                  className="inline-flex items-center gap-2 rounded-lg bg-slate-900 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-slate-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-900"
                >
                  Register Organization
                  <ArrowRight aria-hidden="true" className="h-4 w-4" />
                </Link>
                <Link
                  href="/login"
                  className="inline-flex items-center rounded-lg border border-slate-300 bg-white px-5 py-2.5 text-sm font-medium text-slate-800 transition hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-900"
                >
                  Organization Login
                </Link>
              </div>

              <div className="flex flex-wrap items-center gap-x-5 gap-y-2 pt-1 text-xs text-slate-600">
                <span>Free event registrations</span>
                <span aria-hidden="true">&bull;</span>
                <span>Strict tenant isolation</span>
                <span aria-hidden="true">&bull;</span>
                <Link
                  href="/admin/login"
                  className="font-medium text-slate-800 underline decoration-slate-300 underline-offset-4 hover:text-slate-950"
                >
                  Platform Admin Login
                </Link>
              </div>
            </div>

            <div className="lg:col-span-6">
              <ProductPreviewShowcase />
            </div>
          </div>
        </section>

        <section id="features" className="mx-auto max-w-6xl px-4 py-14 sm:px-6 sm:py-16">
          <div className="max-w-2xl space-y-2">
            <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              Platform Capabilities
            </span>
            <h2 className="text-2xl font-semibold tracking-tight text-slate-900 sm:text-3xl">
              Built around the complete organization and visitor workflow
            </h2>
            <p className="text-sm leading-relaxed text-slate-600 sm:text-base">
              Every module works together inside one multi-tenant workspace—from initial event setup
              to public registration and filtered CSV export.
            </p>
          </div>

          <div className="mt-8 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            <article className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-6 shadow-xs lg:col-span-2">
              <div>
                <div className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-slate-200 bg-slate-50 text-slate-900">
                  <CalendarDays aria-hidden="true" className="h-5 w-5" />
                </div>
                <h3 className="mt-4 text-lg font-semibold text-slate-900">Event Management</h3>
                <p className="mt-2 max-w-2xl text-sm leading-relaxed text-slate-600">
                  Create and manage online, offline, or hybrid events with IANA timezone-aware
                  schedules, banner and logo assets, unique auto-generated URL slugs, and explicit
                  lifecycle controls (`DRAFT`, `PUBLISHED`, `CANCELLED`) separate from registration
                  `OPEN`/`CLOSED` state.
                </p>
              </div>

              <div className="mt-6 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-4 text-xs text-slate-600">
                <span className="rounded-full border border-slate-200 bg-slate-50 px-2.5 py-0.5 font-medium text-slate-700">
                  Tenant-scoped dashboard
                </span>
                <span className="rounded-full border border-slate-200 bg-slate-50 px-2.5 py-0.5 font-medium text-slate-700">
                  Collision-safe slugs
                </span>
                <span className="rounded-full border border-slate-200 bg-slate-50 px-2.5 py-0.5 font-medium text-slate-700">
                  Registration history protection
                </span>
              </div>
            </article>

            {secondaryCapabilities.map((item) => {
              const Icon = item.icon;
              return (
                <article
                  key={item.title}
                  className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-6 shadow-xs"
                >
                  <div>
                    <div className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-slate-200 bg-slate-50 text-slate-900">
                      <Icon aria-hidden="true" className="h-5 w-5" />
                    </div>
                    <h3 className="mt-4 text-base font-semibold text-slate-900">{item.title}</h3>
                    <p className="mt-2 text-sm leading-relaxed text-slate-600">
                      {item.description}
                    </p>
                  </div>
                  <p className="mt-5 border-t border-slate-100 pt-3 text-xs font-medium text-slate-500">
                    {item.detail}
                  </p>
                </article>
              );
            })}
          </div>
        </section>

        <section id="workflow" className="border-y border-slate-200 bg-white">
          <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6 sm:py-16">
            <div className="max-w-2xl space-y-2">
              <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                How It Works
              </span>
              <h2 className="text-2xl font-semibold tracking-tight text-slate-900 sm:text-3xl">
                From organization signup to verified registration confirmation
              </h2>
            </div>

            <ol className="mt-8 grid gap-4 md:grid-cols-3">
              {workflowSteps.map((step) => (
                <li
                  key={step.step}
                  className="rounded-xl border border-slate-200 bg-slate-50 p-6"
                >
                  <span className="font-mono text-xs font-semibold text-slate-500">
                    STEP {step.step}
                  </span>
                  <h3 className="mt-2 text-base font-semibold text-slate-900">{step.title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-slate-600">{step.description}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        <section className="mx-auto max-w-6xl px-4 py-14 sm:px-6 sm:py-16">
          <div className="flex flex-col items-start justify-between gap-6 rounded-xl border border-slate-200 bg-white p-6 shadow-xs sm:p-8 lg:flex-row lg:items-center">
            <div className="max-w-2xl space-y-2">
              <h2 className="text-xl font-semibold tracking-tight text-slate-900 sm:text-2xl">
                Ready to publish your next event with Adon?
              </h2>
              <p className="text-sm text-slate-600">
                Create an organization workspace to configure your landing page, registration form,
                and free ticket categories.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <Link
                href="/register"
                className="inline-flex items-center gap-2 rounded-lg bg-slate-900 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-slate-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-900"
              >
                Register Organization
                <ArrowRight aria-hidden="true" className="h-4 w-4" />
              </Link>
              <Link
                href="/login"
                className="inline-flex items-center rounded-lg border border-slate-300 bg-white px-5 py-2.5 text-sm font-medium text-slate-800 transition hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-900"
              >
                Organization Login
              </Link>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-slate-200 bg-white">
        <div className="mx-auto flex max-w-6xl flex-col justify-between gap-4 px-4 py-6 text-xs text-slate-600 sm:flex-row sm:items-center sm:px-6">
          <div>
            <span className="font-semibold text-slate-900">Adon</span> &bull; Multi-Tenant Event
            Management &amp; Registration Platform
          </div>
          <nav aria-label="Footer" className="flex flex-wrap items-center gap-4">
            <Link href="/register" className="hover:text-slate-900">
              Register Organization
            </Link>
            <Link href="/login" className="hover:text-slate-900">
              Organization Login
            </Link>
            <Link href="/admin/login" className="hover:text-slate-900">
              Admin Login
            </Link>
            <Link href="/health" className="hover:text-slate-900">
              System Health
            </Link>
          </nav>
        </div>
      </footer>
    </div>
  );
}
