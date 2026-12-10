'use client';

import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { useCallback, useEffect, useState } from 'react';
import { ArrowLeft, ClipboardList, Globe, LayoutTemplate, Lock, LockOpen, Pencil, Trash2, Users, XCircle } from 'lucide-react';
import { EventAssetsPanel } from '@/components/events/EventAssetsPanel';
import { TicketCategoriesPanel } from '@/components/events/TicketCategoriesPanel';
import { OrganizationShell } from '@/components/layout/OrganizationShell';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { StatusBadge } from '@/components/ui/StatusBadge';
import {
  ApiClientError,
  cancelEvent,
  closeEventRegistration,
  deleteEvent,
  getEvent,
  publishEvent,
  reopenEventRegistration,
  unpublishEvent,
  type EventDetail,
} from '@/lib/api';

function formatRange(startIso: string, endIso: string, timezone: string) {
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

function EventDetailContent({ eventId }: { eventId: string }) {
  const router = useRouter();
  const [event, setEvent] = useState<EventDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [actionError, setActionError] = useState('');
  const [actionSuccess, setActionSuccess] = useState('');
  const [actionBusy, setActionBusy] = useState(false);
  const [confirmKind, setConfirmKind] = useState<'delete' | 'cancel' | null>(null);

  const loadEvent = useCallback(async () => {
    setError('');
    try {
      const res = await getEvent(eventId);
      setEvent(res.event);
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Unable to load event details.');
    } finally {
      setLoading(false);
    }
  }, [eventId]);

  useEffect(() => {
    void loadEvent();
  }, [loadEvent]);

  async function runLifecycleAction(
    fn: () => Promise<unknown>,
    successText: string
  ) {
    setActionError('');
    setActionSuccess('');
    setActionBusy(true);
    try {
      await fn();
      setActionSuccess(successText);
      await loadEvent();
    } catch (err) {
      setActionError(err instanceof ApiClientError ? err.message : 'Action failed.');
    } finally {
      setActionBusy(false);
    }
  }

  async function handleConfirmedDestructiveAction() {
    if (!event || !confirmKind) return;
    setActionError('');
    setActionSuccess('');
    setActionBusy(true);
    try {
      if (confirmKind === 'delete') {
        await deleteEvent(event.id);
        setConfirmKind(null);
        router.replace('/events');
        return;
      }
      await cancelEvent(event.id);
      setConfirmKind(null);
      setActionSuccess('Event cancelled and registration closed.');
      await loadEvent();
    } catch (err) {
      setConfirmKind(null);
      setActionError(err instanceof ApiClientError ? err.message : 'Unable to complete action.');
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

  if (error || !event) {
    return (
      <div className="space-y-4">
        <Link href="/events" className="inline-flex items-center gap-1.5 text-sm text-slate-700 hover:underline">
          <ArrowLeft aria-hidden="true" className="h-4 w-4" />
          Back to events
        </Link>
        <div role="alert" className="rounded-xl border border-red-200 bg-red-50 p-5 text-sm text-red-900">
          {error || 'Event not found.'}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <Link
          href="/events"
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
            </div>
            <p className="mt-1 text-sm text-slate-600">
              {formatRange(event.startAt, event.endAt, event.timezone)}
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Public link slug: <code className="font-mono text-slate-800">/event/{event.slug}</code>{' '}
              ({event.status === 'PUBLISHED' ? 'Publicly resolvable' : 'Hidden until published'})
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Link
              href={`/events/${event.id}/builder`}
              className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3 py-2 text-xs font-semibold text-white hover:bg-slate-800"
            >
              <LayoutTemplate aria-hidden="true" className="h-3.5 w-3.5" />
              Landing Page Builder
            </Link>

            <Link
              href={`/events/${event.id}/form-builder`}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-800 hover:bg-slate-50"
            >
              <ClipboardList aria-hidden="true" className="h-3.5 w-3.5" />
              Form Builder
            </Link>

            <Link
              href={`/events/${event.id}/participants`}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-800 hover:bg-slate-50"
            >
              <Users aria-hidden="true" className="h-3.5 w-3.5" />
              Participants ({event.registrationsCount})
            </Link>

            <Link
              href={`/events/${event.id}/edit`}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-800 hover:bg-slate-50"
            >
              <Pencil aria-hidden="true" className="h-3.5 w-3.5" />
              Edit details
            </Link>

            {event.status === 'DRAFT' && (
              <button
                type="button"
                disabled={actionBusy}
                onClick={() => void runLifecycleAction(() => publishEvent(event.id), 'Event published.')}
                className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-700 px-3 py-2 text-xs font-semibold text-white hover:bg-emerald-800 disabled:opacity-60"
              >
                <Globe aria-hidden="true" className="h-3.5 w-3.5" />
                Publish event
              </button>
            )}

            {event.status === 'PUBLISHED' && (
              <button
                type="button"
                disabled={actionBusy}
                onClick={() => void runLifecycleAction(() => unpublishEvent(event.id), 'Event moved back to draft.')}
                className="inline-flex items-center gap-1.5 rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-900 hover:bg-amber-100 disabled:opacity-60"
              >
                Unpublish
              </button>
            )}

            {event.registrationStatus === 'OPEN' && event.status !== 'CANCELLED' && (
              <button
                type="button"
                disabled={actionBusy}
                onClick={() =>
                  void runLifecycleAction(
                    () => closeEventRegistration(event.id),
                    'Registrations closed.'
                  )
                }
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-800 hover:bg-slate-50 disabled:opacity-60"
              >
                <Lock aria-hidden="true" className="h-3.5 w-3.5" />
                Close registrations
              </button>
            )}

            {event.registrationStatus === 'CLOSED' && event.status !== 'CANCELLED' && (
              <button
                type="button"
                disabled={actionBusy}
                onClick={() =>
                  void runLifecycleAction(
                    () => reopenEventRegistration(event.id),
                    'Registrations reopened.'
                  )
                }
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-800 hover:bg-slate-50 disabled:opacity-60"
              >
                <LockOpen aria-hidden="true" className="h-3.5 w-3.5" />
                Reopen registrations
              </button>
            )}

            {event.status !== 'CANCELLED' && (
              <button
                type="button"
                disabled={actionBusy}
                onClick={() => setConfirmKind('cancel')}
                className="inline-flex items-center gap-1.5 rounded-lg border border-amber-300 bg-white px-3 py-2 text-xs font-medium text-amber-900 hover:bg-amber-50 disabled:opacity-60"
              >
                <XCircle aria-hidden="true" className="h-3.5 w-3.5" />
                Cancel event
              </button>
            )}

            <button
              type="button"
              disabled={actionBusy}
              onClick={() => setConfirmKind('delete')}
              className="inline-flex items-center gap-1.5 rounded-lg border border-red-200 bg-white px-3 py-2 text-xs font-medium text-red-700 hover:bg-red-50 disabled:opacity-60"
            >
              <Trash2 aria-hidden="true" className="h-3.5 w-3.5" />
              Delete
            </button>
          </div>
        </div>
      </div>

      {event.takenDownAt && (
        <div role="alert" className="rounded-lg border border-red-300 bg-red-50 px-4 py-3 text-sm text-red-900">
          <strong>Taken down by platform administrator:</strong>{' '}
          {event.takenDownReason || 'This event has been removed from public discovery.'}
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
        <h2 className="text-base font-semibold text-slate-900">Event Details</h2>
        <p className="mt-2 whitespace-pre-line text-sm text-slate-700">{event.description}</p>
        <dl className="mt-4 grid gap-4 border-t border-slate-100 pt-4 text-sm sm:grid-cols-4">
          <div>
            <dt className="text-xs font-medium uppercase text-slate-500">Category</dt>
            <dd className="mt-1 text-slate-900">{event.category}</dd>
          </div>
          <div>
            <dt className="text-xs font-medium uppercase text-slate-500">Format &amp; Venue</dt>
            <dd className="mt-1 text-slate-900">
              {event.mode}
              {event.venue ? ` — ${event.venue}` : ''}
            </dd>
          </div>
          <div>
            <dt className="text-xs font-medium uppercase text-slate-500">Organizer Contact</dt>
            <dd className="mt-1 text-slate-900">
              {event.organizerName} ({event.contactEmail})
            </dd>
          </div>
          <div>
            <dt className="text-xs font-medium uppercase text-slate-500">Registrations</dt>
            <dd className="mt-1 text-slate-900">
              {event.registrationsCount}
              {event.maxRegistrations ? ` / ${event.maxRegistrations} max` : ''}
            </dd>
          </div>
        </dl>
      </section>

      <EventAssetsPanel
        event={event}
        onUpdated={(patch) =>
          setEvent((prev) => (prev ? { ...prev, ...patch } : prev))
        }
      />

      <TicketCategoriesPanel
        eventId={event.id}
        tickets={event.ticketCategories}
        onRefresh={loadEvent}
      />

      <ConfirmDialog
        open={confirmKind !== null}
        title={confirmKind === 'delete' ? 'Delete this event?' : 'Cancel this event?'}
        description={
          confirmKind === 'delete'
            ? 'Events with zero registrations will be permanently removed. Events with existing registrations cannot be deleted and must be cancelled instead.'
            : 'Cancelling closes registrations and hides the event from public discovery while preserving registration history.'
        }
        confirmLabel={confirmKind === 'delete' ? 'Delete event' : 'Cancel event'}
        busy={actionBusy}
        onCancel={() => setConfirmKind(null)}
        onConfirm={() => void handleConfirmedDestructiveAction()}
      />
    </div>
  );
}

export default function EventDetailPage() {
  const params = useParams<{ eventId: string }>();
  return <OrganizationShell>{() => <EventDetailContent eventId={params.eventId} />}</OrganizationShell>;
}
