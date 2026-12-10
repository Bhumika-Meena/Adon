'use client';

import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { ArrowRight, Building2, CalendarDays, ShieldAlert, Users } from 'lucide-react';
import { AdminShell } from '@/components/layout/AdminShell';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { ApiClientError, getAdminOverview, type AdminOverviewData } from '@/lib/api';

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

function AdminOverviewContent() {
  const [data, setData] = useState<AdminOverviewData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadOverview = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const result = await getAdminOverview();
      setData(result);
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Unable to load platform overview.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadOverview();
  }, [loadOverview]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
            Platform Overview
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Platform-wide organization status, published events, and moderation activity.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <Link
            href="/admin/organizations"
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50"
          >
            <Building2 aria-hidden="true" className="h-3.5 w-3.5" />
            Manage Organizations
          </Link>
          <Link
            href="/admin/events"
            className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-slate-800"
          >
            <CalendarDays aria-hidden="true" className="h-3.5 w-3.5" />
            Review Events
          </Link>
        </div>
      </div>

      {error ? (
        <div role="alert" className="rounded-xl border border-red-200 bg-red-50 p-5 text-sm text-red-900">
          <p>{error}</p>
          <button
            type="button"
            onClick={() => void loadOverview()}
            className="mt-3 rounded-lg border border-red-300 bg-white px-3 py-1.5 text-xs font-semibold text-red-900 hover:bg-red-100"
          >
            Try again
          </button>
        </div>
      ) : loading || !data ? (
        <div role="status" className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[1, 2, 3, 4].map((idx) => (
            <div key={idx} className="h-28 animate-pulse rounded-xl border border-slate-200 bg-white" />
          ))}
        </div>
      ) : (
        <>
          <section aria-label="Platform aggregates" className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
              <div className="flex items-center justify-between text-xs font-medium uppercase tracking-wide text-slate-500">
                <span>Organizations</span>
                <Building2 aria-hidden="true" className="h-4 w-4 text-slate-400" />
              </div>
              <p className="mt-2 text-3xl font-semibold text-slate-900">
                {data.counts.totalOrganizations}
              </p>
              <p className="mt-1 text-xs text-slate-600">
                {data.counts.activeOrganizations} active · {data.counts.inactiveOrganizations}{' '}
                inactive
              </p>
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
              <div className="flex items-center justify-between text-xs font-medium uppercase tracking-wide text-slate-500">
                <span>Total Events</span>
                <CalendarDays aria-hidden="true" className="h-4 w-4 text-slate-400" />
              </div>
              <p className="mt-2 text-3xl font-semibold text-slate-900">
                {data.counts.totalEvents}
              </p>
              <p className="mt-1 text-xs text-slate-600">
                {data.counts.publishedEvents} live published
              </p>
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
              <div className="flex items-center justify-between text-xs font-medium uppercase tracking-wide text-slate-500">
                <span>Taken Down</span>
                <ShieldAlert aria-hidden="true" className="h-4 w-4 text-red-500" />
              </div>
              <p className="mt-2 text-3xl font-semibold text-slate-900">
                {data.counts.takenDownEvents}
              </p>
              <p className="mt-1 text-xs text-slate-600">Removed from public discovery</p>
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
              <div className="flex items-center justify-between text-xs font-medium uppercase tracking-wide text-slate-500">
                <span>Registrations</span>
                <Users aria-hidden="true" className="h-4 w-4 text-slate-400" />
              </div>
              <p className="mt-2 text-3xl font-semibold text-slate-900">
                {data.counts.totalRegistrations}
              </p>
              <p className="mt-1 text-xs text-slate-600">Confirmed &amp; historical bookings</p>
            </div>
          </section>

          <section className="grid gap-4 sm:grid-cols-2">
            <Link
              href="/admin/organizations"
              className="group flex items-center justify-between rounded-xl border border-slate-200 bg-white p-5 shadow-xs transition hover:border-slate-300"
            >
              <div>
                <h2 className="text-base font-semibold text-slate-900">Organization Accounts</h2>
                <p className="mt-1 text-sm text-slate-600">
                  Search organizations, inspect event totals, and activate or suspend accounts.
                </p>
              </div>
              <ArrowRight
                aria-hidden="true"
                className="h-5 w-5 text-slate-400 transition group-hover:translate-x-0.5 group-hover:text-slate-800"
              />
            </Link>

            <Link
              href="/admin/events"
              className="group flex items-center justify-between rounded-xl border border-slate-200 bg-white p-5 shadow-xs transition hover:border-slate-300"
            >
              <div>
                <h2 className="text-base font-semibold text-slate-900">Platform Event Oversight</h2>
                <p className="mt-1 text-sm text-slate-600">
                  Audit events across organizations and take down policy violations with reasons.
                </p>
              </div>
              <ArrowRight
                aria-hidden="true"
                className="h-5 w-5 text-slate-400 transition group-hover:translate-x-0.5 group-hover:text-slate-800"
              />
            </Link>
          </section>

          <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs sm:p-6">
            <h2 className="text-base font-semibold text-slate-900">Recent Moderation Audit Log</h2>
            {data.recentAuditLogs.length === 0 ? (
              <p className="mt-2 text-sm text-slate-600">
                No administrative moderation actions have been recorded yet.
              </p>
            ) : (
              <div className="mt-4 overflow-x-auto">
                <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
                  <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-600">
                    <tr>
                      <th scope="col" className="px-3 py-2.5">
                        Action
                      </th>
                      <th scope="col" className="px-3 py-2.5">
                        Target
                      </th>
                      <th scope="col" className="px-3 py-2.5">
                        Reason
                      </th>
                      <th scope="col" className="px-3 py-2.5">
                        Administrator
                      </th>
                      <th scope="col" className="px-3 py-2.5">
                        Timestamp
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {data.recentAuditLogs.map((log) => (
                      <tr key={log.id}>
                        <td className="whitespace-nowrap px-3 py-2.5">
                          <StatusBadge value={log.action} />
                        </td>
                        <td className="whitespace-nowrap px-3 py-2.5 text-xs">
                          <Link
                            href={
                              log.targetType === 'ORGANIZATION'
                                ? `/admin/organizations/${log.targetId}`
                                : `/admin/events/${log.targetId}`
                            }
                            className="font-mono text-slate-800 underline decoration-slate-300 hover:text-slate-950"
                          >
                            {log.targetType} · {log.targetId.slice(0, 8)}
                          </Link>
                        </td>
                        <td className="max-w-xs truncate px-3 py-2.5 text-slate-700">
                          {log.reason || '—'}
                        </td>
                        <td className="whitespace-nowrap px-3 py-2.5 text-xs text-slate-600">
                          {log.admin.email}
                        </td>
                        <td className="whitespace-nowrap px-3 py-2.5 text-xs text-slate-600">
                          {formatDateTime(log.createdAt)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </>
      )}
    </div>
  );
}

export default function AdminOverviewPage() {
  return <AdminShell>{() => <AdminOverviewContent />}</AdminShell>;
}
