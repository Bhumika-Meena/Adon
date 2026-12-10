'use client';

import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { CalendarDays, Search } from 'lucide-react';
import { AdminShell } from '@/components/layout/AdminShell';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { ApiClientError, listAdminEvents, type AdminEventSummary, type EventStatus } from '@/lib/api';

function formatDate(iso: string) {
  try {
    return new Intl.DateTimeFormat('en-US', { dateStyle: 'medium' }).format(new Date(iso));
  } catch {
    return iso;
  }
}

function AdminEventsContent() {
  const [events, setEvents] = useState<AdminEventSummary[]>([]);
  const [pagination, setPagination] = useState({ page: 1, limit: 20, total: 0, totalPages: 1 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [searchInput, setSearchInput] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'' | EventStatus>('');
  const [takenDownFilter, setTakenDownFilter] = useState<'all' | 'active' | 'only'>('all');
  const [page, setPage] = useState(1);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchInput.trim());
      setPage(1);
    }, 350);
    return () => clearTimeout(timer);
  }, [searchInput]);

  const loadEvents = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await listAdminEvents({
        search: debouncedSearch || undefined,
        status: statusFilter || undefined,
        takenDown: takenDownFilter,
        page,
        limit: 20,
      });
      setEvents(res.events);
      setPagination(res.pagination);
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Unable to load events.');
    } finally {
      setLoading(false);
    }
  }, [debouncedSearch, statusFilter, takenDownFilter, page]);

  useEffect(() => {
    void loadEvents();
  }, [loadEvents]);

  const hasFilters = Boolean(debouncedSearch || statusFilter || takenDownFilter !== 'all');

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-slate-900">Platform Events</h1>
        <p className="mt-1 text-sm text-slate-600">
          Monitor events across all organizations and enforce event takedowns when needed.
        </p>
      </div>

      <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs sm:p-5">
        <div className="grid gap-3 md:grid-cols-12">
          <div className="md:col-span-5">
            <label htmlFor="admin-event-search" className="mb-1 block text-xs font-medium text-slate-700">
              Search events or organizer
            </label>
            <div className="relative">
              <Search
                aria-hidden="true"
                className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400"
              />
              <input
                id="admin-event-search"
                type="search"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="Title, slug, category, or organization..."
                className="w-full rounded-lg border border-slate-300 bg-white py-2 pl-9 pr-3 text-sm text-slate-900 focus:border-slate-900 focus:outline-none"
              />
            </div>
          </div>

          <div className="md:col-span-3">
            <label htmlFor="admin-event-status" className="mb-1 block text-xs font-medium text-slate-700">
              Event lifecycle status
            </label>
            <select
              id="admin-event-status"
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value as '' | EventStatus);
                setPage(1);
              }}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-slate-900 focus:outline-none"
            >
              <option value="">All statuses</option>
              <option value="PUBLISHED">PUBLISHED</option>
              <option value="DRAFT">DRAFT</option>
              <option value="CANCELLED">CANCELLED</option>
              <option value="ARCHIVED">ARCHIVED</option>
            </select>
          </div>

          <div className="md:col-span-3">
            <label htmlFor="admin-event-takedown" className="mb-1 block text-xs font-medium text-slate-700">
              Moderation state
            </label>
            <select
              id="admin-event-takedown"
              value={takenDownFilter}
              onChange={(e) => {
                setTakenDownFilter(e.target.value as 'all' | 'active' | 'only');
                setPage(1);
              }}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-slate-900 focus:outline-none"
            >
              <option value="all">All events</option>
              <option value="active">Not taken down</option>
              <option value="only">Taken down only</option>
            </select>
          </div>

          <div className="flex items-end md:col-span-1">
            {hasFilters && (
              <button
                type="button"
                onClick={() => {
                  setSearchInput('');
                  setDebouncedSearch('');
                  setStatusFilter('');
                  setTakenDownFilter('all');
                  setPage(1);
                }}
                className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                Reset
              </button>
            )}
          </div>
        </div>
      </section>

      {error ? (
        <div role="alert" className="rounded-xl border border-red-200 bg-red-50 p-5 text-sm text-red-900">
          {error}
        </div>
      ) : loading ? (
        <div role="status" className="space-y-3">
          <div className="h-16 animate-pulse rounded-xl border border-slate-200 bg-white" />
          <div className="h-16 animate-pulse rounded-xl border border-slate-200 bg-white" />
        </div>
      ) : events.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-300 bg-white p-10 text-center">
          <CalendarDays aria-hidden="true" className="mx-auto h-8 w-8 text-slate-400" />
          <h2 className="mt-3 text-base font-semibold text-slate-900">No matching events</h2>
          <p className="mt-1 text-sm text-slate-600">
            {hasFilters
              ? 'Try clearing or adjusting your search, status, or moderation filter.'
              : 'Events created by organizations will appear here.'}
          </p>
        </div>
      ) : (
        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs">
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
              <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-600">
                <tr>
                  <th scope="col" className="px-4 py-3">
                    Event
                  </th>
                  <th scope="col" className="px-4 py-3">
                    Organization
                  </th>
                  <th scope="col" className="px-4 py-3">
                    Status
                  </th>
                  <th scope="col" className="px-4 py-3">
                    Registrations
                  </th>
                  <th scope="col" className="px-4 py-3">
                    Starts
                  </th>
                  <th scope="col" className="px-4 py-3 text-right">
                    Action
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {events.map((ev) => (
                  <tr key={ev.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3">
                      <p className="font-medium text-slate-900">{ev.title}</p>
                      <p className="font-mono text-xs text-slate-500">/{ev.slug}</p>
                    </td>
                    <td className="px-4 py-3">
                      <Link
                        href={`/admin/organizations/${ev.organization.id}`}
                        className="font-medium text-slate-800 hover:underline"
                      >
                        {ev.organization.name}
                      </Link>
                      <div className="mt-0.5">
                        <StatusBadge value={ev.organization.status} />
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex flex-wrap gap-1.5">
                        <StatusBadge value={ev.status} />
                        {ev.takenDownAt && <StatusBadge value="TAKEN_DOWN" />}
                      </div>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-slate-700">
                      {ev.registrationsCount}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-xs text-slate-600">
                      {formatDate(ev.startAt)}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-right">
                      <Link
                        href={`/admin/events/${ev.id}`}
                        className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-800 hover:bg-slate-50"
                      >
                        Review
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 px-4 py-3 text-xs text-slate-600">
            <span>
              Page {pagination.page} of {pagination.totalPages} ({pagination.total} total)
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={pagination.page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 font-medium text-slate-800 hover:bg-slate-50 disabled:opacity-50"
              >
                Previous
              </button>
              <button
                type="button"
                disabled={pagination.page >= pagination.totalPages}
                onClick={() => setPage((p) => p + 1)}
                className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 font-medium text-slate-800 hover:bg-slate-50 disabled:opacity-50"
              >
                Next
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default function AdminEventsPage() {
  return <AdminShell>{() => <AdminEventsContent />}</AdminShell>;
}
