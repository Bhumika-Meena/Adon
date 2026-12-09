'use client';

import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useEffect, useState } from 'react';
import { ArrowRight, Calendar, MapPin, Ticket } from 'lucide-react';
import { EventSectionRenderer } from '@/components/public-event/EventSectionRenderer';
import {
  ApiClientError,
  getPublicEventBySlug,
  type PublicEventDetail,
  type PublicRegistrationState,
} from '@/lib/api';

function formatEventDateRange(startIso: string, endIso: string, timezone: string): string {
  try {
    const fmt = new Intl.DateTimeFormat('en-US', {
      dateStyle: 'medium',
      timeStyle: 'short',
      timeZone: timezone,
    });
    return `${fmt.format(new Date(startIso))} — ${fmt.format(new Date(endIso))} (${timezone})`;
  } catch {
    return `${startIso} — ${endIso} (${timezone})`;
  }
}

const registrationStateCopy: Record<
  PublicRegistrationState,
  { badge: string; message: string; tone: string }
> = {
  OPEN: {
    badge: 'Registration Open',
    message: 'Select a free ticket category below to complete your registration.',
    tone: 'border-emerald-200 bg-emerald-50 text-emerald-900',
  },
  CLOSED: {
    badge: 'Registration Closed',
    message: 'The organizer has closed registrations for this event.',
    tone: 'border-slate-300 bg-slate-100 text-slate-800',
  },
  SOLD_OUT: {
    badge: 'Sold Out',
    message: 'All available seats for this event have been claimed.',
    tone: 'border-red-200 bg-red-50 text-red-900',
  },
  NOT_YET_OPEN: {
    badge: 'Opening Soon',
    message: 'Registration has not opened yet. Check ticket windows below.',
    tone: 'border-amber-200 bg-amber-50 text-amber-900',
  },
  EXPIRED: {
    badge: 'Registration Ended',
    message: 'The registration window or event schedule has ended.',
    tone: 'border-slate-300 bg-slate-100 text-slate-800',
  },
  NO_TICKETS: {
    badge: 'Tickets Unavailable',
    message: 'No active ticket categories are available for this event yet.',
    tone: 'border-slate-300 bg-slate-100 text-slate-800',
  },
};

export default function PublicEventPage() {
  const params = useParams<{ slug: string }>();
  const slug = params.slug;

  const [event, setEvent] = useState<PublicEventDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true);
      setNotFound(false);
      setError('');
      try {
        const res = await getPublicEventBySlug(slug);
        if (active) setEvent(res.event);
      } catch (err) {
        if (!active) return;
        if (err instanceof ApiClientError && err.status === 404) {
          setNotFound(true);
        } else {
          setError(err instanceof ApiClientError ? err.message : 'Unable to load event page.');
        }
      } finally {
        if (active) setLoading(false);
      }
    }
    void load();
    return () => {
      active = false;
    };
  }, [slug]);

  if (loading) {
    return (
      <main className="mx-auto max-w-5xl space-y-6 px-4 py-10">
        <div role="status" className="sr-only">
          Loading event details...
        </div>
        <div className="h-56 animate-pulse rounded-2xl bg-slate-200" />
        <div className="h-40 animate-pulse rounded-2xl bg-slate-200" />
      </main>
    );
  }

  if (notFound) {
    return (
      <main className="mx-auto flex min-h-screen max-w-xl flex-col items-center justify-center px-4 text-center">
        <h1 className="text-2xl font-semibold text-slate-900">Event Not Available</h1>
        <p className="mt-2 text-sm text-slate-600">
          This event does not exist, has not been published yet, or is no longer active.
        </p>
        <Link
          href="/"
          className="mt-6 rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800"
        >
          Return home
        </Link>
      </main>
    );
  }

  if (error || !event) {
    return (
      <main className="mx-auto max-w-xl px-4 py-16">
        <div role="alert" className="rounded-xl border border-red-200 bg-red-50 p-6 text-sm text-red-900">
          <h1 className="text-base font-semibold">Unable to Load Event</h1>
          <p className="mt-1">{error || 'An unexpected error occurred.'}</p>
        </div>
      </main>
    );
  }

  const regInfo = registrationStateCopy[event.registrationState];
  const dateLabel = formatEventDateRange(event.startAt, event.endAt, event.timezone);

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-3 px-4 py-4 sm:px-6">
          <div className="flex items-center gap-3">
            {event.logoUrl && (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={event.logoUrl}
                alt={`${event.title} logo`}
                className="h-9 w-9 rounded-lg border border-slate-200 object-cover"
              />
            )}
            <div>
              <p className="text-xs font-medium text-slate-500">
                Hosted by {event.organization.name}
              </p>
              <h1 className="text-base font-semibold text-slate-900 sm:text-lg">{event.title}</h1>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <span className={`rounded-full border px-3 py-1 text-xs font-semibold ${regInfo.tone}`}>
              {regInfo.badge}
            </span>
            {event.registrationState === 'OPEN' && (
              <Link
                href={`/event/${encodeURIComponent(event.slug)}/register`}
                className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-slate-800"
              >
                Register
                <ArrowRight aria-hidden="true" className="h-3.5 w-3.5" />
              </Link>
            )}
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-5xl space-y-8 px-4 py-8 sm:px-6">
        <div className="flex flex-wrap gap-4 rounded-xl border border-slate-200 bg-white px-5 py-3.5 text-xs text-slate-700">
          <span className="inline-flex items-center gap-1.5">
            <Calendar aria-hidden="true" className="h-4 w-4 text-slate-500" />
            {dateLabel}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <MapPin aria-hidden="true" className="h-4 w-4 text-slate-500" />
            {event.mode}
            {event.venue ? ` — ${event.venue}` : ''}
          </span>
        </div>

        <EventSectionRenderer
          templateKey={event.landingPage.templateKey}
          theme={event.landingPage.theme}
          sections={event.landingPage.sections}
          eventMeta={{ dateLabel, modeLabel: event.mode }}
          onCtaClick={() => {
            document.getElementById('tickets-section')?.scrollIntoView({ behavior: 'smooth' });
          }}
        />

        <section
          id="tickets-section"
          aria-labelledby="tickets-heading"
          className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs"
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 id="tickets-heading" className="flex items-center gap-2 text-lg font-semibold text-slate-900">
                <Ticket aria-hidden="true" className="h-5 w-5 text-slate-700" />
                Tickets &amp; Registration
              </h2>
              <p className="mt-1 text-sm text-slate-600">{regInfo.message}</p>
            </div>
            {event.eventRemainingSeats !== null && (
              <span className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-700">
                Event seats remaining: <strong>{event.eventRemainingSeats}</strong>
              </span>
            )}
          </div>

          {event.ticketCategories.length === 0 ? (
            <p className="mt-4 rounded-lg border border-dashed border-slate-300 bg-slate-50 p-5 text-center text-sm text-slate-600">
              No active ticket categories have been published yet.
            </p>
          ) : (
            <div className="mt-5 grid gap-4 sm:grid-cols-2">
              {event.ticketCategories.map((ticket) => {
                const canRegister =
                  event.registrationState === 'OPEN' && ticket.availabilityState === 'AVAILABLE';

                return (
                  <div
                    key={ticket.id}
                    className="flex flex-col justify-between rounded-xl border border-slate-200 bg-slate-50 p-4"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <h3 className="text-base font-semibold text-slate-900">{ticket.name}</h3>
                        <span className="rounded-full border border-slate-200 bg-white px-2.5 py-0.5 text-xs font-medium text-slate-700">
                          Free
                        </span>
                      </div>
                      {ticket.description && (
                        <p className="mt-1.5 text-xs text-slate-600">{ticket.description}</p>
                      )}
                      <p className="mt-3 text-xs font-medium text-slate-700">
                        {ticket.availabilityState === 'AVAILABLE' && (
                          <>{ticket.remainingSeats} seat(s) remaining</>
                        )}
                        {ticket.availabilityState === 'SOLD_OUT' && (
                          <span className="text-red-700">Sold out</span>
                        )}
                        {ticket.availabilityState === 'NOT_YET_OPEN' && (
                          <span className="text-amber-800">Opens later</span>
                        )}
                        {ticket.availabilityState === 'EXPIRED' && (
                          <span className="text-slate-600">Window closed</span>
                        )}
                      </p>
                    </div>

                    <div className="mt-4">
                      {canRegister ? (
                        <Link
                          href={`/event/${encodeURIComponent(event.slug)}/register?ticketId=${encodeURIComponent(ticket.id)}`}
                          className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800"
                        >
                          Select &amp; Register
                          <ArrowRight aria-hidden="true" className="h-3.5 w-3.5" />
                        </Link>
                      ) : (
                        <span className="inline-flex w-full items-center justify-center rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs font-medium text-slate-400">
                          Unavailable
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </main>
    </div>
  );
}
