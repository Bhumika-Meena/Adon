'use client';

import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useEffect, useState } from 'react';
import { ArrowLeft } from 'lucide-react';
import { EventForm } from '@/components/events/EventForm';
import { OrganizationShell } from '@/components/layout/OrganizationShell';
import { ApiClientError, getEvent, type EventDetail } from '@/lib/api';

function EditEventContent({ eventId }: { eventId: string }) {
  const [event, setEvent] = useState<EventDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const res = await getEvent(eventId);
        if (active) setEvent(res.event);
      } catch (err) {
        if (active) {
          setError(err instanceof ApiClientError ? err.message : 'Unable to load event.');
        }
      } finally {
        if (active) setLoading(false);
      }
    }
    void load();
    return () => {
      active = false;
    };
  }, [eventId]);

  if (loading) {
    return <div role="status" className="h-64 animate-pulse rounded-xl border border-slate-200 bg-white" />;
  }

  if (error || !event) {
    return (
      <div role="alert" className="rounded-xl border border-red-200 bg-red-50 p-5 text-sm text-red-900">
        {error || 'Event not found.'}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <Link
          href={`/events/${event.id}`}
          className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-slate-900"
        >
          <ArrowLeft aria-hidden="true" className="h-3.5 w-3.5" />
          Back to event management
        </Link>
        <h1 className="mt-2 text-2xl font-semibold tracking-tight text-slate-900">
          Edit Event: {event.title}
        </h1>
      </div>

      <EventForm modeType="edit" initialEvent={event} />
    </div>
  );
}

export default function EditEventPage() {
  const params = useParams<{ eventId: string }>();
  return <OrganizationShell>{() => <EditEventContent eventId={params.eventId} />}</OrganizationShell>;
}
