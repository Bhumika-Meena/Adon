'use client';

import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';
import { EventForm } from '@/components/events/EventForm';
import { OrganizationShell } from '@/components/layout/OrganizationShell';

export default function CreateEventPage() {
  return (
    <OrganizationShell>
      {(organization) => (
        <div className="space-y-6">
          <div>
            <Link
              href="/events"
              className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-slate-900"
            >
              <ArrowLeft aria-hidden="true" className="h-3.5 w-3.5" />
              Back to events
            </Link>
            <h1 className="mt-2 text-2xl font-semibold tracking-tight text-slate-900">
              Create New Event
            </h1>
            <p className="mt-1 text-sm text-slate-600">
              Set up core event details first. Next, upload media, configure tickets, and publish.
            </p>
          </div>

          <EventForm
            modeType="create"
            defaultOrganizerName={organization.name}
            defaultContactEmail={organization.email}
          />
        </div>
      )}
    </OrganizationShell>
  );
}
