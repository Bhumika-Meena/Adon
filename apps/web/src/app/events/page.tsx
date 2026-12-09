'use client';

import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { Pencil, Plus, Settings2 } from 'lucide-react';
import { OrganizationShell } from '@/components/layout/OrganizationShell';
import { StatusBadge } from '@/components/ui/StatusBadge';
import {
  ApiClientError,
  listEvents,
  type EventStatus,
  type EventSummary,
} from '@/lib/api';

function formatDate(iso: string, timezone: string) {
  try {
    return new Intl.DateTimeFormat('en-US', {
      dateStyle: 'medium',
      timeStyle: 'short',
      timeZone: timezone,
    }).format(new Date(iso));
  } catch {
    return new Date(iso).toLocaleString();
  }
}

function EventsListContent() {
  const [events, setEvents] = useState<EventSummary[]>([]);
  const [statusFilter, setStatusFilter] = useState<EventStatus | ''>('');
  const [timeframeFilter, setTimeframeFilter] = useState<'all' | 'upcoming' | 'past'>('all');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await listEvents({
        status: statusFilter,
        timeframe: timeframeFilter,
        search: search.trim() || undefined,
      });
      setEvents(res.events);
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Unable to load events.');
    } finally {
      setLoading(false);
    }
  }, [statusFilter, timeframeFilter, search]);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">Your Events</h1>
          <p className="mt-1 text-sm text-slate-600">
            Create, manage media, configure tickets, and publish your events.
          </p>
        </div>
        <Link
          href="/events/new"
          className="inline-flex items-center gap-2 rounded-lg bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white hover:bg-slate-800"
        >
          <Plus aria-hidden="true" className="h-4 w-4" />
          Create event
        </Link>
      </div>

      <search>
        <div className="grid gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-xs sm:grid-cols-3">
          <div>
            <label htmlFor="events-search" className="mb-1 block text-xs font-medium text-slate-600">
              Search events
            </label>
            <input
              id="events-search"
              type="search"
              placeholder="Title or category..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label htmlFor="events-status" className="mb-1 block text-xs font-medium text-slate-600">
              Lifecycle status
            </label>
            <select
              id="events-status"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as EventStatus | '')}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
            >
              <option value="">All statuses</option>
              <option value="DRAFT">Draft</option>
              <option value="PUBLISHED">Published</option>
              <option value="CANCELLED">Cancelled</option>
              <option value="ARCHIVED">Archived</option>
            </select>
          </div>
          <div>
            <label htmlFor="events-timeframe" className="mb-1 block text-xs font-medium text-slate-600">
              Timeframe
            </label>
            <select
              id="events-timeframe"
              value={timeframeFilter}
              onChange={(e) =>
                setTimeframeFilter(e.target.value as 'all' | 'upcoming' | 'past')
              }
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
            >
              <option value="all">All dates</option>
              <option value="upcoming">Upcoming</option>
              <option value="past">Past</option>
            </select>
          </div>
        </div>
      </search>

      {error && (
        <div role="alert" className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-900">
          {error}
        </div>
      )}

      {loading ? (
        <div role="status" className="space-y-3">
          {[1, 2, 3].map((n) => (
            <div key={n} className="h-24 animate-pulse rounded-xl border border-slate-200 bg-white" />
          ))}
        </div>
      ) : events.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-300 bg-white p-10 text-center">
          <h2 className="text-base font-semibold text-slate-900">No events found</h2>
          <p className="mt-1 text-sm text-slate-600">
            Create an event to start adding media, ticket categories, and publishing links.
          </p>
          <Link
            href="/events/new"
            className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800"
          >
            <Plus aria-hidden="true" className="h-4 w-4" />
            Create event
          </Link>
        </div>
      ) : (
        <div className="space-y-3">
          {events.map((ev) => (
            <article
              key={ev.id}
              className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-200 bg-white p-5 shadow-xs"
            >
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <Link
                    href={`/events/${ev.id}`}
                    className="text-base font-semibold text-slate-900 hover:underline"
                  >
                    {ev.title}
                  </Link>
                  <StatusBadge value={ev.status} />
                  <StatusBadge value={ev.registrationStatus} />
                </div>
                <p className="text-xs text-slate-600">
                  {ev.category} &bull; {ev.mode}
                  {ev.venue ? ` (${ev.venue})` : ''} &bull;{' '}
                  {formatDate(ev.startAt, ev.timezone)} ({ev.timezone})
                </p>
                <p className="text-xs text-slate-500">
                  Slug: <code className="text-slate-700">/event/{ev.slug}</code> &bull;{' '}
                  {ev.ticketCategoriesCount} ticket categories &bull; {ev.registrationsCount}{' '}
                  registrations
                </p>
              </div>
              <div className="flex items-center gap-2">
                <Link
                  href={`/events/${ev.id}/edit`}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-800 hover:bg-slate-50"
                >
                  <Pencil aria-hidden="true" className="h-3.5 w-3.5" />
                  Edit
                </Link>
                <Link
                  href={`/events/${ev.id}`}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800"
                >
                  <Settings2 aria-hidden="true" className="h-3.5 w-3.5" />
                  Manage
                </Link>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}

export default function EventsPage() {
  return <OrganizationShell>{() => <EventsListContent />}</OrganizationShell>;
}
