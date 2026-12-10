'use client';

import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useCallback, useEffect, useState } from 'react';
import { ArrowLeft, CheckCircle2, ShieldOff } from 'lucide-react';
import { AdminShell } from '@/components/layout/AdminShell';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { StatusBadge } from '@/components/ui/StatusBadge';
import {
  ApiClientError,
  getAdminOrganizationDetail,
  updateAdminOrganizationStatus,
  type AdminOrganizationDetailData,
} from '@/lib/api';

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

function AdminOrganizationDetailContent({ organizationId }: { organizationId: string }) {
  const [data, setData] = useState<AdminOrganizationDetailData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [reasonNote, setReasonNote] = useState('');
  const [pendingTargetStatus, setPendingTargetStatus] = useState<'ACTIVE' | 'INACTIVE' | null>(null);
  const [actionBusy, setActionBusy] = useState(false);
  const [actionError, setActionError] = useState('');
  const [actionSuccess, setActionSuccess] = useState('');

  const loadDetail = useCallback(async () => {
    setError('');
    try {
      const res = await getAdminOrganizationDetail(organizationId);
      setData(res);
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Unable to load organization.');
    } finally {
      setLoading(false);
    }
  }, [organizationId]);

  useEffect(() => {
    void loadDetail();
  }, [loadDetail]);

  async function handleConfirmStatusChange() {
    if (!data || !pendingTargetStatus) return;
    setActionBusy(true);
    setActionError('');
    setActionSuccess('');
    try {
      const result = await updateAdminOrganizationStatus(data.organization.id, {
        status: pendingTargetStatus,
        reason: reasonNote.trim() || undefined,
      });
      setPendingTargetStatus(null);
      setReasonNote('');
      setActionSuccess(
        result.organization.status === 'INACTIVE'
          ? 'Organization deactivated. Protected organizer access and public event visibility are now suspended.'
          : 'Organization reactivated. Independent event draft/takedown states remain unchanged.'
      );
      await loadDetail();
    } catch (err) {
      setPendingTargetStatus(null);
      setActionError(err instanceof ApiClientError ? err.message : 'Status update failed.');
    } finally {
      setActionBusy(false);
    }
  }

  if (loading) {
    return (
      <div role="status" className="space-y-4">
        <div className="h-32 animate-pulse rounded-xl border border-slate-200 bg-white" />
        <div className="h-56 animate-pulse rounded-xl border border-slate-200 bg-white" />
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="space-y-4">
        <Link
          href="/admin/organizations"
          className="inline-flex items-center gap-1.5 text-sm text-slate-700 hover:underline"
        >
          <ArrowLeft aria-hidden="true" className="h-4 w-4" />
          Back to organizations
        </Link>
        <div role="alert" className="rounded-xl border border-red-200 bg-red-50 p-5 text-sm text-red-900">
          {error || 'Organization not found.'}
        </div>
      </div>
    );
  }

  const { organization, aggregates, events, auditLogs } = data;
  const isActive = organization.status === 'ACTIVE';

  return (
    <div className="space-y-6">
      <div>
        <Link
          href="/admin/organizations"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-slate-900"
        >
          <ArrowLeft aria-hidden="true" className="h-3.5 w-3.5" />
          Back to organizations
        </Link>

        <div className="mt-2 flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
                {organization.name}
              </h1>
              <StatusBadge value={organization.status} />
            </div>
            <p className="mt-1 text-sm text-slate-600">
              {organization.email} · {organization.phone}
            </p>
          </div>
        </div>
      </div>

      {actionError && (
        <div role="alert" className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-900">
          {actionError}
        </div>
      )}

      {actionSuccess && (
        <div role="status" className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-900">
          {actionSuccess}
        </div>
      )}

      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
          <p className="text-xs font-medium uppercase text-slate-500">Total Events</p>
          <p className="mt-1 text-2xl font-semibold text-slate-900">{aggregates.totalEvents}</p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
          <p className="text-xs font-medium uppercase text-slate-500">Published Events</p>
          <p className="mt-1 text-2xl font-semibold text-slate-900">
            {aggregates.publishedEvents}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
          <p className="text-xs font-medium uppercase text-slate-500">Taken-Down Events</p>
          <p className="mt-1 text-2xl font-semibold text-slate-900">
            {aggregates.takenDownEvents}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
          <p className="text-xs font-medium uppercase text-slate-500">Total Registrations</p>
          <p className="mt-1 text-2xl font-semibold text-slate-900">
            {aggregates.totalRegistrations}
          </p>
        </div>
      </section>

      <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs">
        <h2 className="text-base font-semibold text-slate-900">Account Access Control</h2>
        <p className="mt-1 text-sm text-slate-600">
          {isActive
            ? 'Deactivating an organization immediately blocks organizer login/API actions and hides all of its published events from the public without deleting registrations.'
            : 'Reactivating restores organizer dashboard access. Events that were unpublished or taken down remain in their independent moderation state.'}
        </p>

        <div className="mt-4 max-w-xl space-y-3">
          <div>
            <label htmlFor="status-reason" className="mb-1 block text-xs font-medium text-slate-700">
              Administrative note (optional, recorded in audit log)
            </label>
            <input
              id="status-reason"
              type="text"
              maxLength={500}
              value={reasonNote}
              onChange={(e) => setReasonNote(e.target.value)}
              placeholder={
                isActive ? 'e.g. Policy review hold' : 'e.g. Verification completed'
              }
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-slate-900 focus:outline-none"
            />
          </div>

          {isActive ? (
            <button
              type="button"
              disabled={actionBusy}
              onClick={() => setPendingTargetStatus('INACTIVE')}
              className="inline-flex items-center gap-1.5 rounded-lg bg-red-600 px-4 py-2 text-sm font-semibold text-white hover:bg-red-700 disabled:opacity-60"
            >
              <ShieldOff aria-hidden="true" className="h-4 w-4" />
              Deactivate Organization
            </button>
          ) : (
            <button
              type="button"
              disabled={actionBusy}
              onClick={() => setPendingTargetStatus('ACTIVE')}
              className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-700 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-800 disabled:opacity-60"
            >
              <CheckCircle2 aria-hidden="true" className="h-4 w-4" />
              Reactivate Organization
            </button>
          )}
        </div>
      </section>

      <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs">
        <h2 className="text-base font-semibold text-slate-900">Organization Events</h2>
        {events.length === 0 ? (
          <p className="mt-2 text-sm text-slate-600">This organization has not created any events.</p>
        ) : (
          <div className="mt-4 overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
              <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-600">
                <tr>
                  <th scope="col" className="px-3 py-2.5">
                    Title
                  </th>
                  <th scope="col" className="px-3 py-2.5">
                    Status
                  </th>
                  <th scope="col" className="px-3 py-2.5">
                    Registrations
                  </th>
                  <th scope="col" className="px-3 py-2.5 text-right">
                    Review
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {events.map((ev) => (
                  <tr key={ev.id}>
                    <td className="px-3 py-2.5">
                      <p className="font-medium text-slate-900">{ev.title}</p>
                      <p className="font-mono text-xs text-slate-500">/{ev.slug}</p>
                    </td>
                    <td className="px-3 py-2.5">
                      <div className="flex flex-wrap gap-1.5">
                        <StatusBadge value={ev.status} />
                        {ev.takenDownAt && <StatusBadge value="TAKEN_DOWN" />}
                      </div>
                    </td>
                    <td className="px-3 py-2.5 text-slate-700">{ev.registrationsCount}</td>
                    <td className="px-3 py-2.5 text-right">
                      <Link
                        href={`/admin/events/${ev.id}`}
                        className="rounded-lg border border-slate-300 bg-white px-3 py-1 text-xs font-medium text-slate-800 hover:bg-slate-50"
                      >
                        Inspect event
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs">
        <h2 className="text-base font-semibold text-slate-900">Organization Audit History</h2>
        {auditLogs.length === 0 ? (
          <p className="mt-2 text-sm text-slate-600">No status audit entries yet.</p>
        ) : (
          <ul className="mt-3 divide-y divide-slate-100 text-sm">
            {auditLogs.map((log) => (
              <li key={log.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
                <div className="flex flex-wrap items-center gap-2">
                  <StatusBadge value={log.action} />
                  <span className="text-slate-800">{log.reason || '—'}</span>
                </div>
                <span className="text-xs text-slate-500">
                  {log.admin.email} · {formatDateTime(log.createdAt)}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <ConfirmDialog
        open={pendingTargetStatus !== null}
        title={
          pendingTargetStatus === 'INACTIVE'
            ? 'Deactivate this organization?'
            : 'Reactivate this organization?'
        }
        description={
          pendingTargetStatus === 'INACTIVE'
            ? `Deactivating "${organization.name}" will immediately block its dashboard/API access and hide its published events from public discovery and registration. Existing events and participant records are preserved.`
            : `Reactivating "${organization.name}" restores organizer login and dashboard access. Events that were separately unpublished or taken down remain unchanged.`
        }
        confirmLabel={
          pendingTargetStatus === 'INACTIVE' ? 'Deactivate Organization' : 'Reactivate Organization'
        }
        destructive={pendingTargetStatus === 'INACTIVE'}
        busy={actionBusy}
        onConfirm={() => void handleConfirmStatusChange()}
        onCancel={() => setPendingTargetStatus(null)}
      />
    </div>
  );
}

export default function AdminOrganizationDetailPage() {
  const params = useParams<{ organizationId: string }>();

  return (
    <AdminShell>
      {() => <AdminOrganizationDetailContent organizationId={params.organizationId} />}
    </AdminShell>
  );
}
