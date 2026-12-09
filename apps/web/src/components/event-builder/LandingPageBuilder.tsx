'use client';

import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  Eye,
  EyeOff,
  Monitor,
  Plus,
  RotateCcw,
  Save,
  Smartphone,
  Trash2,
} from 'lucide-react';
import { EventSectionRenderer } from '@/components/public-event/EventSectionRenderer';
import {
  ApiClientError,
  getEvent,
  getLandingPage,
  saveLandingPage,
  type EventDetail,
} from '@/lib/api';
import {
  ALLOWED_APPEARANCES,
  ALLOWED_FONT_FAMILIES,
  ALLOWED_PRIMARY_COLORS,
  ALLOWED_TEMPLATE_KEYS,
  createDefaultSection,
  PAGE_SECTION_TYPES,
  SECTION_TYPE_LABELS,
  type AllowedAppearance,
  type AllowedFontFamily,
  type AllowedPrimaryColor,
  type LandingPageTheme,
  type PageSectionRecord,
  type PageSectionType,
  type TemplateKey,
} from '@/lib/builderContracts';
import { cn } from '@/lib/utils';

function normalizePositions(sections: PageSectionRecord[]): PageSectionRecord[] {
  return sections.map((sec, index) => ({ ...sec, position: index }));
}

export function LandingPageBuilder({ eventId }: { eventId: string }) {
  const [event, setEvent] = useState<EventDetail | null>(null);
  const [templateKey, setTemplateKey] = useState<TemplateKey>('classic');
  const [theme, setTheme] = useState<LandingPageTheme>({
    primaryColor: '#0f172a',
    fontFamily: 'sans',
    appearance: 'light',
  });
  const [sections, setSections] = useState<PageSectionRecord[]>([]);
  const [selectedIndex, setSelectedIndex] = useState<number>(0);
  const [newSectionType, setNewSectionType] = useState<PageSectionType>('ABOUT');
  const [previewMode, setPreviewMode] = useState<'desktop' | 'mobile'>('desktop');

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
      const [evRes, lpRes] = await Promise.all([getEvent(eventId), getLandingPage(eventId)]);
      setEvent(evRes.event);
      setTemplateKey(lpRes.landingPage.templateKey);
      setTheme(lpRes.landingPage.theme);
      setSections(normalizePositions(lpRes.landingPage.sections));
      setSelectedIndex(0);
      setDirty(!lpRes.landingPage.isPersisted);
    } catch (err) {
      setLoadError(err instanceof ApiClientError ? err.message : 'Unable to load landing page.');
    } finally {
      setLoading(false);
    }
  }, [eventId]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  function updateSectionAt(index: number, updater: (prev: PageSectionRecord) => PageSectionRecord) {
    setSections((prev) =>
      normalizePositions(prev.map((item, idx) => (idx === index ? updater(item) : item)))
    );
    setDirty(true);
    setSaveSuccess('');
  }

  function handleMove(index: number, direction: -1 | 1) {
    const target = index + direction;
    if (target < 0 || target >= sections.length) return;
    setSections((prev) => {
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
    setSections((prev) => normalizePositions(prev.filter((_, idx) => idx !== index)));
    setSelectedIndex((prevIdx) => Math.max(0, Math.min(prevIdx, sections.length - 2)));
    setDirty(true);
    setSaveSuccess('');
  }

  function handleAddSection() {
    const created = createDefaultSection(newSectionType, sections.length, event ?? undefined);
    setSections((prev) => normalizePositions([...prev, created]));
    setSelectedIndex(sections.length);
    setDirty(true);
    setSaveSuccess('');
  }

  async function handleSave() {
    setSaveError('');
    setSaveSuccess('');
    setSaving(true);
    try {
      const res = await saveLandingPage(eventId, {
        templateKey,
        theme,
        sections: normalizePositions(sections),
      });
      setTemplateKey(res.landingPage.templateKey);
      setTheme(res.landingPage.theme);
      setSections(normalizePositions(res.landingPage.sections));
      setDirty(false);
      setSaveSuccess('Landing page configuration saved.');
    } catch (err) {
      if (err instanceof ApiClientError) {
        const detailText =
          err.details.length > 0
            ? ` (${err.details.map((d) => `${d.field}: ${d.message}`).join('; ')})`
            : '';
        setSaveError(`${err.message}${detailText}`);
      } else {
        setSaveError('Unable to save landing page.');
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

  const activeSection = sections[selectedIndex] ?? null;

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
            Landing Page Builder
          </h1>
          <p className="text-sm text-slate-600">
            Build, reorder, style, and preview your public event page without writing code.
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
            {saving ? 'Saving...' : dirty ? 'Save page changes*' : 'Saved'}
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
        {/* Left column: Theme, Section list, Active Section Editor */}
        <div className="space-y-6 xl:col-span-5">
          {/* Theme & Template */}
          <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
            <h2 className="text-sm font-semibold text-slate-900">Template &amp; Appearance</h2>
            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="lp-template" className="mb-1 block text-xs font-medium text-slate-700">
                  Layout template
                </label>
                <select
                  id="lp-template"
                  value={templateKey}
                  onChange={(e) => {
                    setTemplateKey(e.target.value as TemplateKey);
                    setDirty(true);
                  }}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                >
                  {ALLOWED_TEMPLATE_KEYS.map((tpl) => (
                    <option key={tpl} value={tpl}>
                      {tpl === 'classic' ? 'Classic Centered' : 'Modern Split Hero'}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="lp-font" className="mb-1 block text-xs font-medium text-slate-700">
                  Font family
                </label>
                <select
                  id="lp-font"
                  value={theme.fontFamily}
                  onChange={(e) => {
                    setTheme((prev) => ({
                      ...prev,
                      fontFamily: e.target.value as AllowedFontFamily,
                    }));
                    setDirty(true);
                  }}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                >
                  {ALLOWED_FONT_FAMILIES.map((font) => (
                    <option key={font} value={font}>
                      {font === 'sans' ? 'Clean Sans' : font === 'serif' ? 'Editorial Serif' : 'Tech Mono'}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="lp-appearance" className="mb-1 block text-xs font-medium text-slate-700">
                  Page surface
                </label>
                <select
                  id="lp-appearance"
                  value={theme.appearance}
                  onChange={(e) => {
                    setTheme((prev) => ({
                      ...prev,
                      appearance: e.target.value as AllowedAppearance,
                    }));
                    setDirty(true);
                  }}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                >
                  {ALLOWED_APPEARANCES.map((app) => (
                    <option key={app} value={app}>
                      {app}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <span className="mb-1.5 block text-xs font-medium text-slate-700">
                  Primary brand color
                </span>
                <div className="flex flex-wrap gap-2">
                  {ALLOWED_PRIMARY_COLORS.map((color) => (
                    <button
                      key={color.hex}
                      type="button"
                      aria-label={`Select primary color ${color.label}`}
                      aria-pressed={theme.primaryColor === color.hex}
                      onClick={() => {
                        setTheme((prev) => ({
                          ...prev,
                          primaryColor: color.hex as AllowedPrimaryColor,
                        }));
                        setDirty(true);
                      }}
                      style={{ backgroundColor: color.hex }}
                      className={cn(
                        'h-7 w-7 rounded-full border-2 transition',
                        theme.primaryColor === color.hex
                          ? 'scale-110 border-slate-900 ring-2 ring-slate-400'
                          : 'border-white shadow-xs'
                      )}
                    />
                  ))}
                </div>
              </div>
            </div>
          </section>

          {/* Section List */}
          <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
            <h2 className="text-sm font-semibold text-slate-900">Sections ({sections.length})</h2>

            <div className="mt-3 flex gap-2">
              <select
                aria-label="Section type to add"
                value={newSectionType}
                onChange={(e) => setNewSectionType(e.target.value as PageSectionType)}
                className="flex-1 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
              >
                {PAGE_SECTION_TYPES.map((type) => (
                  <option key={type} value={type}>
                    {SECTION_TYPE_LABELS[type]}
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={handleAddSection}
                className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3 py-2 text-xs font-semibold text-white hover:bg-slate-800"
              >
                <Plus aria-hidden="true" className="h-3.5 w-3.5" />
                Add
              </button>
            </div>

            <ul className="mt-4 space-y-2">
              {sections.map((sec, idx) => (
                <li
                  key={`${sec.type}-${idx}`}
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
                    className="flex-1 text-left font-medium text-slate-900"
                  >
                    {idx + 1}. {SECTION_TYPE_LABELS[sec.type]}
                    {!sec.isVisible && (
                      <span className="ml-2 text-xs text-slate-500">(Hidden)</span>
                    )}
                  </button>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      aria-label={`Move ${SECTION_TYPE_LABELS[sec.type]} up`}
                      disabled={idx === 0}
                      onClick={() => handleMove(idx, -1)}
                      className="rounded p-1 text-slate-600 hover:bg-slate-100 disabled:opacity-30"
                    >
                      <ArrowUp aria-hidden="true" className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      aria-label={`Move ${SECTION_TYPE_LABELS[sec.type]} down`}
                      disabled={idx === sections.length - 1}
                      onClick={() => handleMove(idx, 1)}
                      className="rounded p-1 text-slate-600 hover:bg-slate-100 disabled:opacity-30"
                    >
                      <ArrowDown aria-hidden="true" className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      aria-label={sec.isVisible ? 'Hide section' : 'Show section'}
                      onClick={() =>
                        updateSectionAt(idx, (prev) => ({ ...prev, isVisible: !prev.isVisible }))
                      }
                      className="rounded p-1 text-slate-600 hover:bg-slate-100"
                    >
                      {sec.isVisible ? (
                        <Eye aria-hidden="true" className="h-3.5 w-3.5" />
                      ) : (
                        <EyeOff aria-hidden="true" className="h-3.5 w-3.5" />
                      )}
                    </button>
                    <button
                      type="button"
                      aria-label={`Remove ${SECTION_TYPE_LABELS[sec.type]}`}
                      onClick={() => handleRemove(idx)}
                      className="rounded p-1 text-red-600 hover:bg-red-50"
                    >
                      <Trash2 aria-hidden="true" className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          </section>

          {/* Active Section Content Editor */}
          {activeSection && (
            <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
              <h2 className="text-sm font-semibold text-slate-900">
                Edit Section: {SECTION_TYPE_LABELS[activeSection.type]}
              </h2>
              <div className="mt-4 space-y-3">
                <SectionContentEditor
                  section={activeSection}
                  event={event}
                  onChange={(updatedContent) =>
                    updateSectionAt(
                      selectedIndex,
                      (prev) => ({ ...prev, content: updatedContent }) as PageSectionRecord
                    )
                  }
                />
              </div>
            </section>
          )}
        </div>

        {/* Right column: Live Reusable Preview */}
        <div className="space-y-3 xl:col-span-7">
          <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-white px-4 py-2.5">
            <span className="text-xs font-semibold uppercase tracking-wide text-slate-600">
              Page Preview
            </span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                aria-pressed={previewMode === 'desktop'}
                onClick={() => setPreviewMode('desktop')}
                className={cn(
                  'inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-medium',
                  previewMode === 'desktop'
                    ? 'bg-slate-900 text-white'
                    : 'text-slate-600 hover:bg-slate-100'
                )}
              >
                <Monitor aria-hidden="true" className="h-3.5 w-3.5" />
                Desktop
              </button>
              <button
                type="button"
                aria-pressed={previewMode === 'mobile'}
                onClick={() => setPreviewMode('mobile')}
                className={cn(
                  'inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-medium',
                  previewMode === 'mobile'
                    ? 'bg-slate-900 text-white'
                    : 'text-slate-600 hover:bg-slate-100'
                )}
              >
                <Smartphone aria-hidden="true" className="h-3.5 w-3.5" />
                Mobile
              </button>
            </div>
          </div>

          <div className={cn('mx-auto transition-all', previewMode === 'mobile' ? 'max-w-sm' : 'w-full')}>
            <EventSectionRenderer
              templateKey={templateKey}
              theme={theme}
              sections={sections}
              isPreview
              hasUnsavedChanges={dirty}
              eventMeta={{
                dateLabel: `${new Date(event.startAt).toLocaleDateString()} (${event.timezone})`,
                modeLabel: event.mode,
              }}
            />
          </div>
        </div>
      </div>
    </div>
  );
}

function SectionContentEditor({
  section,
  event,
  onChange,
}: {
  section: PageSectionRecord;
  event: EventDetail;
  onChange: (content: PageSectionRecord['content']) => void;
}) {
  switch (section.type) {
    case 'HERO': {
      const c = section.content;
      return (
        <>
          <div>
            <label htmlFor="sec-hero-heading" className="mb-1 block text-xs font-medium">Heading</label>
            <input
              id="sec-hero-heading"
              type="text"
              value={c.heading}
              onChange={(e) => onChange({ ...c, heading: e.target.value })}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label htmlFor="sec-hero-sub" className="mb-1 block text-xs font-medium">Subheading</label>
            <textarea
              id="sec-hero-sub"
              rows={2}
              value={c.subheading ?? ''}
              onChange={(e) => onChange({ ...c, subheading: e.target.value })}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label htmlFor="sec-hero-cta" className="mb-1 block text-xs font-medium">CTA Button Label</label>
            <input
              id="sec-hero-cta"
              type="text"
              value={c.ctaLabel ?? ''}
              onChange={(e) => onChange({ ...c, ctaLabel: e.target.value })}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label htmlFor="sec-hero-highlights" className="mb-1 block text-xs font-medium">
              Highlights (comma-separated)
            </label>
            <input
              id="sec-hero-highlights"
              type="text"
              value={(c.highlights ?? []).join(', ')}
              onChange={(e) =>
                onChange({
                  ...c,
                  highlights: e.target.value
                    .split(',')
                    .map((s) => s.trim())
                    .filter(Boolean)
                    .slice(0, 6),
                })
              }
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label htmlFor="sec-hero-img" className="mb-1 block text-xs font-medium">
              Hero Image URL
            </label>
            <input
              id="sec-hero-img"
              type="url"
              value={c.imageUrl ?? ''}
              onChange={(e) => onChange({ ...c, imageUrl: e.target.value || null })}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
            <div className="mt-2 flex flex-wrap gap-2">
              {event.bannerUrl && (
                <button
                  type="button"
                  onClick={() => onChange({ ...c, imageUrl: event.bannerUrl })}
                  className="rounded border border-slate-300 px-2 py-1 text-xs hover:bg-slate-50"
                >
                  Use event banner
                </button>
              )}
              {event.logoUrl && (
                <button
                  type="button"
                  onClick={() => onChange({ ...c, imageUrl: event.logoUrl })}
                  className="rounded border border-slate-300 px-2 py-1 text-xs hover:bg-slate-50"
                >
                  Use event logo
                </button>
              )}
              {c.imageUrl && (
                <button
                  type="button"
                  onClick={() => onChange({ ...c, imageUrl: null })}
                  className="rounded border border-slate-300 px-2 py-1 text-xs text-red-700 hover:bg-red-50"
                >
                  Clear image
                </button>
              )}
            </div>
          </div>
        </>
      );
    }

    case 'ABOUT': {
      const c = section.content;
      return (
        <>
          <div>
            <label htmlFor="sec-about-heading" className="mb-1 block text-xs font-medium">Heading</label>
            <input
              id="sec-about-heading"
              type="text"
              value={c.heading}
              onChange={(e) => onChange({ ...c, heading: e.target.value })}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label htmlFor="sec-about-body" className="mb-1 block text-xs font-medium">Body</label>
            <textarea
              id="sec-about-body"
              rows={4}
              value={c.body}
              onChange={(e) => onChange({ ...c, body: e.target.value })}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label htmlFor="sec-about-hl" className="mb-1 block text-xs font-medium">
              Highlights (comma-separated)
            </label>
            <input
              id="sec-about-hl"
              type="text"
              value={(c.highlights ?? []).join(', ')}
              onChange={(e) =>
                onChange({
                  ...c,
                  highlights: e.target.value
                    .split(',')
                    .map((s) => s.trim())
                    .filter(Boolean)
                    .slice(0, 8),
                })
              }
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
        </>
      );
    }

    case 'SCHEDULE': {
      const c = section.content;
      return (
        <>
          <div>
            <label htmlFor="sec-sched-heading" className="mb-1 block text-xs font-medium">Heading</label>
            <input
              id="sec-sched-heading"
              type="text"
              value={c.heading}
              onChange={(e) => onChange({ ...c, heading: e.target.value })}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          {c.items.map((item, idx) => (
            <div key={idx} className="space-y-2 rounded-lg border border-slate-200 bg-slate-50 p-3">
              <div className="flex gap-2">
                <input
                  type="text"
                  placeholder="Time"
                  value={item.time}
                  onChange={(e) => {
                    const next = [...c.items];
                    next[idx] = { ...item, time: e.target.value };
                    onChange({ ...c, items: next });
                  }}
                  className="w-28 rounded border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                />
                <input
                  type="text"
                  placeholder="Session title"
                  value={item.title}
                  onChange={(e) => {
                    const next = [...c.items];
                    next[idx] = { ...item, title: e.target.value };
                    onChange({ ...c, items: next });
                  }}
                  className="flex-1 rounded border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                />
                <button
                  type="button"
                  onClick={() => onChange({ ...c, items: c.items.filter((_, i) => i !== idx) })}
                  className="text-xs text-red-600"
                >
                  Remove
                </button>
              </div>
              <input
                type="text"
                placeholder="Description (optional)"
                value={item.description ?? ''}
                onChange={(e) => {
                  const next = [...c.items];
                  next[idx] = { ...item, description: e.target.value };
                  onChange({ ...c, items: next });
                }}
                className="w-full rounded border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
              />
            </div>
          ))}
          <button
            type="button"
            onClick={() =>
              onChange({
                ...c,
                items: [...c.items, { time: '11:00 AM', title: 'New Session', description: '' }],
              })
            }
            className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium hover:bg-slate-50"
          >
            + Add schedule item
          </button>
        </>
      );
    }

    case 'SPEAKERS': {
      const c = section.content;
      return (
        <>
          <div>
            <label htmlFor="sec-spk-heading" className="mb-1 block text-xs font-medium">Heading</label>
            <input
              id="sec-spk-heading"
              type="text"
              value={c.heading}
              onChange={(e) => onChange({ ...c, heading: e.target.value })}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          {c.items.map((item, idx) => (
            <div key={idx} className="space-y-2 rounded-lg border border-slate-200 bg-slate-50 p-3">
              <div className="flex gap-2">
                <input
                  type="text"
                  placeholder="Name"
                  value={item.name}
                  onChange={(e) => {
                    const next = [...c.items];
                    next[idx] = { ...item, name: e.target.value };
                    onChange({ ...c, items: next });
                  }}
                  className="flex-1 rounded border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                />
                <input
                  type="text"
                  placeholder="Role"
                  value={item.role}
                  onChange={(e) => {
                    const next = [...c.items];
                    next[idx] = { ...item, role: e.target.value };
                    onChange({ ...c, items: next });
                  }}
                  className="flex-1 rounded border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                />
                <button
                  type="button"
                  onClick={() => onChange({ ...c, items: c.items.filter((_, i) => i !== idx) })}
                  className="text-xs text-red-600"
                >
                  Remove
                </button>
              </div>
              <input
                type="text"
                placeholder="Short bio (optional)"
                value={item.bio ?? ''}
                onChange={(e) => {
                  const next = [...c.items];
                  next[idx] = { ...item, bio: e.target.value };
                  onChange({ ...c, items: next });
                }}
                className="w-full rounded border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
              />
            </div>
          ))}
          <button
            type="button"
            onClick={() =>
              onChange({
                ...c,
                items: [...c.items, { name: 'Speaker Name', role: 'Speaker Role', bio: '' }],
              })
            }
            className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium hover:bg-slate-50"
          >
            + Add speaker
          </button>
        </>
      );
    }

    case 'SPONSORS': {
      const c = section.content;
      return (
        <>
          <div>
            <label htmlFor="sec-spon-heading" className="mb-1 block text-xs font-medium">Heading</label>
            <input
              id="sec-spon-heading"
              type="text"
              value={c.heading}
              onChange={(e) => onChange({ ...c, heading: e.target.value })}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          {c.items.map((item, idx) => (
            <div key={idx} className="flex gap-2 rounded-lg border border-slate-200 bg-slate-50 p-3">
              <input
                type="text"
                placeholder="Sponsor name"
                value={item.name}
                onChange={(e) => {
                  const next = [...c.items];
                  next[idx] = { ...item, name: e.target.value };
                  onChange({ ...c, items: next });
                }}
                className="flex-1 rounded border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
              />
              <input
                type="text"
                placeholder="Tier"
                value={item.tier ?? ''}
                onChange={(e) => {
                  const next = [...c.items];
                  next[idx] = { ...item, tier: e.target.value };
                  onChange({ ...c, items: next });
                }}
                className="w-32 rounded border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
              />
              <button
                type="button"
                onClick={() => onChange({ ...c, items: c.items.filter((_, i) => i !== idx) })}
                className="text-xs text-red-600"
              >
                Remove
              </button>
            </div>
          ))}
          <button
            type="button"
            onClick={() =>
              onChange({ ...c, items: [...c.items, { name: 'Sponsor', tier: 'Partner' }] })
            }
            className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium hover:bg-slate-50"
          >
            + Add sponsor
          </button>
        </>
      );
    }

    case 'VENUE': {
      const c = section.content;
      return (
        <>
          <div>
            <label htmlFor="sec-venue-heading" className="mb-1 block text-xs font-medium">Heading</label>
            <input
              id="sec-venue-heading"
              type="text"
              value={c.heading}
              onChange={(e) => onChange({ ...c, heading: e.target.value })}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label htmlFor="sec-venue-name" className="mb-1 block text-xs font-medium">Venue name</label>
            <input
              id="sec-venue-name"
              type="text"
              value={c.venueName}
              onChange={(e) => onChange({ ...c, venueName: e.target.value })}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label htmlFor="sec-venue-addr" className="mb-1 block text-xs font-medium">Address</label>
            <input
              id="sec-venue-addr"
              type="text"
              value={c.address ?? ''}
              onChange={(e) => onChange({ ...c, address: e.target.value })}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label htmlFor="sec-venue-inst" className="mb-1 block text-xs font-medium">Instructions</label>
            <textarea
              id="sec-venue-inst"
              rows={2}
              value={c.instructions ?? ''}
              onChange={(e) => onChange({ ...c, instructions: e.target.value })}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
        </>
      );
    }

    case 'FAQ': {
      const c = section.content;
      return (
        <>
          <div>
            <label htmlFor="sec-faq-heading" className="mb-1 block text-xs font-medium">Heading</label>
            <input
              id="sec-faq-heading"
              type="text"
              value={c.heading}
              onChange={(e) => onChange({ ...c, heading: e.target.value })}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          {c.items.map((item, idx) => (
            <div key={idx} className="space-y-2 rounded-lg border border-slate-200 bg-slate-50 p-3">
              <div className="flex gap-2">
                <input
                  type="text"
                  placeholder="Question"
                  value={item.question}
                  onChange={(e) => {
                    const next = [...c.items];
                    next[idx] = { ...item, question: e.target.value };
                    onChange({ ...c, items: next });
                  }}
                  className="flex-1 rounded border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                />
                <button
                  type="button"
                  onClick={() => onChange({ ...c, items: c.items.filter((_, i) => i !== idx) })}
                  className="text-xs text-red-600"
                >
                  Remove
                </button>
              </div>
              <textarea
                rows={2}
                placeholder="Answer"
                value={item.answer}
                onChange={(e) => {
                  const next = [...c.items];
                  next[idx] = { ...item, answer: e.target.value };
                  onChange({ ...c, items: next });
                }}
                className="w-full rounded border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
              />
            </div>
          ))}
          <button
            type="button"
            onClick={() =>
              onChange({ ...c, items: [...c.items, { question: 'New Question?', answer: 'Answer' }] })
            }
            className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium hover:bg-slate-50"
          >
            + Add FAQ
          </button>
        </>
      );
    }

    case 'CONTACT': {
      const c = section.content;
      return (
        <>
          <div>
            <label htmlFor="sec-contact-heading" className="mb-1 block text-xs font-medium">Heading</label>
            <input
              id="sec-contact-heading"
              type="text"
              value={c.heading}
              onChange={(e) => onChange({ ...c, heading: e.target.value })}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label htmlFor="sec-contact-email" className="mb-1 block text-xs font-medium">Email</label>
            <input
              id="sec-contact-email"
              type="email"
              value={c.email}
              onChange={(e) => onChange({ ...c, email: e.target.value })}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label htmlFor="sec-contact-phone" className="mb-1 block text-xs font-medium">Phone</label>
            <input
              id="sec-contact-phone"
              type="text"
              value={c.phone ?? ''}
              onChange={(e) => onChange({ ...c, phone: e.target.value })}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label htmlFor="sec-contact-note" className="mb-1 block text-xs font-medium">Note</label>
            <input
              id="sec-contact-note"
              type="text"
              value={c.note ?? ''}
              onChange={(e) => onChange({ ...c, note: e.target.value })}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
        </>
      );
    }
  }
}
