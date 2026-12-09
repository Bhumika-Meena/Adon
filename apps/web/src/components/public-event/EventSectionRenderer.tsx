import type { CSSProperties } from 'react';
import { Calendar, Mail, MapPin, Phone } from 'lucide-react';
import type {
  AboutContent,
  AllowedAppearance,
  AllowedFontFamily,
  ContactContent,
  FaqContent,
  HeroContent,
  LandingPageTheme,
  ScheduleContent,
  SpeakersContent,
  SponsorsContent,
  TemplateKey,
  VenueContent,
} from '@/lib/builderContracts';
import { cn } from '@/lib/utils';

const fontClassMap: Record<AllowedFontFamily, string> = {
  sans: 'font-sans',
  serif: 'font-serif',
  mono: 'font-mono',
};

const appearanceClassMap: Record<AllowedAppearance, string> = {
  light: 'bg-white text-slate-900',
  'soft-slate': 'bg-slate-50 text-slate-900',
  'warm-stone': 'bg-stone-50 text-stone-900',
};

export interface RenderableSection {
  id?: string;
  type: string;
  position: number;
  isVisible: boolean;
  content: unknown;
}

interface EventSectionRendererProps {
  templateKey: TemplateKey | string;
  theme: LandingPageTheme;
  sections: RenderableSection[];
  eventMeta?: {
    dateLabel?: string;
    modeLabel?: string;
  };
  isPreview?: boolean;
  hasUnsavedChanges?: boolean;
  onCtaClick?: () => void;
}

function isSafeImageUrl(url?: string | null): url is string {
  return typeof url === 'string' && /^https?:\/\/.+/i.test(url);
}

function renderSingleSection(
  section: RenderableSection,
  templateKey: string,
  eventMeta?: EventSectionRendererProps['eventMeta'],
  onCtaClick?: () => void
) {
  switch (section.type) {
    case 'HERO': {
      const content = (section.content ?? {}) as HeroContent;
      const hasImage = isSafeImageUrl(content.imageUrl);
      const isModern = templateKey === 'modern';

      return (
        <section
          key={section.id ?? `hero-${section.position}`}
          style={{ backgroundColor: 'var(--brand-primary)' }}
          className="rounded-2xl p-6 text-white shadow-sm sm:p-10"
        >
          <div className={cn('grid gap-6', isModern && hasImage ? 'md:grid-cols-2 md:items-center' : '')}>
            <div className="space-y-4">
              {eventMeta?.dateLabel && (
                <p className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-xs font-medium text-white">
                  <Calendar aria-hidden="true" className="h-3.5 w-3.5" />
                  {eventMeta.dateLabel}
                </p>
              )}
              <h2 className="text-2xl font-bold tracking-tight sm:text-4xl">
                {content.heading || 'Event Title'}
              </h2>
              {content.subheading && (
                <p className="max-w-2xl text-sm text-white/90 sm:text-base">{content.subheading}</p>
              )}
              {Array.isArray(content.highlights) && content.highlights.length > 0 && (
                <ul className="flex flex-wrap gap-2 pt-1">
                  {content.highlights.map((item, idx) => (
                    <li
                      key={`${item}-${idx}`}
                      className="rounded-full bg-white/15 px-3 py-1 text-xs font-medium text-white"
                    >
                      {item}
                    </li>
                  ))}
                </ul>
              )}
              {content.ctaLabel && (
                <div className="pt-2">
                  <button
                    type="button"
                    onClick={onCtaClick}
                    className="rounded-lg bg-white px-5 py-2.5 text-sm font-semibold text-slate-900 shadow-xs transition hover:bg-slate-100"
                  >
                    {content.ctaLabel}
                  </button>
                </div>
              )}
            </div>

            {hasImage && (
              <div className="overflow-hidden rounded-xl border border-white/20 bg-black/10">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={content.imageUrl!}
                  alt={content.heading || 'Event banner'}
                  className="h-56 w-full object-cover sm:h-64"
                />
              </div>
            )}
          </div>
        </section>
      );
    }

    case 'ABOUT': {
      const content = (section.content ?? {}) as AboutContent;
      return (
        <section
          key={section.id ?? `about-${section.position}`}
          className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs"
        >
          <h3 className="text-lg font-semibold text-slate-900">
            {content.heading || 'About the Event'}
          </h3>
          <p className="mt-2 whitespace-pre-line text-sm leading-relaxed text-slate-700">
            {content.body}
          </p>
          {Array.isArray(content.highlights) && content.highlights.length > 0 && (
            <ul className="mt-4 grid gap-2 sm:grid-cols-2">
              {content.highlights.map((item, idx) => (
                <li
                  key={`${item}-${idx}`}
                  className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-800"
                >
                  {item}
                </li>
              ))}
            </ul>
          )}
        </section>
      );
    }

    case 'SCHEDULE': {
      const content = (section.content ?? {}) as ScheduleContent;
      const items = Array.isArray(content.items) ? content.items : [];
      return (
        <section
          key={section.id ?? `schedule-${section.position}`}
          className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs"
        >
          <h3 className="text-lg font-semibold text-slate-900">
            {content.heading || 'Event Schedule'}
          </h3>
          <ol className="mt-4 space-y-3">
            {items.map((item, idx) => (
              <li
                key={`${item.title}-${idx}`}
                className="flex flex-col gap-1 rounded-lg border border-slate-200 bg-slate-50 p-3.5 sm:flex-row sm:items-start sm:gap-4"
              >
                <span
                  style={{ color: 'var(--brand-primary)' }}
                  className="shrink-0 text-xs font-bold uppercase tracking-wide sm:w-28"
                >
                  {item.time}
                </span>
                <div>
                  <p className="text-sm font-semibold text-slate-900">{item.title}</p>
                  {item.description && (
                    <p className="mt-0.5 text-xs text-slate-600">{item.description}</p>
                  )}
                </div>
              </li>
            ))}
          </ol>
        </section>
      );
    }

    case 'SPEAKERS': {
      const content = (section.content ?? {}) as SpeakersContent;
      const items = Array.isArray(content.items) ? content.items : [];
      return (
        <section
          key={section.id ?? `speakers-${section.position}`}
          className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs"
        >
          <h3 className="text-lg font-semibold text-slate-900">
            {content.heading || 'Speakers & Guests'}
          </h3>
          <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {items.map((speaker, idx) => (
              <article
                key={`${speaker.name}-${idx}`}
                className="rounded-lg border border-slate-200 bg-slate-50 p-4"
              >
                {isSafeImageUrl(speaker.imageUrl) && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={speaker.imageUrl}
                    alt={speaker.name}
                    className="mb-3 h-28 w-full rounded-md object-cover"
                  />
                )}
                <h4 className="text-sm font-semibold text-slate-900">{speaker.name}</h4>
                <p style={{ color: 'var(--brand-primary)' }} className="text-xs font-medium">
                  {speaker.role}
                </p>
                {speaker.bio && <p className="mt-1.5 text-xs text-slate-600">{speaker.bio}</p>}
              </article>
            ))}
          </div>
        </section>
      );
    }

    case 'SPONSORS': {
      const content = (section.content ?? {}) as SponsorsContent;
      const items = Array.isArray(content.items) ? content.items : [];
      return (
        <section
          key={section.id ?? `sponsors-${section.position}`}
          className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs"
        >
          <h3 className="text-lg font-semibold text-slate-900">
            {content.heading || 'Sponsors'}
          </h3>
          <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {items.map((sponsor, idx) => (
              <div
                key={`${sponsor.name}-${idx}`}
                className="flex items-center gap-3 rounded-lg border border-slate-200 bg-slate-50 p-3.5"
              >
                {isSafeImageUrl(sponsor.logoUrl) && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={sponsor.logoUrl}
                    alt={`${sponsor.name} logo`}
                    className="h-10 w-10 rounded object-contain bg-white p-1"
                  />
                )}
                <div>
                  <p className="text-sm font-semibold text-slate-900">{sponsor.name}</p>
                  {sponsor.tier && <p className="text-xs text-slate-500">{sponsor.tier}</p>}
                </div>
              </div>
            ))}
          </div>
        </section>
      );
    }

    case 'VENUE': {
      const content = (section.content ?? {}) as VenueContent;
      return (
        <section
          key={section.id ?? `venue-${section.position}`}
          className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs"
        >
          <h3 className="flex items-center gap-2 text-lg font-semibold text-slate-900">
            <MapPin aria-hidden="true" className="h-4 w-4 text-slate-600" />
            {content.heading || 'Venue Details'}
          </h3>
          <p className="mt-2 text-sm font-medium text-slate-900">{content.venueName}</p>
          {content.address && <p className="mt-1 text-sm text-slate-600">{content.address}</p>}
          {content.instructions && (
            <p className="mt-2 whitespace-pre-line text-xs text-slate-600">{content.instructions}</p>
          )}
        </section>
      );
    }

    case 'FAQ': {
      const content = (section.content ?? {}) as FaqContent;
      const items = Array.isArray(content.items) ? content.items : [];
      return (
        <section
          key={section.id ?? `faq-${section.position}`}
          aria-label={content.heading || 'Frequently Asked Questions'}
          className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs"
        >
          <h3 className="text-lg font-semibold text-slate-900">{content.heading || 'FAQs'}</h3>
          <div className="mt-4 space-y-2.5">
            {items.map((item, idx) => (
              <details
                key={`${item.question}-${idx}`}
                className="rounded-lg border border-slate-200 bg-slate-50 px-4 py-3"
              >
                <summary className="cursor-pointer text-sm font-medium text-slate-900">
                  {item.question}
                </summary>
                <p className="mt-2 text-xs leading-relaxed text-slate-600">{item.answer}</p>
              </details>
            ))}
          </div>
        </section>
      );
    }

    case 'CONTACT': {
      const content = (section.content ?? {}) as ContactContent;
      return (
        <section
          key={section.id ?? `contact-${section.position}`}
          className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs"
        >
          <h3 className="text-lg font-semibold text-slate-900">
            {content.heading || 'Contact Information'}
          </h3>
          <div className="mt-3 flex flex-wrap gap-4 text-sm text-slate-700">
            <span className="inline-flex items-center gap-1.5">
              <Mail aria-hidden="true" className="h-4 w-4 text-slate-500" />
              {content.email}
            </span>
            {content.phone && (
              <span className="inline-flex items-center gap-1.5">
                <Phone aria-hidden="true" className="h-4 w-4 text-slate-500" />
                {content.phone}
              </span>
            )}
          </div>
          {content.note && <p className="mt-2 text-xs text-slate-600">{content.note}</p>}
        </section>
      );
    }

    default:
      // Unsupported section types are safely ignored rather than crashing the renderer.
      return null;
  }
}

export function EventSectionRenderer({
  templateKey,
  theme,
  sections,
  eventMeta,
  isPreview = false,
  hasUnsavedChanges = false,
  onCtaClick,
}: EventSectionRendererProps) {
  const visibleSections = [...sections]
    .filter((section) => section.isVisible)
    .sort((a, b) => a.position - b.position);

  const fontClass = fontClassMap[theme.fontFamily] ?? 'font-sans';
  const surfaceClass = appearanceClassMap[theme.appearance] ?? 'bg-white text-slate-900';

  return (
    <div
      style={{ '--brand-primary': theme.primaryColor } as CSSProperties}
      className={cn('rounded-2xl border border-slate-200 p-4 sm:p-6', fontClass, surfaceClass)}
    >
      {isPreview && (
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 bg-white/90 px-3.5 py-2 text-xs text-slate-700">
          <span className="font-semibold">
            {hasUnsavedChanges ? 'Live Preview (Unsaved draft changes)' : 'Live Preview (Saved)'}
          </span>
          <span className="text-slate-500">
            Showing {visibleSections.length} visible section(s)
          </span>
        </div>
      )}

      {visibleSections.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-500">
          No visible sections configured yet.
        </div>
      ) : (
        <div className="space-y-5">
          {visibleSections.map((section) =>
            renderSingleSection(section, templateKey, eventMeta, onCtaClick)
          )}
        </div>
      )}
    </div>
  );
}
