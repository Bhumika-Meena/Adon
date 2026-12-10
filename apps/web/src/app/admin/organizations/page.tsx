'use client';

import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { Building2, Search } from 'lucide-react';
import { AdminShell } from '@/components/layout/AdminShell';
import { StatusBadge } from '@/components/ui/StatusBadge';
import {
  ApiClientError,
  listAdminOrganizations,
  type AdminOrganizationSummary,
} from '@/lib/api';

function formatDate(iso: string) {
  try {
    return new Intl.DateTimeFormat('en-US', { dateStyle: 'medium' }).format(new Date(iso));
  } catch {
    return iso;
  }
}

function AdminOrganizationsContent() {
  const [organizations, setOrganizations] = useState<AdminOrganizationSummary[]>([]);
  const [pagination, setPagination] = useState({ page: 1, limit: 20, total: 0, totalPages: 1 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [searchInput, setSearchInput] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'' | 'ACTIVE' | 'INACTIVE'>('');
  const [page, setPage] = useState(1);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchInput.trim());
      setPage(1);
    }, 350);
    return () => clearTimeout(timer);
  }, [searchInput]);

  const loadOrganizations = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await listAdminOrganizations({
        search: debouncedSearch || undefined,
        status: statusFilter || undefined,
        page,
        limit: 20,
      });
      setOrganizations(res.organizations);
      setPagination(res.pagination);
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Unable to load organizations.');
    } finally {
      setLoading(false);
    }
  }, [debouncedSearch, statusFilter, page]);

  useEffect(() => {
    void loadOrganizations();
  }, [loadOrganizations]);

  const hasFilters = Boolean(debouncedSearch || statusFilter);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-slate-900">Organizations</h1>
        <p className="mt-1 text-sm text-slate-600">
          Review registered organizer accounts and manage active/inactive platform access.
        </p>
      </div>

      <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs sm:p-5">
        <div className="grid gap-3 sm:grid-cols-12">
          <div className="sm:col-span-7">
            <label htmlFor="admin-org-search" className="mb-1 block text-xs font-medium text-slate-700">
              Search organizations
            </label>
            <div className="relative">
              <Search
                aria-hidden="true"
                className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400"
              />
              <input
                id="admin-org-search"
                type="search"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="Search by organization name or email..."
                className="w-full rounded-lg border border-slate-300 bg-white py-2 pl-9 pr-3 text-sm text-slate-900 focus:border-slate-900 focus:outline-none"
              />
            </div>
          </div>

          <div className="sm:col-span-3">
            <label htmlFor="admin-org-status" className="mb-1 block text-xs font-medium text-slate-700">
              Account status
            </label>
            <select
              id="admin-org-status"
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value as '' | 'ACTIVE' | 'INACTIVE');
                setPage(1);
              }}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-slate-900 focus:outline-none"
            >
              <option value="">All statuses</option>
              <option value="ACTIVE">ACTIVE</option>
              <option value="INACTIVE">INACTIVE</option>
            </select>
          </div>

          <div className="flex items-end sm:col-span-2">
            {hasFilters && (
              <button
                type="button"
                onClick={() => {
                  setSearchInput('');
                  setDebouncedSearch('');
                  setStatusFilter('');
                  setPage(1);
                }}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                Reset
              </button>
            )}
          </div>
        </div>
      </section>

      {error ? (
        <div role="alert" className="rounded-xl border border-red-200 bg-red-50 p-5 text-sm text-red-900">
          {error}
        </div>
      ) : loading ? (
        <div role="status" className="space-y-3">
          <div className="h-16 animate-pulse rounded-xl border border-slate-200 bg-white" />
          <div className="h-16 animate-pulse rounded-xl border border-slate-200 bg-white" />
        </div>
      ) : organizations.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-300 bg-white p-10 text-center">
          <Building2 aria-hidden="true" className="mx-auto h-8 w-8 text-slate-400" />
          <h2 className="mt-3 text-base font-semibold text-slate-900">No organizations found</h2>
          <p className="mt-1 text-sm text-slate-600">
            {hasFilters
              ? 'No organizations matched your search or status filter.'
              : 'Registered organizations will appear here.'}
          </p>
        </div>
      ) : (
        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs">
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
              <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-600">
                <tr>
                  <th scope="col" className="px-4 py-3">
                    Organization
                  </th>
                  <th scope="col" className="px-4 py-3">
                    Status
                  </th>
                  <th scope="col" className="px-4 py-3">
                    Events
                  </th>
                  <th scope="col" className="px-4 py-3">
                    Registrations
                  </th>
                  <th scope="col" className="px-4 py-3">
                    Joined
                  </th>
                  <th scope="col" className="px-4 py-3 text-right">
                    Action
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {organizations.map((org) => (
                  <tr key={org.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3">
                      <p className="font-medium text-slate-900">{org.name}</p>
                      <p className="text-xs text-slate-600">{org.email}</p>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3">
                      <StatusBadge value={org.status} />
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-slate-700">
                      {org.eventsCount}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-slate-700">
                      {org.registrationsCount}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-xs text-slate-600">
                      {formatDate(org.createdAt)}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-right">
                      <Link
                        href={`/admin/organizations/${org.id}`}
                        className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-800 hover:bg-slate-50"
                      >
                        Manage
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 px-4 py-3 text-xs text-slate-600">
            <span>
              Page {pagination.page} of {pagination.totalPages} ({pagination.total} total)
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={pagination.page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 font-medium text-slate-800 hover:bg-slate-50 disabled:opacity-50"
              >
                Previous
              </button>
              <button
                type="button"
                disabled={pagination.page >= pagination.totalPages}
                onClick={() => setPage((p) => p + 1)}
                className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 font-medium text-slate-800 hover:bg-slate-50 disabled:opacity-50"
              >
                Next
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default function AdminOrganizationsPage() {
  return <AdminShell>{() => <AdminOrganizationsContent />}</AdminShell>;
}
