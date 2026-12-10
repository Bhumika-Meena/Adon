import { cn } from '@/lib/utils';

const badgeStyles: Record<string, string> = {
  DRAFT: 'border-amber-200 bg-amber-50 text-amber-900',
  PUBLISHED: 'border-emerald-200 bg-emerald-50 text-emerald-800',
  CANCELLED: 'border-red-200 bg-red-50 text-red-800',
  ARCHIVED: 'border-slate-200 bg-slate-100 text-slate-700',
  OPEN: 'border-sky-200 bg-sky-50 text-sky-800',
  CLOSED: 'border-slate-300 bg-slate-100 text-slate-700',
  ACTIVE: 'border-emerald-200 bg-emerald-50 text-emerald-800',
  INACTIVE: 'border-slate-300 bg-slate-100 text-slate-700',
  CONFIRMED: 'border-emerald-200 bg-emerald-50 text-emerald-800',
  SENT: 'border-emerald-200 bg-emerald-50 text-emerald-800',
  PENDING: 'border-amber-200 bg-amber-50 text-amber-900',
  FAILED: 'border-red-200 bg-red-50 text-red-800',
  TAKEN_DOWN: 'border-red-300 bg-red-100 text-red-900',
};

export function StatusBadge({ value }: { value: string }) {
  return (
    <span
      className={cn(
        'inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium',
        badgeStyles[value] ?? 'border-slate-200 bg-slate-100 text-slate-700'
      )}
    >
      {value}
    </span>
  );
}
