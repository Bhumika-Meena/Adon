'use client';

import { useId, useRef, useState, type KeyboardEvent } from 'react';
import { ArrowDown, ArrowUp, CheckCircle2, Eye, EyeOff, FileSpreadsheet, Globe, Layers, Ticket } from 'lucide-react';
import { cn } from '@/lib/utils';

type ShowcaseTab = 'builder' | 'form' | 'tickets';

const tabs: Array<{ id: ShowcaseTab; label: string }> = [
  { id: 'builder', label: 'Page Builder' },
  { id: 'form', label: 'Dynamic Form' },
  { id: 'tickets', label: 'Tickets & Export' },
];

export function ProductPreviewShowcase() {
  const [activeTab, setActiveTab] = useState<ShowcaseTab>('builder');
  const tabBaseId = useId();
  const tabRefs = useRef<Record<ShowcaseTab, HTMLButtonElement | null>>({
    builder: null,
    form: null,
    tickets: null,
  });

  function handleTabKeyDown(event: KeyboardEvent<HTMLButtonElement>, currentIndex: number) {
    let nextIndex: number | null = null;
    if (event.key === 'ArrowRight') {
      nextIndex = (currentIndex + 1) % tabs.length;
    } else if (event.key === 'ArrowLeft') {
      nextIndex = (currentIndex - 1 + tabs.length) % tabs.length;
    } else if (event.key === 'Home') {
      nextIndex = 0;
    } else if (event.key === 'End') {
      nextIndex = tabs.length - 1;
    }

    if (nextIndex !== null) {
      event.preventDefault();
      const targetTab = tabs[nextIndex];
      if (targetTab) {
        setActiveTab(targetTab.id);
        tabRefs.current[targetTab.id]?.focus();
      }
    }
  }

  return (
    <div className="rounded-xl border border-slate-200 bg-white shadow-xs">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-slate-50 px-4 py-3">
        <div className="flex items-center gap-2">
          <span className="h-2.5 w-2.5 rounded-full bg-slate-300" aria-hidden="true" />
          <span className="h-2.5 w-2.5 rounded-full bg-slate-300" aria-hidden="true" />
          <span className="font-mono text-xs text-slate-600">/events/dev-summit/builder</span>
        </div>

        <div role="tablist" aria-label="Workspace previews" className="flex flex-wrap gap-1">
          {tabs.map((tab, idx) => {
            const selected = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                ref={(el) => {
                  tabRefs.current[tab.id] = el;
                }}
                id={`${tabBaseId}-tab-${tab.id}`}
                role="tab"
                type="button"
                tabIndex={selected ? 0 : -1}
                aria-selected={selected}
                aria-controls={`${tabBaseId}-panel-${tab.id}`}
                onClick={() => setActiveTab(tab.id)}
                onKeyDown={(e) => handleTabKeyDown(e, idx)}
                className={cn(
                  'rounded-lg px-2.5 py-1 text-xs font-medium transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-900',
                  selected
                    ? 'bg-slate-900 text-white'
                    : 'text-slate-600 hover:bg-slate-200/70 hover:text-slate-900'
                )}
              >
                {tab.label}
              </button>
            );
          })}
        </div>
      </div>

      <div className="p-4 sm:p-5">
        {activeTab === 'builder' && (
          <div
            id={`${tabBaseId}-panel-builder`}
            role="tabpanel"
            aria-labelledby={`${tabBaseId}-tab-builder`}
            className="grid gap-4 sm:grid-cols-12"
          >
            <div className="space-y-2 sm:col-span-5">
              <div className="flex items-center justify-between text-xs font-medium text-slate-700">
                <span>Configured Sections</span>
                <span className="rounded-full border border-slate-200 bg-slate-100 px-2 py-0.5 text-[11px] text-slate-700">
                  8 types
                </span>
              </div>
              {[
                { type: 'HERO', visible: true },
                { type: 'SCHEDULE', visible: true },
                { type: 'SPEAKERS', visible: true },
                { type: 'FAQ', visible: false },
              ].map((sec) => (
                <div
                  key={sec.type}
                  className="flex items-center justify-between rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs"
                >
                  <span className="font-medium text-slate-800">{sec.type}</span>
                  <div className="flex items-center gap-1.5 text-slate-500" aria-hidden="true">
                    {sec.visible ? (
                      <Eye className="h-3.5 w-3.5 text-emerald-700" />
                    ) : (
                      <EyeOff className="h-3.5 w-3.5 text-slate-400" />
                    )}
                    <ArrowUp className="h-3.5 w-3.5" />
                    <ArrowDown className="h-3.5 w-3.5" />
                  </div>
                </div>
              ))}
            </div>

            <div className="flex flex-col justify-between rounded-xl border border-slate-200 bg-slate-50 p-4 sm:col-span-7">
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-[11px] font-medium text-emerald-800">
                    <Globe aria-hidden="true" className="h-3 w-3" />
                    PUBLISHED
                  </span>
                  <span className="font-mono text-[11px] text-slate-500">
                    /event/engineering-forum
                  </span>
                </div>
                <div className="mt-3 rounded-lg border border-slate-200 bg-white p-4">
                  <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                    Shared Renderer Preview
                  </p>
                  <p className="mt-1 text-base font-semibold text-slate-900">
                    Annual Engineering Forum
                  </p>
                  <p className="mt-1 text-xs text-slate-600">
                    Hero, schedule, speakers, venue, and FAQ sections rendered cleanly without raw
                    HTML risk.
                  </p>
                </div>
              </div>
              <div className="mt-3 flex items-center justify-between border-t border-slate-200 pt-2.5 text-xs text-slate-600">
                <span className="inline-flex items-center gap-1.5">
                  <Layers aria-hidden="true" className="h-3.5 w-3.5" />
                  Theme: Slate Dark · Sans
                </span>
                <span className="font-medium text-slate-900">Hidden FAQ omitted</span>
              </div>
            </div>
          </div>
        )}

        {activeTab === 'form' && (
          <div
            id={`${tabBaseId}-panel-form`}
            role="tabpanel"
            aria-labelledby={`${tabBaseId}-tab-form`}
            className="space-y-3"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-semibold uppercase tracking-wide text-slate-600">
                Dynamic Registration Schema Preview
              </span>
              <span className="rounded-full border border-slate-200 bg-slate-100 px-2.5 py-0.5 text-[11px] font-medium text-slate-700">
                Server-validated fields
              </span>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
                <p className="text-xs font-medium text-slate-800">
                  Full Name <span className="text-red-700">*</span>
                </p>
                <p className="mt-1 rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-500">
                  SHORT_TEXT input
                </p>
              </div>
              <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
                <p className="text-xs font-medium text-slate-800">
                  Participant Email <span className="text-red-700">*</span>
                </p>
                <p className="mt-1 rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-500">
                  EMAIL format check
                </p>
              </div>
              <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
                <p className="text-xs font-medium text-slate-800">Session Track</p>
                <p className="mt-1 rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-500">
                  DROPDOWN · Server options
                </p>
              </div>
              <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
                <p className="text-xs font-medium text-slate-800">Workshop Interests</p>
                <p className="mt-1 rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-500">
                  CHECKBOX multi-select
                </p>
              </div>
            </div>
          </div>
        )}

        {activeTab === 'tickets' && (
          <div
            id={`${tabBaseId}-panel-tickets`}
            role="tabpanel"
            aria-labelledby={`${tabBaseId}-tab-tickets`}
            className="space-y-3"
          >
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="rounded-lg border border-slate-200 bg-slate-50 p-3.5">
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-900">
                    <Ticket aria-hidden="true" className="h-3.5 w-3.5" />
                    General Pass (Free)
                  </span>
                  <span className="rounded-full border border-sky-200 bg-sky-50 px-2 py-0.5 text-[11px] font-medium text-sky-800">
                    OPEN
                  </span>
                </div>
                <p className="mt-2 text-xs text-slate-600">
                  Atomic capacity tracking prevents overselling under simultaneous registrations.
                </p>
              </div>

              <div className="rounded-lg border border-slate-200 bg-slate-50 p-3.5">
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-900">
                    <CheckCircle2 aria-hidden="true" className="h-3.5 w-3.5 text-emerald-700" />
                    Confirmation Code
                  </span>
                  <span className="rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[11px] font-medium text-emerald-800">
                    CONFIRMED
                  </span>
                </div>
                <p className="mt-2 font-mono text-xs font-semibold text-slate-900">EVT-K9P4M2X8</p>
                <p className="mt-0.5 text-xs text-slate-600">
                  Unique booking reference verified server-side.
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 bg-white px-3.5 py-2.5 text-xs">
              <span className="inline-flex items-center gap-1.5 text-slate-700">
                <FileSpreadsheet aria-hidden="true" className="h-3.5 w-3.5 text-slate-600" />
                Tenant-scoped participant directory &amp; formula-safe CSV export
              </span>
              <span className="rounded-md border border-slate-300 bg-slate-50 px-2 py-1 font-medium text-slate-800">
                Export CSV
              </span>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
