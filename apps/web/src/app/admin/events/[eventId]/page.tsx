'use client';

import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useCallback, useEffect, useState } from 'react';
import { ArrowLeft, ShieldAlert } from 'lucide-react';
import { AdminShell } from '@/components/layout/AdminShell';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { StatusBadge } from '@/components/ui/StatusBadge';
import {
  ApiClientError,
  getAdminEventDetail,
  takedownAdminEvent,
  type AdminEventDetailData,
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

function AdminEventDetailContent({ eventId }: { eventId: string }) {
  const [data, setData] = useState<AdminEventDetailData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [reason, setReason] = useState('');
  const [reasonValidation, setReasonValidation] = useState('');
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [actionBusy, setActionBusy] = useState(false);
  const [actionError, setActionError] = useState('');
  const [actionSuccess, setActionSuccess] = useState('');

  const loadDetail = useCallback(async () => {
    setError('');
    try {
      const res = await getAdminEventDetail(eventId);
      setData(res);
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Unable to load event details.');
    } finally {
      setLoading(false);
    }
  }, [eventId]);

  useEffect(() => {
    void loadDetail();
  }, [loadDetail]);

  function openTakedownConfirm() {
    const trimmed = reason.trim();
    if (trimmed.length < 5) {
      setReasonValidation('Please enter a moderation reason of at least 5 characters.');
      return;
    }
    setReasonValidation('');
    setConfirmOpen(true);
  }

  async function handleConfirmTakedown() {
    if (!data) return;
    setActionBusy(true);
    setActionError('');
    setActionSuccess('');
    try {
      await takedownAdminEvent(data.event.id, reason.trim());
      setConfirmOpen(false);
      setReason('');
      setActionSuccess(
        'Event taken down. Public discovery and new registrations are blocked while existing registrations remain preserved.'
      );
      await loadDetail();
    } catch (err) {
      setConfirmOpen(false);
      setActionError(err instanceof ApiClientError ? err.message : 'Unable to take down event.');
    } finally {
      setActionBusy(false);
    }
  }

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
          href="/admin/events"
          className="inline-flex items-center gap-1.5 text-sm text-slate-700 hover:underline"
        >
          <ArrowLeft aria-hidden="true" className="h-4 w-4" />
          Back to events
        </Link>
        <div role="alert" className="rounded-xl border border-red-200 bg-red-50 p-5 text-sm text-red-900">
          {error || 'Event not found.'}
        </div>
      </div>
    );
  }

  const { event, auditLogs } = data;
  const isTakenDown = Boolean(event.takenDownAt);

  return (
    <div className="space-y-6">
      <div>
        <Link
          href="/admin/events"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-slate-900"
        >
          <ArrowLeft aria-hidden="true" className="h-3.5 w-3.5" />
          Back to events
        </Link>

        <div className="mt-2 flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
                {event.title}
              </h1>
              <StatusBadge value={event.status} />
              <StatusBadge value={event.registrationStatus} />
              {isTakenDown && <StatusBadge value="TAKEN_DOWN" />}
            </div>
            <p className="mt-1 text-sm text-slate-600">
              Organized by{' '}
              <Link
                href={`/admin/organizations/${event.organization.id}`}
                className="font-medium text-slate-900 underline decoration-slate-300"
              >
                {event.organization.name}
              </Link>{' '}
              ({event.organization.email})
            </p>
          </div>
        </div>
      </div>

      {isTakenDown && (
        <div role="alert" className="rounded-xl border border-red-300 bg-red-50 p-4 text-sm text-red-900">
          <div className="flex items-center gap-2 font-semibold">
            <ShieldAlert aria-hidden="true" className="h-4 w-4" />
            Taken Down on {formatDateTime(event.takenDownAt as string)}
          </div>
          <p className="mt-1">Reason: {event.takenDownReason || 'No reason provided.'}</p>
        </div>
      )}

      {actionError && (
        <div role="alert" className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-900">
          {actionError}
        </div>
      )}

      {actionSuccess && (
        <div role="status" className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-900">
          {actionSuccess}
        </div>
      )}

      <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs">
        <h2 className="text-base font-semibold text-slate-900">Event Context</h2>
        <p className="mt-2 whitespace-pre-line text-sm text-slate-700">{event.description}</p>
        <dl className="mt-4 grid gap-4 border-t border-slate-100 pt-4 text-sm sm:grid-cols-4">
          <div>
            <dt className="text-xs font-medium uppercase text-slate-500">Slug</dt>
            <dd className="mt-1 font-mono text-xs text-slate-900">/{event.slug}</dd>
          </div>
          <div>
            <dt className="text-xs font-medium uppercase text-slate-500">Schedule</dt>
            <dd className="mt-1 text-slate-800">{formatDateTime(event.startAt)}</dd>
          </div>
          <div>
            <dt className="text-xs font-medium uppercase text-slate-500">Format &amp; Venue</dt>
            <dd className="mt-1 text-slate-800">
              {event.mode}
              {event.venue ? ` · ${event.venue}` : ''}
            </dd>
          </div>
          <div>
            <dt className="text-xs font-medium uppercase text-slate-500">Registrations</dt>
            <dd className="mt-1 font-semibold text-slate-900">{event.registrationsCount}</dd>
          </div>
        </dl>
      </section>

      {!isTakenDown && (
        <section className="rounded-xl border border-red-200 bg-white p-6 shadow-xs">
          <h2 className="text-base font-semibold text-slate-900">Event Takedown</h2>
          <p className="mt-1 text-sm text-slate-600">
            Taking down an event immediately removes it from public event discovery and rejects all
            new public registrations. Existing registrations and audit history remain preserved.
          </p>

          <div className="mt-4 max-w-xl space-y-3">
            <div>
              <label htmlFor="takedown-reason" className="mb-1 block text-xs font-medium text-slate-700">
                Mandatory takedown reason *
              </label>
              <textarea
                id="takedown-reason"
                rows={3}
                maxLength={500}
                value={reason}
                onChange={(e) => {
                  setReason(e.target.value);
                  if (reasonValidation) setReasonValidation('');
                }}
                placeholder="Explain why this event violates platform policy or requires takedown..."
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-slate-900 focus:outline-none"
              />
              {reasonValidation && (
                <p role="alert" className="mt-1 text-xs text-red-700">
                  {reasonValidation}
                </p>
              )}
            </div>

            <button
              type="button"
              disabled={actionBusy}
              onClick={openTakedownConfirm}
              className="inline-flex items-center gap-1.5 rounded-lg bg-red-600 px-4 py-2 text-sm font-semibold text-white hover:bg-red-700 disabled:opacity-60"
            >
              <ShieldAlert aria-hidden="true" className="h-4 w-4" />
              Take Down Event
            </button>
          </div>
        </section>
      )}

      <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs">
        <h2 className="text-base font-semibold text-slate-900">Event Moderation Audit History</h2>
        {auditLogs.length === 0 ? (
          <p className="mt-2 text-sm text-slate-600">No moderation actions recorded for this event.</p>
        ) : (
          <ul className="mt-3 divide-y divide-slate-100 text-sm">
            {auditLogs.map((log) => (
              <li key={log.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
                <div className="flex flex-wrap items-center gap-2">
                  <StatusBadge value={log.action} />
                  <span className="text-slate-800">{log.reason || '—'}</span>
                </div>
                <span className="text-xs text-slate-500">
                  {log.admin.email} · {formatDateTime(log.createdAt)}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <ConfirmDialog
        open={confirmOpen}
        title="Confirm Event Takedown"
        description={`Taking down "${event.title}" immediately removes its public page and blocks new registrations, while keeping all ${event.registrationsCount} existing registration record(s) intact.`}
        confirmLabel="Confirm Takedown"
        destructive
        busy={actionBusy}
        onConfirm={() => void handleConfirmTakedown()}
        onCancel={() => setConfirmOpen(false)}
      />
    </div>
  );
}

export default function AdminEventDetailPage() {
  const params = useParams<{ eventId: string }>();

  return <AdminShell>{() => <AdminEventDetailContent eventId={params.eventId} />}</AdminShell>;
}
