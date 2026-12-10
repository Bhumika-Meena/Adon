'use client';

import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  Plus,
  RotateCcw,
  Save,
  Trash2,
} from 'lucide-react';
import { DynamicRegistrationForm } from '@/components/public-event/DynamicRegistrationForm';
import {
  ApiClientError,
  getEvent,
  getRegistrationForm,
  saveRegistrationForm,
  type EventDetail,
} from '@/lib/api';
import {
  CHOICE_FIELD_TYPES,
  FIELD_TYPE_LABELS,
  REGISTRATION_FIELD_TYPES,
  type RegistrationFieldConfig,
  type RegistrationFieldType,
} from '@/lib/builderContracts';
import { cn } from '@/lib/utils';

function toFieldKey(label: string): string {
  const cleaned = label
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .replace(/^[0-9]+/, '');
  return cleaned.length >= 2 ? cleaned.slice(0, 48) : `field_${Math.random().toString(36).slice(2, 6)}`;
}

function normalizePositions(fields: RegistrationFieldConfig[]): RegistrationFieldConfig[] {
  return fields.map((f, index) => ({ ...f, position: index }));
}

export function DynamicFormBuilder({ eventId }: { eventId: string }) {
  const [event, setEvent] = useState<EventDetail | null>(null);
  const [fields, setFields] = useState<RegistrationFieldConfig[]>([]);
  const [selectedIndex, setSelectedIndex] = useState<number>(0);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [loadError, setLoadError] = useState('');
  const [saveError, setSaveError] = useState('');
  const [saveSuccess, setSaveSuccess] = useState('');

  const loadAll = useCallback(async () => {
    setLoading(true);
    setLoadError('');
    try {
      const [evRes, formRes] = await Promise.all([
        getEvent(eventId),
        getRegistrationForm(eventId),
      ]);
      setEvent(evRes.event);
      setFields(normalizePositions(formRes.fields));
      setSelectedIndex(0);
      setDirty(false);
    } catch (err) {
      setLoadError(
        err instanceof ApiClientError ? err.message : 'Unable to load registration form schema.'
      );
    } finally {
      setLoading(false);
    }
  }, [eventId]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  function updateFieldAt(
    index: number,
    updater: (prev: RegistrationFieldConfig) => RegistrationFieldConfig
  ) {
    setFields((prev) =>
      normalizePositions(prev.map((item, idx) => (idx === index ? updater(item) : item)))
    );
    setDirty(true);
    setSaveSuccess('');
  }

  function handleAddField(type: RegistrationFieldType = 'SHORT_TEXT') {
    const nextNumber = fields.length + 1;
    const label = `Custom Field ${nextNumber}`;
    let candidateKey = toFieldKey(label);
    const usedKeys = new Set(fields.map((f) => f.key));
    while (usedKeys.has(candidateKey)) {
      candidateKey = `${candidateKey}_${nextNumber}`;
    }

    const created: RegistrationFieldConfig = {
      key: candidateKey,
      label,
      type,
      required: false,
      position: fields.length,
      options: CHOICE_FIELD_TYPES.has(type) ? ['Option 1', 'Option 2'] : [],
      isActive: true,
    };

    setFields((prev) => normalizePositions([...prev, created]));
    setSelectedIndex(fields.length);
    setDirty(true);
    setSaveSuccess('');
  }

  function handleLoadStarterFields() {
    const starters: RegistrationFieldConfig[] = [
      {
        key: 'full_name',
        label: 'Full Name',
        type: 'SHORT_TEXT',
        required: true,
        position: 0,
        options: [],
        isActive: true,
      },
      {
        key: 'email',
        label: 'Email Address',
        type: 'EMAIL',
        required: true,
        position: 1,
        options: [],
        isActive: true,
      },
      {
        key: 'phone',
        label: 'Phone Number',
        type: 'PHONE',
        required: false,
        position: 2,
        options: [],
        isActive: true,
      },
    ];
    setFields(starters);
    setSelectedIndex(0);
    setDirty(true);
    setSaveSuccess('');
  }

  function handleMove(index: number, direction: -1 | 1) {
    const target = index + direction;
    if (target < 0 || target >= fields.length) return;
    setFields((prev) => {
      const copy = [...prev];
      const [moved] = copy.splice(index, 1);
      if (!moved) return prev;
      copy.splice(target, 0, moved);
      return normalizePositions(copy);
    });
    setSelectedIndex(target);
    setDirty(true);
    setSaveSuccess('');
  }

  function handleRemove(index: number) {
    setFields((prev) => normalizePositions(prev.filter((_, idx) => idx !== index)));
    setSelectedIndex((prevIdx) => Math.max(0, Math.min(prevIdx, fields.length - 2)));
    setDirty(true);
    setSaveSuccess('');
  }

  async function handleSave() {
    setSaveError('');
    setSaveSuccess('');
    setSaving(true);
    try {
      const res = await saveRegistrationForm(eventId, normalizePositions(fields));
      setFields(normalizePositions(res.fields));
      setDirty(false);
      setSaveSuccess('Registration form schema saved.');
    } catch (err) {
      if (err instanceof ApiClientError) {
        const detailText =
          err.details.length > 0
            ? ` (${err.details.map((d) => `${d.field}: ${d.message}`).join('; ')})`
            : '';
        setSaveError(`${err.message}${detailText}`);
      } else {
        setSaveError('Unable to save registration form.');
      }
    } finally {
      setSaving(false);
    }
  }

  if (loading) {
    return (
      <div role="status" className="h-96 animate-pulse rounded-xl border border-slate-200 bg-white" />
    );
  }

  if (loadError || !event) {
    return (
      <div role="alert" className="rounded-xl border border-red-200 bg-red-50 p-5 text-sm text-red-900">
        {loadError || 'Event not found.'}
      </div>
    );
  }

  const activeField = fields[selectedIndex] ?? null;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <Link
            href={`/events/${event.id}`}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-slate-900"
          >
            <ArrowLeft aria-hidden="true" className="h-3.5 w-3.5" />
            Back to {event.title}
          </Link>
          <h1 className="mt-1.5 text-2xl font-semibold tracking-tight text-slate-900">
            Dynamic Registration Form Builder
          </h1>
          <p className="text-sm text-slate-600">
            Configure participant fields, types, required flags, and custom choices.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            disabled={saving}
            onClick={() => void loadAll()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-800 hover:bg-slate-50"
          >
            <RotateCcw aria-hidden="true" className="h-3.5 w-3.5" />
            Reload saved
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={() => void handleSave()}
            className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-60"
          >
            <Save aria-hidden="true" className="h-3.5 w-3.5" />
            {saving ? 'Saving...' : dirty ? 'Save form changes*' : 'Saved'}
          </button>
        </div>
      </div>

      {saveError && (
        <div role="alert" className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-900">
          {saveError}
        </div>
      )}

      {saveSuccess && (
        <div role="status" className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-900">
          {saveSuccess}
        </div>
      )}

      <div className="grid gap-6 xl:grid-cols-12">
        <div className="space-y-6 xl:col-span-6">
          <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-sm font-semibold text-slate-900">
                Form Fields ({fields.length})
              </h2>
              <div className="flex flex-wrap gap-2">
                {fields.length === 0 && (
                  <button
                    type="button"
                    onClick={handleLoadStarterFields}
                    className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-800 hover:bg-slate-50"
                  >
                    Load starter fields
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => handleAddField('SHORT_TEXT')}
                  className="inline-flex items-center gap-1 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800"
                >
                  <Plus aria-hidden="true" className="h-3.5 w-3.5" />
                  Add field
                </button>
              </div>
            </div>

            {fields.length === 0 ? (
              <p className="mt-4 text-sm text-slate-500">
                No fields yet. Add fields or load the starter Name/Email/Phone preset.
              </p>
            ) : (
              <ul className="mt-4 space-y-2">
                {fields.map((field, idx) => (
                  <li
                    key={`${field.key}-${idx}`}
                    className={cn(
                      'flex items-center justify-between gap-2 rounded-lg border px-3 py-2 text-sm',
                      idx === selectedIndex
                        ? 'border-slate-900 bg-slate-50'
                        : 'border-slate-200 bg-white'
                    )}
                  >
                    <button
                      type="button"
                      onClick={() => setSelectedIndex(idx)}
                      className="flex-1 text-left"
                    >
                      <span className="font-medium text-slate-900">
                        {idx + 1}. {field.label}
                      </span>
                      <span className="ml-2 text-xs text-slate-500">
                        ({FIELD_TYPE_LABELS[field.type]}
                        {field.required ? ', required' : ''})
                      </span>
                    </button>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        aria-label={`Move ${field.label} up`}
                        disabled={idx === 0}
                        onClick={() => handleMove(idx, -1)}
                        className="rounded p-1 text-slate-600 hover:bg-slate-100 disabled:opacity-30"
                      >
                        <ArrowUp aria-hidden="true" className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        aria-label={`Move ${field.label} down`}
                        disabled={idx === fields.length - 1}
                        onClick={() => handleMove(idx, 1)}
                        className="rounded p-1 text-slate-600 hover:bg-slate-100 disabled:opacity-30"
                      >
                        <ArrowDown aria-hidden="true" className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        aria-label={`Remove ${field.label}`}
                        onClick={() => handleRemove(idx)}
                        className="rounded p-1 text-red-600 hover:bg-red-50"
                      >
                        <Trash2 aria-hidden="true" className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>

          {activeField && (
            <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
              <h2 className="text-sm font-semibold text-slate-900">
                Edit Field #{selectedIndex + 1}
              </h2>
              <div className="mt-4 space-y-3">
                <div>
                  <label htmlFor="fb-label" className="mb-1 block text-xs font-medium">
                    Field label
                  </label>
                  <input
                    id="fb-label"
                    type="text"
                    value={activeField.label}
                    onChange={(e) =>
                      updateFieldAt(selectedIndex, (prev) => ({
                        ...prev,
                        label: e.target.value,
                      }))
                    }
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>

                <div>
                  <label htmlFor="fb-key" className="mb-1 block text-xs font-medium">
                    Stable field key (lowercase letters, numbers, underscores)
                  </label>
                  <input
                    id="fb-key"
                    type="text"
                    value={activeField.key}
                    onChange={(e) =>
                      updateFieldAt(selectedIndex, (prev) => ({
                        ...prev,
                        key: e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, ''),
                      }))
                    }
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm"
                  />
                </div>

                <div>
                  <label htmlFor="fb-type" className="mb-1 block text-xs font-medium">
                    Field type
                  </label>
                  <select
                    id="fb-type"
                    value={activeField.type}
                    onChange={(e) => {
                      const nextType = e.target.value as RegistrationFieldType;
                      updateFieldAt(selectedIndex, (prev) => ({
                        ...prev,
                        type: nextType,
                        options: CHOICE_FIELD_TYPES.has(nextType)
                          ? prev.options.length > 0
                            ? prev.options
                            : ['Option 1', 'Option 2']
                          : [],
                      }));
                    }}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                  >
                    {REGISTRATION_FIELD_TYPES.map((type) => (
                      <option key={type} value={type}>
                        {FIELD_TYPE_LABELS[type]}
                      </option>
                    ))}
                  </select>
                </div>

                <label className="inline-flex items-center gap-2 pt-1 text-sm font-medium text-slate-800">
                  <input
                    type="checkbox"
                    checked={activeField.required}
                    onChange={(e) =>
                      updateFieldAt(selectedIndex, (prev) => ({
                        ...prev,
                        required: e.target.checked,
                      }))
                    }
                  />
                  Mandatory field
                </label>

                {CHOICE_FIELD_TYPES.has(activeField.type) && (
                  <div className="space-y-2 border-t border-slate-200 pt-3">
                    <span className="block text-xs font-semibold text-slate-700">
                      Options ({activeField.options.length})
                    </span>
                    {activeField.options.map((opt, optIdx) => (
                      <div key={optIdx} className="flex gap-2">
                        <input
                          type="text"
                          aria-label={`Option ${optIdx + 1}`}
                          value={opt}
                          onChange={(e) => {
                            const nextOpts = [...activeField.options];
                            nextOpts[optIdx] = e.target.value;
                            updateFieldAt(selectedIndex, (prev) => ({
                              ...prev,
                              options: nextOpts,
                            }));
                          }}
                          className="flex-1 rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
                        />
                        <button
                          type="button"
                          onClick={() =>
                            updateFieldAt(selectedIndex, (prev) => ({
                              ...prev,
                              options: prev.options.filter((_, i) => i !== optIdx),
                            }))
                          }
                          className="rounded border border-red-200 px-2.5 py-1 text-xs text-red-700 hover:bg-red-50"
                        >
                          Remove
                        </button>
                      </div>
                    ))}
                    <button
                      type="button"
                      onClick={() =>
                        updateFieldAt(selectedIndex, (prev) => ({
                          ...prev,
                          options: [...prev.options, `Option ${prev.options.length + 1}`],
                        }))
                      }
                      className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium hover:bg-slate-50"
                    >
                      + Add option
                    </button>
                  </div>
                )}
              </div>
            </section>
          )}
        </div>

        {/* Live Reusable Form Preview */}
        <div className="xl:col-span-6">
          <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs">
            <div className="mb-4 flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h2 className="text-base font-semibold text-slate-900">
                  Live Registration Form Preview
                </h2>
                <p className="text-xs text-slate-500">
                  Rendered by the shared DynamicRegistrationForm component.
                </p>
              </div>
              <span className="rounded-full border border-slate-200 bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-700">
                {dirty ? 'Unsaved draft' : 'Synced'}
              </span>
            </div>

            <DynamicRegistrationForm fields={fields} isPreview />
          </section>
        </div>
      </div>
    </div>
  );
}
