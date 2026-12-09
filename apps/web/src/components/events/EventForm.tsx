'use client';

import { useRouter } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import { z } from 'zod';
import { FormField } from '@/components/ui/FormField';
import {
  ApiClientError,
  createEvent,
  updateEvent,
  type EventDetail,
  type EventMode,
} from '@/lib/api';

const COMMON_TIMEZONES = [
  'UTC',
  'Asia/Kolkata',
  'America/New_York',
  'America/Chicago',
  'America/Los_Angeles',
  'Europe/London',
  'Europe/Berlin',
  'Asia/Singapore',
  'Australia/Sydney',
];

function toDateTimeLocalValue(iso?: string): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

const eventFormSchema = z
  .object({
    title: z.string().trim().min(3, 'Title must be at least 3 characters').max(140),
    description: z.string().trim().min(10, 'Description must be at least 10 characters').max(5000),
    category: z.string().trim().min(2, 'Category is required').max(80),
    mode: z.enum(['ONLINE', 'OFFLINE', 'HYBRID']),
    venue: z.string().trim().max(300).optional(),
    startAt: z.string().min(1, 'Start date/time is required'),
    endAt: z.string().min(1, 'End date/time is required'),
    timezone: z.string().trim().min(1, 'Timezone is required').max(80),
    organizerName: z.string().trim().min(2, 'Organizer name is required').max(120),
    contactEmail: z.string().trim().email('Enter a valid contact email'),
    contactPhone: z
      .string()
      .trim()
      .refine((v) => v === '' || /^[+\d\s()-]{7,25}$/.test(v), 'Enter a valid phone number')
      .optional(),
    maxRegistrations: z
      .string()
      .trim()
      .refine((v) => v === '' || (/^\d+$/.test(v) && Number(v) >= 1), 'Must be a positive whole number')
      .optional(),
  })
  .superRefine((data, ctx) => {
    const startMs = Date.parse(data.startAt);
    const endMs = Date.parse(data.endAt);
    if (Number.isNaN(startMs)) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, path: ['startAt'], message: 'Invalid start date/time' });
    }
    if (Number.isNaN(endMs)) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, path: ['endAt'], message: 'Invalid end date/time' });
    }
    if (!Number.isNaN(startMs) && !Number.isNaN(endMs) && endMs <= startMs) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['endAt'],
        message: 'End date/time must be after start date/time.',
      });
    }
    if ((data.mode === 'OFFLINE' || data.mode === 'HYBRID') && (!data.venue || data.venue.trim().length < 2)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['venue'],
        message: 'Venue/location is required for offline and hybrid events.',
      });
    }
  });

interface EventFormProps {
  modeType: 'create' | 'edit';
  initialEvent?: EventDetail;
  defaultOrganizerName?: string;
  defaultContactEmail?: string;
}

export function EventForm({
  modeType,
  initialEvent,
  defaultOrganizerName = '',
  defaultContactEmail = '',
}: EventFormProps) {
  const router = useRouter();
  const [title, setTitle] = useState(initialEvent?.title ?? '');
  const [description, setDescription] = useState(initialEvent?.description ?? '');
  const [category, setCategory] = useState(initialEvent?.category ?? '');
  const [mode, setMode] = useState<EventMode>(initialEvent?.mode ?? 'OFFLINE');
  const [venue, setVenue] = useState(initialEvent?.venue ?? '');
  const [startAt, setStartAt] = useState(toDateTimeLocalValue(initialEvent?.startAt));
  const [endAt, setEndAt] = useState(toDateTimeLocalValue(initialEvent?.endAt));
  const [timezone, setTimezone] = useState(initialEvent?.timezone ?? 'UTC');
  const [organizerName, setOrganizerName] = useState(
    initialEvent?.organizerName ?? defaultOrganizerName
  );
  const [contactEmail, setContactEmail] = useState(
    initialEvent?.contactEmail ?? defaultContactEmail
  );
  const [contactPhone, setContactPhone] = useState(initialEvent?.contactPhone ?? '');
  const [maxRegistrations, setMaxRegistrations] = useState(
    initialEvent?.maxRegistrations != null ? String(initialEvent.maxRegistrations) : ''
  );

  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [apiError, setApiError] = useState('');
  const [successMessage, setSuccessMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setApiError('');
    setSuccessMessage('');

    const parsed = eventFormSchema.safeParse({
      title,
      description,
      category,
      mode,
      venue,
      startAt,
      endAt,
      timezone,
      organizerName,
      contactEmail,
      contactPhone,
      maxRegistrations,
    });

    if (!parsed.success) {
      const nextErrors: Record<string, string> = {};
      for (const issue of parsed.error.issues) {
        const key = String(issue.path[0] ?? 'form');
        if (!nextErrors[key]) {
          nextErrors[key] = issue.message;
        }
      }
      setFieldErrors(nextErrors);
      return;
    }

    setFieldErrors({});
    setSubmitting(true);

    const payload = {
      title: parsed.data.title,
      description: parsed.data.description,
      category: parsed.data.category,
      mode: parsed.data.mode,
      venue: parsed.data.venue ? parsed.data.venue : null,
      startAt: new Date(parsed.data.startAt).toISOString(),
      endAt: new Date(parsed.data.endAt).toISOString(),
      timezone: parsed.data.timezone,
      organizerName: parsed.data.organizerName,
      contactEmail: parsed.data.contactEmail,
      contactPhone: parsed.data.contactPhone ? parsed.data.contactPhone : null,
      maxRegistrations: parsed.data.maxRegistrations ? Number(parsed.data.maxRegistrations) : null,
    };

    try {
      if (modeType === 'create') {
        const res = await createEvent(payload);
        setSuccessMessage('Event created! Opening event management...');
        router.replace(`/events/${res.event.id}`);
      } else if (initialEvent) {
        await updateEvent(initialEvent.id, payload);
        setSuccessMessage('Event details updated.');
        router.replace(`/events/${initialEvent.id}`);
      }
    } catch (error) {
      if (error instanceof ApiClientError) {
        setApiError(error.message);
        if (error.details.length > 0) {
          const nextErrors: Record<string, string> = {};
          for (const detail of error.details) {
            nextErrors[detail.field] = detail.message;
          }
          setFieldErrors(nextErrors);
        }
      } else {
        setApiError('Unable to save event. Please try again.');
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-6 rounded-xl border border-slate-200 bg-white p-6 shadow-xs" noValidate>
      {apiError && (
        <div role="alert" className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-900">
          {apiError}
        </div>
      )}

      {successMessage && (
        <div role="status" className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-900">
          {successMessage}
        </div>
      )}

      <div className="grid gap-5 sm:grid-cols-2">
        <div className="sm:col-span-2">
          <FormField id="ev-title" label="Event title" required error={fieldErrors.title}>
            <input
              id="ev-title"
              name="title"
              type="text"
              required
              aria-invalid={Boolean(fieldErrors.title)}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-base text-slate-900 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-slate-900"
            />
          </FormField>
        </div>

        <FormField id="ev-category" label="Category" required hint="e.g. Conference, Workshop, Hackathon" error={fieldErrors.category}>
          <input
            id="ev-category"
            name="category"
            type="text"
            required
            aria-invalid={Boolean(fieldErrors.category)}
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-base text-slate-900 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-slate-900"
          />
        </FormField>

        <FormField id="ev-mode" label="Event format" required error={fieldErrors.mode}>
          <select
            id="ev-mode"
            name="mode"
            value={mode}
            onChange={(e) => setMode(e.target.value as EventMode)}
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-base text-slate-900 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-slate-900"
          >
            <option value="OFFLINE">Offline (In-person)</option>
            <option value="ONLINE">Online (Virtual)</option>
            <option value="HYBRID">Hybrid</option>
          </select>
        </FormField>

        <div className="sm:col-span-2">
          <FormField
            id="ev-venue"
            label={mode === 'ONLINE' ? 'Meeting platform / URL note (optional)' : 'Venue / location'}
            required={mode !== 'ONLINE'}
            error={fieldErrors.venue}
          >
            <input
              id="ev-venue"
              name="venue"
              type="text"
              required={mode !== 'ONLINE'}
              aria-invalid={Boolean(fieldErrors.venue)}
              value={venue}
              onChange={(e) => setVenue(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-base text-slate-900 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-slate-900"
            />
          </FormField>
        </div>

        <div className="sm:col-span-2">
          <FormField id="ev-description" label="Description" required error={fieldErrors.description}>
            <textarea
              id="ev-description"
              name="description"
              rows={4}
              required
              aria-invalid={Boolean(fieldErrors.description)}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-base text-slate-900 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-slate-900"
            />
          </FormField>
        </div>

        <FormField id="ev-start" label="Start date & time" required error={fieldErrors.startAt}>
          <input
            id="ev-start"
            name="startAt"
            type="datetime-local"
            required
            aria-invalid={Boolean(fieldErrors.startAt)}
            value={startAt}
            onChange={(e) => setStartAt(e.target.value)}
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-base text-slate-900 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-slate-900"
          />
        </FormField>

        <FormField id="ev-end" label="End date & time" required error={fieldErrors.endAt}>
          <input
            id="ev-end"
            name="endAt"
            type="datetime-local"
            required
            aria-invalid={Boolean(fieldErrors.endAt)}
            value={endAt}
            onChange={(e) => setEndAt(e.target.value)}
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-base text-slate-900 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-slate-900"
          />
        </FormField>

        <FormField id="ev-timezone" label="Timezone (IANA)" required hint="e.g. UTC, Asia/Kolkata, America/New_York" error={fieldErrors.timezone}>
          <input
            id="ev-timezone"
            name="timezone"
            type="text"
            list="iana-timezones"
            required
            aria-invalid={Boolean(fieldErrors.timezone)}
            value={timezone}
            onChange={(e) => setTimezone(e.target.value)}
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-base text-slate-900 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-slate-900"
          />
          <datalist id="iana-timezones">
            {COMMON_TIMEZONES.map((tz) => (
              <option key={tz} value={tz} />
            ))}
          </datalist>
        </FormField>

        <FormField
          id="ev-max"
          label="Overall registration cap (optional)"
          hint="Leave blank for ticket-category-level capacity only."
          error={fieldErrors.maxRegistrations}
        >
          <input
            id="ev-max"
            name="maxRegistrations"
            type="number"
            min={1}
            step={1}
            aria-invalid={Boolean(fieldErrors.maxRegistrations)}
            value={maxRegistrations}
            onChange={(e) => setMaxRegistrations(e.target.value)}
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-base text-slate-900 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-slate-900"
          />
        </FormField>

        <FormField id="ev-org-name" label="Organizer display name" required error={fieldErrors.organizerName}>
          <input
            id="ev-org-name"
            name="organizerName"
            type="text"
            required
            aria-invalid={Boolean(fieldErrors.organizerName)}
            value={organizerName}
            onChange={(e) => setOrganizerName(e.target.value)}
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-base text-slate-900 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-slate-900"
          />
        </FormField>

        <FormField id="ev-contact-email" label="Contact email" required error={fieldErrors.contactEmail}>
          <input
            id="ev-contact-email"
            name="contactEmail"
            type="email"
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            required
            aria-invalid={Boolean(fieldErrors.contactEmail)}
            value={contactEmail}
            onChange={(e) => setContactEmail(e.target.value)}
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-base text-slate-900 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-slate-900"
          />
        </FormField>

        <FormField id="ev-contact-phone" label="Contact phone (optional)" error={fieldErrors.contactPhone}>
          <input
            id="ev-contact-phone"
            name="contactPhone"
            type="tel"
            aria-invalid={Boolean(fieldErrors.contactPhone)}
            value={contactPhone}
            onChange={(e) => setContactPhone(e.target.value)}
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-base text-slate-900 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-slate-900"
          />
        </FormField>
      </div>

      <div className="flex flex-wrap items-center justify-end gap-3 border-t border-slate-200 pt-4">
        <button
          type="button"
          onClick={() => router.back()}
          className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-800 hover:bg-slate-50"
        >
          Cancel
        </button>
        <button
          type="submit"
          disabled={submitting}
          className="rounded-lg bg-slate-900 px-5 py-2 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-60"
        >
          {submitting
            ? modeType === 'create'
              ? 'Creating event...'
              : 'Saving changes...'
            : modeType === 'create'
              ? 'Create event'
              : 'Save changes'}
        </button>
      </div>
    </form>
  );
}
