'use client';

import Link from 'next/link';
import { useParams, useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useEffect, useState, type FormEvent } from 'react';
import { Calendar, CheckCircle2, Mail, MapPin, Search, Ticket } from 'lucide-react';
import {
  ApiClientError,
  getPublicRegistrationConfirmation,
  type PublicRegistrationConfirmation,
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

function ConfirmationContent() {
  const params = useParams<{ slug: string }>();
  const searchParams = useSearchParams();
  const router = useRouter();
  const slug = params.slug;
  const codeFromQuery = (searchParams.get('code') ?? '').trim();

  const [lookupInput, setLookupInput] = useState(codeFromQuery);
  const [confirmation, setConfirmation] = useState<PublicRegistrationConfirmation | null>(null);
  const [loading, setLoading] = useState(Boolean(codeFromQuery));
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    async function load() {
      if (!codeFromQuery) {
        setLoading(false);
        setConfirmation(null);
        return;
      }

      setLoading(true);
      setError('');
      try {
        const res = await getPublicRegistrationConfirmation(slug, codeFromQuery);
        if (active) setConfirmation(res.confirmation);
      } catch (err) {
        if (!active) return;
        setConfirmation(null);
        setError(
          err instanceof ApiClientError
            ? err.message
            : 'Unable to verify registration confirmation.'
        );
      } finally {
        if (active) setLoading(false);
      }
    }
    void load();
    return () => {
      active = false;
    };
  }, [slug, codeFromQuery]);

  function handleLookupSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const cleaned = lookupInput.trim().toUpperCase();
    if (!cleaned) return;
    router.replace(
      `/event/${encodeURIComponent(slug)}/confirmation?code=${encodeURIComponent(cleaned)}`
    );
  }

  return (
    <main className="mx-auto max-w-xl px-4 py-12 sm:px-6">
      {loading && (
        <div role="status" className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-600">
          Verifying registration confirmation...
        </div>
      )}

      {!loading && !confirmation && (
        <div className="space-y-6 rounded-2xl border border-slate-200 bg-white p-6 shadow-xs sm:p-8">
          <div>
            <h1 className="text-xl font-semibold text-slate-900">
              Look Up Registration Confirmation
            </h1>
            <p className="mt-1 text-sm text-slate-600">
              Enter your registration confirmation code (for example, <code>EVT-XXXXXXXX</code>)
              to verify your booking.
            </p>
          </div>

          {error && (
            <div role="alert" className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-900">
              {error}
            </div>
          )}

          <form onSubmit={handleLookupSubmit} className="space-y-3">
            <div>
              <label htmlFor="confirm-code" className="mb-1 block text-xs font-medium text-slate-700">
                Registration Code
              </label>
              <input
                id="confirm-code"
                type="text"
                required
                placeholder="EVT-XXXXXXXX"
                value={lookupInput}
                onChange={(e) => setLookupInput(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm uppercase text-slate-900"
              />
            </div>
            <button
              type="submit"
              className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white hover:bg-slate-800"
            >
              <Search aria-hidden="true" className="h-4 w-4" />
              Verify Confirmation
            </button>
          </form>

          <Link
            href={`/event/${encodeURIComponent(slug)}`}
            className="inline-block text-xs font-medium text-slate-700 underline underline-offset-4"
          >
            Back to event page
          </Link>
        </div>
      )}

      {!loading && confirmation && (
        <div className="space-y-6 rounded-2xl border border-slate-200 bg-white p-6 shadow-xs sm:p-8">
          <div className="flex items-start gap-3">
            <CheckCircle2 aria-hidden="true" className="mt-0.5 h-7 w-7 shrink-0 text-emerald-700" />
            <div>
              <span className="inline-block rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-800">
                {confirmation.status}
              </span>
              <h1 className="mt-2 text-2xl font-semibold tracking-tight text-slate-900">
                Registration Confirmed
              </h1>
              <p className="mt-1 text-sm text-slate-600">
                Your seat for <strong>{confirmation.event.title}</strong> has been reserved.
              </p>
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-center">
            <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
              Unique Registration Code
            </p>
            <p className="mt-1 font-mono text-2xl font-bold tracking-wider text-slate-900">
              {confirmation.registrationCode}
            </p>
          </div>

          <dl className="space-y-3 text-sm">
            <div className="flex items-start gap-2.5">
              <Ticket aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0 text-slate-500" />
              <div>
                <dt className="text-xs font-medium uppercase text-slate-500">Ticket Category</dt>
                <dd className="font-medium text-slate-900">{confirmation.ticket.name} (Free)</dd>
              </div>
            </div>

            <div className="flex items-start gap-2.5">
              <Calendar aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0 text-slate-500" />
              <div>
                <dt className="text-xs font-medium uppercase text-slate-500">Event Schedule</dt>
                <dd className="text-slate-800">
                  {formatEventDateRange(
                    confirmation.event.startAt,
                    confirmation.event.endAt,
                    confirmation.event.timezone
                  )}
                </dd>
              </div>
            </div>

            <div className="flex items-start gap-2.5">
              <MapPin aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0 text-slate-500" />
              <div>
                <dt className="text-xs font-medium uppercase text-slate-500">Format &amp; Venue</dt>
                <dd className="text-slate-800">
                  {confirmation.event.mode}
                  {confirmation.event.venue ? ` — ${confirmation.event.venue}` : ''}
                </dd>
              </div>
            </div>

            <div className="flex items-start gap-2.5">
              <Mail aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0 text-slate-500" />
              <div>
                <dt className="text-xs font-medium uppercase text-slate-500">Confirmation Email</dt>
                <dd className="text-slate-800">
                  {confirmation.emailDeliveryStatus === 'SENT'
                    ? 'A confirmation email has been sent.'
                    : 'Your registration is confirmed. Email delivery could not be completed (SMTP unconfigured or temporarily unavailable) — save your registration code above.'}
                </dd>
              </div>
            </div>
          </dl>

          <div className="flex flex-wrap gap-3 border-t border-slate-200 pt-4">
            <Link
              href={`/event/${encodeURIComponent(confirmation.event.slug)}`}
              className="rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800"
            >
              Back to event page
            </Link>
          </div>
        </div>
      )}
    </main>
  );
}

export default function PublicEventConfirmationPage() {
  return (
    <Suspense
      fallback={
        <main className="mx-auto max-w-xl px-4 py-12">
          <div role="status" className="h-64 animate-pulse rounded-2xl bg-slate-200" />
        </main>
      }
    >
      <ConfirmationContent />
    </Suspense>
  );
}
