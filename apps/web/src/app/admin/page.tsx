'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { LogOut, ShieldCheck, ShieldAlert } from 'lucide-react';
import { ApiClientError, getAdminMe, logoutAdmin, type AdminProfile } from '@/lib/api';

type AdminShellState =
  | { kind: 'loading' }
  | { kind: 'ready'; admin: AdminProfile }
  | { kind: 'wrong-principal'; message: string }
  | { kind: 'error'; message: string };

export default function AdminShellPage() {
  const router = useRouter();
  const [state, setState] = useState<AdminShellState>({ kind: 'loading' });
  const [loggingOut, setLoggingOut] = useState(false);

  useEffect(() => {
    let active = true;

    async function loadAdminSession() {
      try {
        const result = await getAdminMe();
        if (active) {
          setState({ kind: 'ready', admin: result.admin });
        }
      } catch (error) {
        if (!active) return;
        if (error instanceof ApiClientError) {
          if (error.status === 401) {
            router.replace('/admin/login');
            return;
          }
          if (error.code === 'FORBIDDEN_PRINCIPAL') {
            setState({
              kind: 'wrong-principal',
              message:
                'You are currently signed in with an Organization session. Organization accounts cannot access the Platform Administrator portal.',
            });
            return;
          }
          setState({ kind: 'error', message: error.message });
          return;
        }
        setState({ kind: 'error', message: 'Unable to verify administrator session.' });
      }
    }

    void loadAdminSession();
    return () => {
      active = false;
    };
  }, [router]);

  async function handleLogout() {
    setLoggingOut(true);
    try {
      await logoutAdmin();
    } finally {
      router.replace('/admin/login');
    }
  }

  if (state.kind === 'loading') {
    return (
      <main className="mx-auto flex min-h-screen max-w-4xl items-center justify-center px-4">
        <p role="status" className="text-sm text-slate-600">
          Verifying administrator session...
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
            <h1 className="text-lg font-semibold">Administrator Access Required</h1>
          </div>
          <p className="mt-2 text-sm text-slate-700">{state.message}</p>
          <div className="mt-5 flex flex-wrap gap-3">
            <Link
              href="/admin/login"
              className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800"
            >
              Sign in as administrator
            </Link>
            {state.kind === 'wrong-principal' && (
              <Link
                href="/dashboard"
                className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-800 hover:bg-slate-50"
              >
                Return to organization dashboard
              </Link>
            )}
          </div>
        </div>
      </main>
    );
  }

  const { admin } = state;

  return (
    <div className="flex min-h-screen flex-col bg-slate-50 text-slate-900">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-4 py-4 sm:px-6">
          <div className="flex items-center gap-2.5">
            <ShieldCheck aria-hidden="true" className="h-5 w-5 text-slate-800" />
            <span className="text-sm font-semibold text-slate-900">Platform Admin Console</span>
            <span className="rounded-full border border-slate-200 bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-700">
              {admin.email}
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
          <h1 className="text-2xl font-semibold tracking-tight">Platform Overview</h1>
          <p className="text-sm text-slate-600">
            Separate administrator workspace verified with `platform-admin` token purpose.
          </p>
        </section>

        <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs">
          <h2 className="text-base font-semibold text-slate-900">Administrator Identity</h2>
          <dl className="mt-4 grid gap-4 text-sm sm:grid-cols-2">
            <div>
              <dt className="text-xs font-medium uppercase text-slate-500">Name</dt>
              <dd className="mt-1 font-medium text-slate-900">{admin.name}</dd>
            </div>
            <div>
              <dt className="text-xs font-medium uppercase text-slate-500">Email</dt>
              <dd className="mt-1 text-slate-800">{admin.email}</dd>
            </div>
          </dl>
        </section>

        <section className="rounded-xl border border-dashed border-slate-300 bg-white p-6">
          <h2 className="text-base font-semibold text-slate-900">Phase 1 Protected Shell</h2>
          <p className="mt-1 text-sm text-slate-600">
            Platform metrics, organization activation/deactivation, and event takedown tools will
            be added in Phase 5.
          </p>
        </section>
      </main>
    </div>
  );
}
