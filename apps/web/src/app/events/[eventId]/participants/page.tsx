'use client';

import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { ArrowLeft, Download, Search, Users } from 'lucide-react';
import { OrganizationShell } from '@/components/layout/OrganizationShell';
import { StatusBadge } from '@/components/ui/StatusBadge';
import {
  ApiClientError,
  exportEventParticipantsCsv,
  listEventParticipants,
  type EventParticipantsListData,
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

function ParticipantsListContent({ eventId }: { eventId: string }) {
  const [data, setData] = useState<EventParticipantsListData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [exportError, setExportError] = useState('');
  const [exporting, setExporting] = useState(false);

  const [searchInput, setSearchInput] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [ticketCategoryId, setTicketCategoryId] = useState('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [page, setPage] = useState(1);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchInput.trim());
      setPage(1);
    }, 350);
    return () => clearTimeout(timer);
  }, [searchInput]);

  const fetchParticipants = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const result = await listEventParticipants(eventId, {
        search: debouncedSearch || undefined,
        ticketCategoryId: ticketCategoryId || undefined,
        dateFrom: dateFrom || undefined,
        dateTo: dateTo || undefined,
        page,
        limit: 20,
      });
      setData(result);
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Unable to load participants.');
    } finally {
      setLoading(false);
    }
  }, [eventId, debouncedSearch, ticketCategoryId, dateFrom, dateTo, page]);

  useEffect(() => {
    void fetchParticipants();
  }, [fetchParticipants]);

  function handleSearchSubmit(e: FormEvent) {
    e.preventDefault();
    setDebouncedSearch(searchInput.trim());
    setPage(1);
  }

  function handleResetFilters() {
    setSearchInput('');
    setDebouncedSearch('');
    setTicketCategoryId('');
    setDateFrom('');
    setDateTo('');
    setPage(1);
  }

  async function handleExportCsv() {
    setExportError('');
    setExporting(true);
    try {
      await exportEventParticipantsCsv(eventId, {
        search: debouncedSearch || undefined,
        ticketCategoryId: ticketCategoryId || undefined,
        dateFrom: dateFrom || undefined,
        dateTo: dateTo || undefined,
      });
    } catch (err) {
      setExportError(err instanceof ApiClientError ? err.message : 'CSV export failed.');
    } finally {
      setExporting(false);
    }
  }

  const hasActiveFilters = Boolean(debouncedSearch || ticketCategoryId || dateFrom || dateTo);

  return (
    <div className="space-y-6">
      <div>
        <Link
          href={`/events/${eventId}`}
          className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-slate-900"
        >
          <ArrowLeft aria-hidden="true" className="h-3.5 w-3.5" />
          Back to event details
        </Link>

        <div className="mt-2 flex flex-wrap items-start justify-between gap-4">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
              {data ? `Participants — ${data.event.title}` : 'Event Participants'}
            </h1>
            <p className="mt-1 text-sm text-slate-600">
              Search, filter, inspect dynamic registration answers, and export participant CSVs.
            </p>
          </div>

          <button
            type="button"
            disabled={exporting || Boolean(error)}
            onClick={() => void handleExportCsv()}
            className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-60"
          >
            <Download aria-hidden="true" className="h-4 w-4" />
            {exporting ? 'Exporting CSV...' : 'Export CSV'}
          </button>
        </div>
      </div>

      {exportError && (
        <div role="alert" className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-900">
          {exportError}
        </div>
      )}

      {data && (
        <section aria-label="Registration summary" className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
            <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
              Total Registrations
            </p>
            <p className="mt-1 text-2xl font-semibold text-slate-900">
              {data.summary.totalRegistrations}
            </p>
            <p className="mt-0.5 text-xs text-slate-500">
              Showing {data.summary.filteredTotal} matching current filters
            </p>
          </div>

          {data.summary.ticketCounts.slice(0, 3).map((tc) => (
            <div key={tc.id} className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
              <p className="truncate text-xs font-medium uppercase tracking-wide text-slate-500">
                {tc.name}
              </p>
              <p className="mt-1 text-2xl font-semibold text-slate-900">
                {tc.registeredCount}
                <span className="ml-1 text-sm font-normal text-slate-500">/ {tc.capacity}</span>
              </p>
              <p className="mt-0.5 text-xs text-slate-500">Free seats claimed</p>
            </div>
          ))}
        </section>
      )}

      <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs sm:p-5">
        <form onSubmit={handleSearchSubmit} className="grid gap-3 md:grid-cols-12">
          <div className="md:col-span-4">
            <label htmlFor="participant-search" className="mb-1 block text-xs font-medium text-slate-700">
              Search participant or code
            </label>
            <div className="relative">
              <Search
                aria-hidden="true"
                className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400"
              />
              <input
                id="participant-search"
                type="search"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="Name, email, phone, or EVT-..."
                className="w-full rounded-lg border border-slate-300 bg-white py-2 pl-9 pr-3 text-sm text-slate-900 focus:border-slate-900 focus:outline-none"
              />
            </div>
          </div>

          <div className="md:col-span-3">
            <label htmlFor="ticket-filter" className="mb-1 block text-xs font-medium text-slate-700">
              Ticket category
            </label>
            <select
              id="ticket-filter"
              value={ticketCategoryId}
              onChange={(e) => {
                setTicketCategoryId(e.target.value);
                setPage(1);
              }}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-slate-900 focus:outline-none"
            >
              <option value="">All ticket categories</option>
              {(data?.summary.ticketCounts ?? []).map((tc) => (
                <option key={tc.id} value={tc.id}>
                  {tc.name} ({tc.registeredCount})
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-2">
            <label htmlFor="date-from" className="mb-1 block text-xs font-medium text-slate-700">
              Registered from
            </label>
            <input
              id="date-from"
              type="date"
              value={dateFrom}
              onChange={(e) => {
                setDateFrom(e.target.value);
                setPage(1);
              }}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-slate-900 focus:outline-none"
            />
          </div>

          <div className="md:col-span-2">
            <label htmlFor="date-to" className="mb-1 block text-xs font-medium text-slate-700">
              Registered to
            </label>
            <input
              id="date-to"
              type="date"
              value={dateTo}
              onChange={(e) => {
                setDateTo(e.target.value);
                setPage(1);
              }}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-slate-900 focus:outline-none"
            />
          </div>

          <div className="flex items-end gap-2 md:col-span-1">
            {hasActiveFilters && (
              <button
                type="button"
                onClick={handleResetFilters}
                className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                Reset
              </button>
            )}
          </div>
        </form>
      </section>

      {error ? (
        <div role="alert" className="rounded-xl border border-red-200 bg-red-50 p-5 text-sm text-red-900">
          <p>{error}</p>
          <button
            type="button"
            onClick={() => void fetchParticipants()}
            className="mt-3 rounded-lg border border-red-300 bg-white px-3 py-1.5 text-xs font-semibold text-red-900 hover:bg-red-100"
          >
            Try again
          </button>
        </div>
      ) : loading ? (
        <div role="status" className="space-y-3">
          <div className="h-16 animate-pulse rounded-xl border border-slate-200 bg-white" />
          <div className="h-16 animate-pulse rounded-xl border border-slate-200 bg-white" />
          <div className="h-16 animate-pulse rounded-xl border border-slate-200 bg-white" />
        </div>
      ) : data && data.participants.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-300 bg-white p-10 text-center">
          <Users aria-hidden="true" className="mx-auto h-8 w-8 text-slate-400" />
          <h2 className="mt-3 text-base font-semibold text-slate-900">
            {hasActiveFilters ? 'No matching participants' : 'No participants yet'}
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            {hasActiveFilters
              ? 'Try clearing or adjusting your search term, ticket category, or date range filters.'
              : 'Published event registrations will appear here as soon as attendees sign up.'}
          </p>
          {hasActiveFilters && (
            <button
              type="button"
              onClick={handleResetFilters}
              className="mt-4 rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50"
            >
              Clear filters
            </button>
          )}
        </div>
      ) : data ? (
        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs">
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
              <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-600">
                <tr>
                  <th scope="col" className="px-4 py-3">
                    Code
                  </th>
                  <th scope="col" className="px-4 py-3">
                    Participant
                  </th>
                  <th scope="col" className="px-4 py-3">
                    Ticket
                  </th>
                  <th scope="col" className="px-4 py-3">
                    Status
                  </th>
                  <th scope="col" className="px-4 py-3">
                    Registered
                  </th>
                  <th scope="col" className="px-4 py-3 text-right">
                    Action
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {data.participants.map((p) => (
                  <tr key={p.id} className="hover:bg-slate-50/70">
                    <td className="whitespace-nowrap px-4 py-3 font-mono text-xs font-semibold text-slate-900">
                      {p.registrationCode}
                    </td>
                    <td className="px-4 py-3">
                      <p className="font-medium text-slate-900">{p.participantName}</p>
                      <p className="text-xs text-slate-600">{p.participantEmail}</p>
                      {p.participantPhone && (
                        <p className="text-xs text-slate-500">{p.participantPhone}</p>
                      )}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-slate-700">
                      {p.ticketCategory.name}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3">
                      <StatusBadge value={p.status} />
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-xs text-slate-600">
                      {formatDateTime(p.createdAt)}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-right">
                      <Link
                        href={`/events/${eventId}/participants/${p.id}`}
                        className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-800 hover:bg-slate-50"
                      >
                        View details
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 px-4 py-3 text-xs text-slate-600">
            <span>
              Page {data.pagination.page} of {data.pagination.totalPages} ({data.pagination.total}{' '}
              total)
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={data.pagination.page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 font-medium text-slate-800 hover:bg-slate-50 disabled:opacity-50"
              >
                Previous
              </button>
              <button
                type="button"
                disabled={data.pagination.page >= data.pagination.totalPages}
                onClick={() => setPage((p) => p + 1)}
                className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 font-medium text-slate-800 hover:bg-slate-50 disabled:opacity-50"
              >
                Next
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}

export default function EventParticipantsPage() {
  const params = useParams<{ eventId: string }>();

  return (
    <OrganizationShell>
      {() => <ParticipantsListContent eventId={params.eventId} />}
    </OrganizationShell>
  );
}
