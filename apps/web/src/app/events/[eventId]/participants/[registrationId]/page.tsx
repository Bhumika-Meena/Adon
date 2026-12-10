'use client';

import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useEffect, useState } from 'react';
import { ArrowLeft, Mail, Phone, Ticket, User } from 'lucide-react';
import { OrganizationShell } from '@/components/layout/OrganizationShell';
import { StatusBadge } from '@/components/ui/StatusBadge';
import {
  ApiClientError,
  getEventParticipantDetail,
  type EventParticipantDetailData,
} from '@/lib/api';

function formatDateTime(iso: string) {
  try {
    return new Intl.DateTimeFormat('en-US', {
      dateStyle: 'medium',
      timeStyle: 'short',
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

function formatAnswerValue(value: unknown): string {
  if (value === null || value === undefined || value === '') return '—';
  if (Array.isArray(value)) {
    return value.length > 0 ? value.map((item) => String(item)).join(', ') : '—';
  }
  if (typeof value === 'boolean') return value ? 'Yes' : 'No';
  if (typeof value === 'object') return JSON.stringify(value);
  return String(value);
}

function ParticipantDetailContent({
  eventId,
  registrationId,
}: {
  eventId: string;
  registrationId: string;
}) {
  const [data, setData] = useState<EventParticipantDetailData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true);
      setError('');
      try {
        const res = await getEventParticipantDetail(eventId, registrationId);
        if (active) setData(res);
      } catch (err) {
        if (!active) return;
        setError(
          err instanceof ApiClientError ? err.message : 'Unable to load participant details.'
        );
      } finally {
        if (active) setLoading(false);
      }
    }
    void load();
    return () => {
      active = false;
    };
  }, [eventId, registrationId]);

  if (loading) {
    return (
      <div role="status" className="space-y-4">
        <div className="h-32 animate-pulse rounded-xl border border-slate-200 bg-white" />
        <div className="h-56 animate-pulse rounded-xl border border-slate-200 bg-white" />
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="space-y-4">
        <Link
          href={`/events/${eventId}/participants`}
          className="inline-flex items-center gap-1.5 text-sm text-slate-700 hover:underline"
        >
          <ArrowLeft aria-hidden="true" className="h-4 w-4" />
          Back to participants
        </Link>
        <div role="alert" className="rounded-xl border border-red-200 bg-red-50 p-5 text-sm text-red-900">
          {error || 'Registration not found.'}
        </div>
      </div>
    );
  }

  const { participant, event } = data;

  return (
    <div className="space-y-6">
      <div>
        <Link
          href={`/events/${event.id}/participants`}
          className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-slate-900"
        >
          <ArrowLeft aria-hidden="true" className="h-3.5 w-3.5" />
          Back to participants ({event.title})
        </Link>

        <div className="mt-2 flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
                {participant.participantName}
              </h1>
              <StatusBadge value={participant.status} />
            </div>
            <p className="mt-1 font-mono text-xs text-slate-600">
              Registration code: <strong className="text-slate-900">{participant.registrationCode}</strong>
            </p>
          </div>
        </div>
      </div>

      <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs">
        <h2 className="text-base font-semibold text-slate-900">Registration Summary</h2>
        <dl className="mt-4 grid gap-4 text-sm sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <dt className="flex items-center gap-1.5 text-xs font-medium uppercase text-slate-500">
              <User aria-hidden="true" className="h-3.5 w-3.5" />
              Name
            </dt>
            <dd className="mt-1 font-medium text-slate-900">{participant.participantName}</dd>
          </div>
          <div>
            <dt className="flex items-center gap-1.5 text-xs font-medium uppercase text-slate-500">
              <Mail aria-hidden="true" className="h-3.5 w-3.5" />
              Email
            </dt>
            <dd className="mt-1 text-slate-800">{participant.participantEmail}</dd>
          </div>
          <div>
            <dt className="flex items-center gap-1.5 text-xs font-medium uppercase text-slate-500">
              <Phone aria-hidden="true" className="h-3.5 w-3.5" />
              Phone
            </dt>
            <dd className="mt-1 text-slate-800">{participant.participantPhone || 'Not provided'}</dd>
          </div>
          <div>
            <dt className="flex items-center gap-1.5 text-xs font-medium uppercase text-slate-500">
              <Ticket aria-hidden="true" className="h-3.5 w-3.5" />
              Ticket Category
            </dt>
            <dd className="mt-1 font-medium text-slate-900">{participant.ticketCategory.name}</dd>
          </div>
        </dl>

        <dl className="mt-4 grid gap-4 border-t border-slate-100 pt-4 text-sm sm:grid-cols-3">
          <div>
            <dt className="text-xs font-medium uppercase text-slate-500">Registered At</dt>
            <dd className="mt-1 text-slate-800">{formatDateTime(participant.createdAt)}</dd>
          </div>
          <div>
            <dt className="text-xs font-medium uppercase text-slate-500">Confirmation Email</dt>
            <dd className="mt-1">
              <StatusBadge value={participant.emailDeliveryStatus} />
            </dd>
          </div>
          {participant.emailError && (
            <div>
              <dt className="text-xs font-medium uppercase text-slate-500">Email Delivery Note</dt>
              <dd className="mt-1 text-xs text-slate-600">{participant.emailError}</dd>
            </div>
          )}
        </dl>
      </section>

      <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs">
        <h2 className="text-base font-semibold text-slate-900">Submitted Registration Answers</h2>
        {participant.answers.length === 0 ? (
          <p className="mt-2 text-sm text-slate-600">
            No custom registration form answers were recorded for this booking.
          </p>
        ) : (
          <dl className="mt-4 divide-y divide-slate-100 text-sm">
            {participant.answers.map((ans) => (
              <div key={ans.id} className="grid gap-1 py-3 sm:grid-cols-3 sm:gap-4">
                <dt className="font-medium text-slate-700">
                  {ans.label}
                  {!ans.isActiveField && (
                    <span className="ml-2 rounded border border-slate-200 bg-slate-100 px-1.5 py-0.5 text-[10px] font-normal text-slate-600">
                      Archived field
                    </span>
                  )}
                </dt>
                <dd className="whitespace-pre-wrap text-slate-900 sm:col-span-2">
                  {formatAnswerValue(ans.value)}
                </dd>
              </div>
            ))}
          </dl>
        )}
      </section>
    </div>
  );
}

export default function EventParticipantDetailPage() {
  const params = useParams<{ eventId: string; registrationId: string }>();

  return (
    <OrganizationShell>
      {() => (
        <ParticipantDetailContent
          eventId={params.eventId}
          registrationId={params.registrationId}
        />
      )}
    </OrganizationShell>
  );
}
