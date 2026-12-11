'use client';

import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { Activity, ArrowLeft, Database, RefreshCw } from 'lucide-react';
import { fetchApiHealth, type HealthData } from '@/lib/api';

type LoadState =
  | { kind: 'loading' }
  | { kind: 'ready'; health: HealthData }
  | { kind: 'error'; message: string };

export default function HealthPage() {
  const [state, setState] = useState<LoadState>({ kind: 'loading' });

  const loadHealth = useCallback(async () => {
    setState({ kind: 'loading' });
    try {
      const result = await fetchApiHealth();
      setState({ kind: 'ready', health: result.data });
    } catch (error) {
      const message =
        error instanceof Error ? error.message : 'Unable to reach the API health endpoint.';
      setState({ kind: 'error', message });
    }
  }, []);

  useEffect(() => {
    void loadHealth();
  }, [loadHealth]);

  return (
    <div className="flex min-h-screen flex-col bg-slate-50 text-slate-900">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-4xl flex-wrap items-center justify-between gap-3 px-4 py-4 sm:px-6">
          <Link href="/" className="text-sm font-semibold tracking-tight text-slate-900">
            Adon
          </Link>
          <nav aria-label="Primary" className="flex flex-wrap items-center gap-4 text-sm">
            <Link href="/" className="inline-flex items-center gap-1 text-slate-600 hover:text-slate-900">
              <ArrowLeft aria-hidden="true" className="h-3.5 w-3.5" />
              Home
            </Link>
            <Link href="/login" className="text-slate-600 hover:text-slate-900">
              Organization Login
            </Link>
            <Link href="/register" className="text-slate-600 hover:text-slate-900">
              Register Organization
            </Link>
            <Link href="/admin/login" className="text-slate-600 hover:text-slate-900">
              Admin Login
            </Link>
          </nav>
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-4xl flex-1 flex-col gap-6 px-4 py-10 sm:px-6">
        <section aria-labelledby="foundation-heading" className="space-y-2">
          <h1 id="foundation-heading" className="text-2xl font-semibold tracking-tight sm:text-3xl">
            Platform Foundation Status
          </h1>
          <p className="text-sm text-slate-600">
            Verifies Next.js web startup, Express API readiness, and PostgreSQL connectivity
            independently.
          </p>
        </section>

        <section
          aria-labelledby="system-checks-heading"
          className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs"
        >
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <h2 id="system-checks-heading" className="text-base font-semibold text-slate-900">
              Runtime &amp; Connectivity Checks
            </h2>
            <button
              type="button"
              onClick={() => void loadHealth()}
              className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm font-medium text-slate-800 transition hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-900"
            >
              <RefreshCw aria-hidden="true" className="h-4 w-4" />
              Recheck health
            </button>
          </div>

          {state.kind === 'loading' && (
            <p className="text-sm text-slate-600" role="status">
              Checking API health endpoint...
            </p>
          )}

          {state.kind === 'error' && (
            <div
              role="alert"
              className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-900"
            >
              <p className="font-medium">API Unreachable</p>
              <p className="mt-1 text-red-800">{state.message}</p>
            </div>
          )}

          {state.kind === 'ready' && (
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="rounded-lg border border-slate-200 bg-slate-50 p-4">
                <div className="flex items-center gap-2 text-sm font-medium text-slate-900">
                  <Activity aria-hidden="true" className="h-4 w-4 text-emerald-700" />
                  API Service
                </div>
                <p className="mt-2 text-sm text-slate-700">
                  Status:{' '}
                  <span className="font-semibold uppercase text-emerald-700">
                    {state.health.status}
                  </span>
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  Environment: {state.health.environment}
                </p>
              </div>

              <div className="rounded-lg border border-slate-200 bg-slate-50 p-4">
                <div className="flex items-center gap-2 text-sm font-medium text-slate-900">
                  <Database
                    aria-hidden="true"
                    className={`h-4 w-4 ${
                      state.health.database.status === 'connected'
                        ? 'text-emerald-700'
                        : state.health.database.status === 'error'
                          ? 'text-red-700'
                          : 'text-amber-700'
                    }`}
                  />
                  Database Connectivity
                </div>
                <p className="mt-2 text-sm text-slate-700">
                  Status:{' '}
                  <span
                    className={`font-semibold uppercase ${
                      state.health.database.status === 'connected'
                        ? 'text-emerald-700'
                        : state.health.database.status === 'error'
                          ? 'text-red-700'
                          : 'text-amber-800'
                    }`}
                  >
                    {state.health.database.status}
                  </span>
                </p>
                {state.health.database.message && (
                  <p className="mt-1 text-xs text-slate-600">{state.health.database.message}</p>
                )}
              </div>
            </div>
          )}
        </section>
      </main>

      <footer className="border-t border-slate-200 bg-white">
        <div className="mx-auto max-w-4xl px-4 py-4 text-xs text-slate-500 sm:px-6">
          Adon Event Management &amp; Registration Platform &bull; Runtime Health Status
        </div>
      </footer>
    </div>
  );
}
