'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useState, type ReactNode } from 'react';
import {
  Building2,
  CalendarDays,
  LayoutDashboard,
  LogOut,
  Menu,
  ShieldAlert,
  ShieldCheck,
  X,
} from 'lucide-react';
import { ApiClientError, getAdminMe, logoutAdmin, type AdminProfile } from '@/lib/api';
import { cn } from '@/lib/utils';

type AdminSessionState =
  | { kind: 'loading' }
  | { kind: 'ready'; admin: AdminProfile }
  | { kind: 'wrong-principal'; message: string }
  | { kind: 'error'; message: string };

interface AdminShellProps {
  children: (admin: AdminProfile) => ReactNode;
}

const navItems = [
  { href: '/admin', label: 'Overview', icon: LayoutDashboard, exact: true },
  { href: '/admin/organizations', label: 'Organizations', icon: Building2, exact: false },
  { href: '/admin/events', label: 'Events', icon: CalendarDays, exact: false },
];

export function AdminShell({ children }: AdminShellProps) {
  const router = useRouter();
  const pathname = usePathname();
  const [state, setState] = useState<AdminSessionState>({ kind: 'loading' });
  const [loggingOut, setLoggingOut] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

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
      <main className="mx-auto flex min-h-screen max-w-5xl items-center justify-center px-4">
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
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <header className="sticky top-0 z-20 border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3.5 sm:px-6">
          <div className="flex items-center gap-4">
            <Link href="/admin" className="flex items-center gap-2 text-sm font-semibold text-slate-900">
              <ShieldCheck aria-hidden="true" className="h-5 w-5 text-slate-800" />
              <span>Platform Admin</span>
            </Link>

            <nav aria-label="Platform Admin Navigation" className="hidden items-center gap-1 md:flex">
              {navItems.map((item) => {
                const Icon = item.icon;
                const active = item.exact
                  ? pathname === item.href
                  : pathname === item.href || pathname.startsWith(`${item.href}/`);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={cn(
                      'inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-medium transition',
                      active
                        ? 'bg-slate-900 text-white'
                        : 'text-slate-700 hover:bg-slate-100 hover:text-slate-900'
                    )}
                  >
                    <Icon aria-hidden="true" className="h-4 w-4" />
                    {item.label}
                  </Link>
                );
              })}
            </nav>
          </div>

          <div className="flex items-center gap-2.5">
            <span className="hidden rounded-full border border-slate-200 bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-700 sm:inline-block">
              {admin.email}
            </span>
            <button
              type="button"
              onClick={() => void handleLogout()}
              disabled={loggingOut}
              className="hidden items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm font-medium text-slate-800 transition hover:bg-slate-50 disabled:opacity-60 md:inline-flex"
            >
              <LogOut aria-hidden="true" className="h-4 w-4" />
              {loggingOut ? 'Signing out...' : 'Logout'}
            </button>

            <button
              type="button"
              aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
              aria-expanded={mobileMenuOpen}
              onClick={() => setMobileMenuOpen((prev) => !prev)}
              className="inline-flex items-center justify-center rounded-lg border border-slate-300 p-2 text-slate-700 hover:bg-slate-100 md:hidden"
            >
              {mobileMenuOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
            </button>
          </div>
        </div>

        {mobileMenuOpen && (
          <div className="border-t border-slate-200 bg-white px-4 py-3 md:hidden">
            <div className="mb-2 text-xs text-slate-500">Signed in as {admin.email}</div>
            <nav aria-label="Mobile Admin Navigation" className="flex flex-col gap-1">
              {navItems.map((item) => {
                const Icon = item.icon;
                const active = item.exact
                  ? pathname === item.href
                  : pathname === item.href || pathname.startsWith(`${item.href}/`);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setMobileMenuOpen(false)}
                    className={cn(
                      'inline-flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium',
                      active ? 'bg-slate-900 text-white' : 'text-slate-700 hover:bg-slate-100'
                    )}
                  >
                    <Icon aria-hidden="true" className="h-4 w-4" />
                    {item.label}
                  </Link>
                );
              })}
              <button
                type="button"
                onClick={() => void handleLogout()}
                disabled={loggingOut}
                className="mt-2 inline-flex items-center gap-2 rounded-lg border border-slate-300 px-3 py-2 text-left text-sm font-medium text-slate-800 hover:bg-slate-50 disabled:opacity-60"
              >
                <LogOut aria-hidden="true" className="h-4 w-4" />
                {loggingOut ? 'Signing out...' : 'Logout'}
              </button>
            </nav>
          </div>
        )}
      </header>

      <main className="mx-auto w-full max-w-6xl px-4 py-6 sm:px-6 sm:py-8">{children(admin)}</main>
    </div>
  );
}
