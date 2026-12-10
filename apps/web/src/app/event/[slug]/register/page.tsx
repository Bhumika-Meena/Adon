'use client';

import Link from 'next/link';
import { useParams, useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useEffect, useState } from 'react';
import { ArrowLeft, Calendar, MapPin, Ticket } from 'lucide-react';
import { DynamicRegistrationForm } from '@/components/public-event/DynamicRegistrationForm';
import { FormField } from '@/components/ui/FormField';
import {
  ApiClientError,
  getPublicEventBySlug,
  submitPublicRegistration,
  type PublicEventDetail,
} from '@/lib/api';

function RegisterContent() {
  const params = useParams<{ slug: string }>();
  const searchParams = useSearchParams();
  const router = useRouter();
  const slug = params.slug;
  const preselectedTicketId = searchParams.get('ticketId') ?? '';

  const [event, setEvent] = useState<PublicEventDetail | null>(null);
  const [selectedTicketId, setSelectedTicketId] = useState('');
  const [fallbackName, setFallbackName] = useState('');
  const [fallbackEmail, setFallbackEmail] = useState('');
  const [fallbackErrors, setFallbackErrors] = useState<{
    ticketCategoryId?: string;
    participantName?: string;
    participantEmail?: string;
  }>({});
  const [serverError, setServerError] = useState('');
  const [serverFieldErrors, setServerFieldErrors] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [loadError, setLoadError] = useState('');

  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true);
      setNotFound(false);
      setLoadError('');
      try {
        const res = await getPublicEventBySlug(slug);
        if (!active) return;
        setEvent(res.event);

        const availableTickets = res.event.ticketCategories.filter(
          (t) => t.availabilityState === 'AVAILABLE'
        );
        const preferred = availableTickets.find((t) => t.id === preselectedTicketId);
        if (preferred) {
          setSelectedTicketId(preferred.id);
        } else if (availableTickets.length === 1 && availableTickets[0]) {
          setSelectedTicketId(availableTickets[0].id);
        }
      } catch (err) {
        if (!active) return;
        if (err instanceof ApiClientError && err.status === 404) {
          setNotFound(true);
        } else {
          setLoadError(err instanceof ApiClientError ? err.message : 'Unable to load event.');
        }
      } finally {
        if (active) setLoading(false);
      }
    }
    void load();
    return () => {
      active = false;
    };
  }, [slug, preselectedTicketId]);

  if (loading) {
    return (
      <main className="mx-auto max-w-2xl px-4 py-12">
        <div role="status" className="h-72 animate-pulse rounded-2xl bg-slate-200" />
      </main>
    );
  }

  if (notFound) {
    return (
      <main className="mx-auto flex min-h-screen max-w-xl flex-col items-center justify-center px-4 text-center">
        <h1 className="text-2xl font-semibold text-slate-900">Event Not Available</h1>
        <p className="mt-2 text-sm text-slate-600">
          This event is unavailable for registration.
        </p>
        <Link href="/" className="mt-6 rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white">
          Return home
        </Link>
      </main>
    );
  }

  if (loadError || !event) {
    return (
      <main className="mx-auto max-w-xl px-4 py-12">
        <div role="alert" className="rounded-xl border border-red-200 bg-red-50 p-6 text-sm text-red-900">
          {loadError || 'Unable to load event registration.'}
        </div>
      </main>
    );
  }

  const hasNameField = event.registrationFields.some(
    (f) => f.key === 'full_name' || f.key === 'name' || f.key === 'participant_name' || f.type === 'SHORT_TEXT'
  );
  const hasEmailField = event.registrationFields.some((f) => f.type === 'EMAIL');

  function validateTopFields(): Record<string, string> {
    const nextFallback: typeof fallbackErrors = {};
    const flat: Record<string, string> = {};

    if (!selectedTicketId) {
      nextFallback.ticketCategoryId = 'Please select an available ticket category.';
      flat.ticketCategoryId = nextFallback.ticketCategoryId;
    }

    if (!hasNameField && fallbackName.trim().length < 2) {
      nextFallback.participantName = 'Full name (at least 2 characters) is required.';
      flat.participantName = nextFallback.participantName;
    }

    if (!hasEmailField && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(fallbackEmail.trim())) {
      nextFallback.participantEmail = 'Please enter a valid email address.';
      flat.participantEmail = nextFallback.participantEmail;
    }

    setFallbackErrors(nextFallback);
    return flat;
  }

  async function handleSubmit(answers: Record<string, string | string[]>) {
    setServerError('');
    setServerFieldErrors({});

    try {
      const res = await submitPublicRegistration(event!.slug, {
        ticketCategoryId: selectedTicketId,
        ...(!hasNameField ? { participantName: fallbackName.trim() } : {}),
        ...(!hasEmailField ? { participantEmail: fallbackEmail.trim() } : {}),
        answers,
      });

      router.replace(
        `/event/${encodeURIComponent(event!.slug)}/confirmation?code=${encodeURIComponent(
          res.confirmation.registrationCode
        )}`
      );
    } catch (err) {
      if (err instanceof ApiClientError) {
        setServerError(err.message);
        const mapped: Record<string, string> = {};
        const nextFallback: typeof fallbackErrors = {};
        for (const detail of err.details) {
          mapped[detail.field] = detail.message;
          if (detail.field === 'ticketCategoryId') nextFallback.ticketCategoryId = detail.message;
          if (detail.field === 'participantName') nextFallback.participantName = detail.message;
          if (detail.field === 'participantEmail') nextFallback.participantEmail = detail.message;
        }
        setServerFieldErrors(mapped);
        setFallbackErrors(nextFallback);
      } else {
        setServerError('Unable to complete registration. Please try again.');
      }
    }
  }

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <main className="mx-auto max-w-2xl space-y-6 px-4 py-10 sm:px-6">
        <div>
          <Link
            href={`/event/${encodeURIComponent(event.slug)}`}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-slate-900"
          >
            <ArrowLeft aria-hidden="true" className="h-3.5 w-3.5" />
            Back to {event.title}
          </Link>
          <h1 className="mt-2 text-2xl font-semibold tracking-tight text-slate-900">
            Register for {event.title}
          </h1>
          <div className="mt-2 flex flex-wrap gap-4 text-xs text-slate-600">
            <span className="inline-flex items-center gap-1">
              <Calendar aria-hidden="true" className="h-3.5 w-3.5" />
              {new Date(event.startAt).toLocaleString()} ({event.timezone})
            </span>
            <span className="inline-flex items-center gap-1">
              <MapPin aria-hidden="true" className="h-3.5 w-3.5" />
              {event.mode}
              {event.venue ? ` — ${event.venue}` : ''}
            </span>
          </div>
        </div>

        {event.registrationState !== 'OPEN' ? (
          <div
            role="alert"
            className="rounded-xl border border-amber-200 bg-amber-50 p-6 text-sm text-amber-900"
          >
            <h2 className="font-semibold">Registration is currently unavailable</h2>
            <p className="mt-1">
              Current registration state: <strong>{event.registrationState}</strong>.
            </p>
            <Link
              href={`/event/${encodeURIComponent(event.slug)}`}
              className="mt-4 inline-block rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white"
            >
              Return to event page
            </Link>
          </div>
        ) : (
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs sm:p-8">
            <DynamicRegistrationForm
              fields={event.registrationFields}
              allowEmptyFields
              submitLabel="Complete Free Registration"
              serverError={serverError}
              serverFieldErrors={serverFieldErrors}
              onBeforeValidate={validateTopFields}
              onSubmitAnswers={handleSubmit}
              extraTopContent={
                <div className="space-y-4 border-b border-slate-200 pb-5">
                  <fieldset className="space-y-2">
                    <legend className="flex items-center gap-1.5 text-sm font-semibold text-slate-900">
                      <Ticket aria-hidden="true" className="h-4 w-4 text-slate-700" />
                      Select Ticket Category <span className="text-red-600">*</span>
                    </legend>
                    <div className="space-y-2 pt-1">
                      {event.ticketCategories.map((ticket) => {
                        const available = ticket.availabilityState === 'AVAILABLE';
                        const radioId = `ticket-${ticket.id}`;
                        return (
                          <label
                            key={ticket.id}
                            htmlFor={radioId}
                            className={`flex cursor-pointer items-start justify-between gap-3 rounded-lg border p-3 text-sm ${
                              selectedTicketId === ticket.id
                                ? 'border-slate-900 bg-slate-50'
                                : 'border-slate-200 bg-white'
                            } ${!available ? 'cursor-not-allowed opacity-60' : ''}`}
                          >
                            <div className="flex items-start gap-2.5">
                              <input
                                id={radioId}
                                type="radio"
                                name="ticketCategoryId"
                                value={ticket.id}
                                disabled={!available}
                                checked={selectedTicketId === ticket.id}
                                onChange={() => {
                                  setSelectedTicketId(ticket.id);
                                  setFallbackErrors((prev) => ({
                                    ...prev,
                                    ticketCategoryId: undefined,
                                  }));
                                }}
                                className="mt-1"
                              />
                              <div>
                                <span className="font-medium text-slate-900">{ticket.name}</span>
                                {ticket.description && (
                                  <p className="text-xs text-slate-600">{ticket.description}</p>
                                )}
                              </div>
                            </div>
                            <span className="shrink-0 text-xs font-medium text-slate-700">
                              {available
                                ? `${ticket.remainingSeats} left`
                                : ticket.availabilityState === 'SOLD_OUT'
                                  ? 'Sold out'
                                  : ticket.availabilityState === 'NOT_YET_OPEN'
                                    ? 'Not open yet'
                                    : 'Closed'}
                            </span>
                          </label>
                        );
                      })}
                    </div>
                    {fallbackErrors.ticketCategoryId && (
                      <p role="alert" className="text-xs font-medium text-red-700">
                        {fallbackErrors.ticketCategoryId}
                      </p>
                    )}
                  </fieldset>

                  {!hasNameField && (
                    <FormField
                      id="fallback-name"
                      label="Full Name"
                      required
                      error={fallbackErrors.participantName}
                    >
                      <input
                        id="fallback-name"
                        type="text"
                        autoComplete="name"
                        required
                        value={fallbackName}
                        onChange={(e) => setFallbackName(e.target.value)}
                        className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
                      />
                    </FormField>
                  )}

                  {!hasEmailField && (
                    <FormField
                      id="fallback-email"
                      label="Email Address"
                      required
                      error={fallbackErrors.participantEmail}
                    >
                      <input
                        id="fallback-email"
                        type="email"
                        autoComplete="email"
                        autoCapitalize="none"
                        autoCorrect="off"
                        spellCheck={false}
                        required
                        value={fallbackEmail}
                        onChange={(e) => setFallbackEmail(e.target.value)}
                        className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
                      />
                    </FormField>
                  )}
                </div>
              }
            />
          </div>
        )}
      </main>
    </div>
  );
}

export default function PublicEventRegisterPage() {
  return (
    <Suspense
      fallback={
        <main className="mx-auto max-w-2xl px-4 py-12">
          <div role="status" className="h-72 animate-pulse rounded-2xl bg-slate-200" />
        </main>
      }
    >
      <RegisterContent />
    </Suspense>
  );
}
