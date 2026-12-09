'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { Building2, LogOut, ShieldAlert } from 'lucide-react';
import {
  ApiClientError,
  getOrganizationMe,
  logoutOrganization,
  type OrganizationProfile,
} from '@/lib/api';

type DashboardState =
  | { kind: 'loading' }
  | { kind: 'ready'; organization: OrganizationProfile }
  | { kind: 'wrong-principal'; message: string }
  | { kind: 'error'; message: string };

export default function OrganizationDashboardShellPage() {
  const router = useRouter();
  const [state, setState] = useState<DashboardState>({ kind: 'loading' });
  const [loggingOut, setLoggingOut] = useState(false);

  useEffect(() => {
    let active = true;

    async function loadSession() {
      try {
        const result = await getOrganizationMe();
        if (active) {
          setState({ kind: 'ready', organization: result.organization });
        }
      } catch (error) {
        if (!active) return;
        if (error instanceof ApiClientError) {
          if (error.status === 401) {
            router.replace('/login');
            return;
          }
          if (error.code === 'FORBIDDEN_PRINCIPAL') {
            setState({
              kind: 'wrong-principal',
              message:
                'You are currently signed in with a Platform Administrator session. Organization and administrator sessions are strictly separated.',
            });
            return;
          }
          setState({ kind: 'error', message: error.message });
          return;
        }
        setState({ kind: 'error', message: 'Unable to verify your organization session.' });
      }
    }

    void loadSession();
    return () => {
      active = false;
    };
  }, [router]);

  async function handleLogout() {
    setLoggingOut(true);
    try {
      await logoutOrganization();
    } finally {
      router.replace('/login');
    }
  }

  if (state.kind === 'loading') {
    return (
      <main className="mx-auto flex min-h-screen max-w-4xl items-center justify-center px-4">
        <p role="status" className="text-sm text-slate-600">
          Verifying organization session...
        </p>
      </main>
    );
  }

  if (state.kind === 'wrong-principal' || state.kind === 'error') {
    return (
      <main className="mx-auto flex min-h-screen max-w-lg items-center justify-center px-4">
        <div
          role="alert"
          className="w-full rounded-xl border border-amber-200 bg-white p-6 shadow-xs"
        >
          <div className="flex items-center gap-2 text-amber-900">
            <ShieldAlert aria-hidden="true" className="h-5 w-5" />
            <h1 className="text-lg font-semibold">Organization Access Required</h1>
          </div>
          <p className="mt-2 text-sm text-slate-700">{state.message}</p>
          <div className="mt-5 flex flex-wrap gap-3">
            <Link
              href="/login"
              className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800"
            >
              Sign in as organization
            </Link>
            {state.kind === 'wrong-principal' && (
              <Link
                href="/admin"
                className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-800 hover:bg-slate-50"
              >
                Go to admin portal
              </Link>
            )}
          </div>
        </div>
      </main>
    );
  }

  const { organization } = state;

  return (
    <div className="flex min-h-screen flex-col bg-slate-50 text-slate-900">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-4 py-4 sm:px-6">
          <div className="flex items-center gap-2.5">
            <Building2 aria-hidden="true" className="h-5 w-5 text-slate-800" />
            <span className="text-sm font-semibold text-slate-900">{organization.name}</span>
            <span className="rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-xs font-medium text-emerald-800">
              {organization.status}
            </span>
          </div>
          <button
            type="button"
            onClick={() => void handleLogout()}
            disabled={loggingOut}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm font-medium text-slate-800 transition hover:bg-slate-50 disabled:opacity-60"
          >
            <LogOut aria-hidden="true" className="h-4 w-4" />
            {loggingOut ? 'Signing out...' : 'Logout'}
          </button>
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col gap-6 px-4 py-8 sm:px-6">
        <section className="space-y-1">
          <h1 className="text-2xl font-semibold tracking-tight">Organization Dashboard</h1>
          <p className="text-sm text-slate-600">
            Authenticated tenant shell verified via HttpOnly session cookie.
          </p>
        </section>

        <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs">
          <h2 className="text-base font-semibold text-slate-900">Account Identity</h2>
          <dl className="mt-4 grid gap-4 text-sm sm:grid-cols-3">
            <div>
              <dt className="text-xs font-medium uppercase text-slate-500">Organization</dt>
              <dd className="mt-1 font-medium text-slate-900">{organization.name}</dd>
            </div>
            <div>
              <dt className="text-xs font-medium uppercase text-slate-500">Email</dt>
              <dd className="mt-1 text-slate-800">{organization.email}</dd>
            </div>
            <div>
              <dt className="text-xs font-medium uppercase text-slate-500">Phone</dt>
              <dd className="mt-1 text-slate-800">{organization.phone}</dd>
            </div>
          </dl>
        </section>

        <section className="rounded-xl border border-dashed border-slate-300 bg-white p-6">
          <h2 className="text-base font-semibold text-slate-900">Phase 1 Protected Shell</h2>
          <p className="mt-1 text-sm text-slate-600">
            Event management, landing page builder, dynamic registration form builder, ticket
            categories, and participant exports will be added in Phases 2–5.
          </p>
        </section>
      </main>
    </div>
  );
}
