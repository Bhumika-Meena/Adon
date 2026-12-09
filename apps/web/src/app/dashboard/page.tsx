'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { Calendar, Plus, Ticket, Users } from 'lucide-react';
import { OrganizationShell } from '@/components/layout/OrganizationShell';
import { StatusBadge } from '@/components/ui/StatusBadge';
import {
  ApiClientError,
  getDashboardOverview,
  type DashboardOverviewData,
} from '@/lib/api';

function formatEventDate(iso: string, timezone: string): string {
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

function DashboardContent() {
  const [data, setData] = useState<DashboardOverviewData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true);
      setError('');
      try {
        const res = await getDashboardOverview();
        if (active) setData(res);
      } catch (err) {
        if (!active) return;
        setError(err instanceof ApiClientError ? err.message : 'Unable to load dashboard metrics.');
      } finally {
        if (active) setLoading(false);
      }
    }
    void load();
    return () => {
      active = false;
    };
  }, []);

  if (loading) {
    return (
      <div role="status" className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[1, 2, 3, 4].map((n) => (
          <div key={n} className="h-24 animate-pulse rounded-xl border border-slate-200 bg-white" />
        ))}
      </div>
    );
  }

  if (error) {
    return (
      <div role="alert" className="rounded-xl border border-red-200 bg-red-50 p-5 text-sm text-red-900">
        {error}
      </div>
    );
  }

  if (!data) return null;

  const stats = [
    { label: 'Total Events', value: data.counts.totalEvents, icon: Calendar },
    { label: 'Published Events', value: data.counts.publishedEvents, icon: Ticket },
    { label: 'Upcoming Events', value: data.counts.upcomingEvents, icon: Calendar },
    { label: 'Total Registrations', value: data.counts.totalRegistrations, icon: Users },
  ];

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
            Organization Dashboard
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Overview scoped exclusively to your organization&apos;s events and registrations.
          </p>
        </div>
        <Link
          href="/events/new"
          className="inline-flex items-center gap-2 rounded-lg bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white hover:bg-slate-800"
        >
          <Plus aria-hidden="true" className="h-4 w-4" />
          Create new event
        </Link>
      </div>

      <section aria-label="Organization metrics" className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {stats.map((stat) => {
          const Icon = stat.icon;
          return (
            <div key={stat.label} className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
              <div className="flex items-center justify-between text-xs font-medium uppercase tracking-wide text-slate-500">
                <span>{stat.label}</span>
                <Icon aria-hidden="true" className="h-4 w-4 text-slate-400" />
              </div>
              <p className="mt-2 text-3xl font-semibold text-slate-900">{stat.value}</p>
            </div>
          );
        })}
      </section>

      <div className="grid gap-6 lg:grid-cols-2">
        <section aria-labelledby="upcoming-heading" className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs">
          <div className="mb-4 flex items-center justify-between">
            <h2 id="upcoming-heading" className="text-base font-semibold text-slate-900">
              Upcoming Events
            </h2>
            <Link href="/events" className="text-xs font-medium text-slate-700 underline underline-offset-4">
              View all
            </Link>
          </div>
          {data.upcomingEvents.length === 0 ? (
            <div className="rounded-lg border border-dashed border-slate-300 bg-slate-50 p-5 text-center text-sm text-slate-600">
              No upcoming events yet.{' '}
              <Link href="/events/new" className="font-medium text-slate-900 underline">
                Create your first event
              </Link>
              .
            </div>
          ) : (
            <ul className="divide-y divide-slate-200">
              {data.upcomingEvents.map((ev) => (
                <li key={ev.id} className="flex flex-wrap items-center justify-between gap-2 py-3">
                  <div>
                    <Link href={`/events/${ev.id}`} className="font-medium text-slate-900 hover:underline">
                      {ev.title}
                    </Link>
                    <p className="text-xs text-slate-500">
                      {formatEventDate(ev.startAt, ev.timezone)} ({ev.timezone})
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <StatusBadge value={ev.status} />
                    <span className="text-xs text-slate-600">{ev.registrationsCount} reg.</span>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section aria-labelledby="past-heading" className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs">
          <div className="mb-4 flex items-center justify-between">
            <h2 id="past-heading" className="text-base font-semibold text-slate-900">
              Past Events ({data.counts.pastEvents})
            </h2>
          </div>
          {data.pastEvents.length === 0 ? (
            <div className="rounded-lg border border-dashed border-slate-300 bg-slate-50 p-5 text-center text-sm text-slate-600">
              No past events recorded yet.
            </div>
          ) : (
            <ul className="divide-y divide-slate-200">
              {data.pastEvents.map((ev) => (
                <li key={ev.id} className="flex flex-wrap items-center justify-between gap-2 py-3">
                  <div>
                    <Link href={`/events/${ev.id}`} className="font-medium text-slate-900 hover:underline">
                      {ev.title}
                    </Link>
                    <p className="text-xs text-slate-500">
                      {formatEventDate(ev.startAt, ev.timezone)}
                    </p>
                  </div>
                  <StatusBadge value={ev.status} />
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      <section aria-labelledby="recent-regs-heading" className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs">
        <h2 id="recent-regs-heading" className="mb-4 text-base font-semibold text-slate-900">
          Recent Registrations
        </h2>
        {data.recentRegistrations.length === 0 ? (
          <div className="rounded-lg border border-dashed border-slate-300 bg-slate-50 p-5 text-center text-sm text-slate-600">
            No participant registrations yet. Publish an event and share its public link once ready.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 text-xs uppercase text-slate-500">
                <tr>
                  <th scope="col" className="py-2 pr-4">Participant</th>
                  <th scope="col" className="py-2 pr-4">Event</th>
                  <th scope="col" className="py-2 pr-4">Ticket</th>
                  <th scope="col" className="py-2">Code</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {data.recentRegistrations.map((reg) => (
                  <tr key={reg.id}>
                    <td className="py-2.5 pr-4">
                      <div className="font-medium text-slate-900">{reg.participantName}</div>
                      <div className="text-xs text-slate-500">{reg.participantEmail}</div>
                    </td>
                    <td className="py-2.5 pr-4">
                      <Link href={`/events/${reg.event.id}`} className="text-slate-800 hover:underline">
                        {reg.event.title}
                      </Link>
                    </td>
                    <td className="py-2.5 pr-4 text-slate-700">{reg.ticketCategory.name}</td>
                    <td className="py-2.5 font-mono text-xs text-slate-600">{reg.registrationCode}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}

export default function OrganizationDashboardPage() {
  return <OrganizationShell>{() => <DashboardContent />}</OrganizationShell>;
}
