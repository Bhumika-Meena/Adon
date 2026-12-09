'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useState, type ReactNode } from 'react';
import { Building2, CalendarDays, LayoutDashboard, LogOut, Menu, Plus, ShieldAlert, X } from 'lucide-react';
import {
  ApiClientError,
  getOrganizationMe,
  logoutOrganization,
  type OrganizationProfile,
} from '@/lib/api';
import { cn } from '@/lib/utils';

type SessionState =
  | { kind: 'loading' }
  | { kind: 'ready'; organization: OrganizationProfile }
  | { kind: 'wrong-principal'; message: string }
  | { kind: 'error'; message: string };

interface OrganizationShellProps {
  children: (organization: OrganizationProfile) => ReactNode;
}

const navItems = [
  { href: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { href: '/events', label: 'Events', icon: CalendarDays },
  { href: '/events/new', label: 'Create Event', icon: Plus },
];

export function OrganizationShell({ children }: OrganizationShellProps) {
  const router = useRouter();
  const pathname = usePathname();
  const [state, setState] = useState<SessionState>({ kind: 'loading' });
  const [loggingOut, setLoggingOut] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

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
                'You are currently signed in with a Platform Administrator session. Organization workspace requires an organization account.',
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
      <main className="mx-auto flex min-h-screen max-w-5xl items-center justify-center px-4">
        <p role="status" className="text-sm text-slate-600">
          Verifying organization session...
        </p>
      </main>
    );
  }

  if (state.kind === 'wrong-principal' || state.kind === 'error') {
    return (
      <main className="mx-auto flex min-h-screen max-w-lg items-center justify-center px-4">
        <div role="alert" className="w-full rounded-xl border border-amber-200 bg-white p-6 shadow-xs">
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
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3.5 sm:px-6">
          <div className="flex items-center gap-4">
            <Link href="/dashboard" className="flex items-center gap-2">
              <Building2 aria-hidden="true" className="h-5 w-5 text-slate-800" />
              <span className="text-sm font-semibold text-slate-900">{organization.name}</span>
            </Link>

            <nav aria-label="Organization workspace" className="hidden items-center gap-1 md:flex">
              {navItems.map((item) => {
                const Icon = item.icon;
                const active =
                  item.href === '/dashboard'
                    ? pathname === '/dashboard'
                    : item.href === '/events/new'
                      ? pathname === '/events/new'
                      : pathname === '/events' ||
                        (pathname.startsWith('/events/') && pathname !== '/events/new');
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={cn(
                      'inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-medium transition',
                      active
                        ? 'bg-slate-900 text-white'
                        : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                    )}
                  >
                    <Icon aria-hidden="true" className="h-4 w-4" />
                    {item.label}
                  </Link>
                );
              })}
            </nav>
          </div>

          <div className="flex items-center gap-2">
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
              aria-expanded={mobileMenuOpen}
              aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
              onClick={() => setMobileMenuOpen((prev) => !prev)}
              className="inline-flex items-center justify-center rounded-lg border border-slate-300 bg-white p-2 text-slate-700 md:hidden"
            >
              {mobileMenuOpen ? (
                <X aria-hidden="true" className="h-4 w-4" />
              ) : (
                <Menu aria-hidden="true" className="h-4 w-4" />
              )}
            </button>
          </div>
        </div>

        {mobileMenuOpen && (
          <nav
            aria-label="Mobile navigation"
            className="border-t border-slate-200 bg-white px-4 py-3 md:hidden"
          >
            <div className="flex flex-col gap-1.5">
              {navItems.map((item) => {
                const Icon = item.icon;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setMobileMenuOpen(false)}
                    className="inline-flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100"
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
                className="inline-flex items-center gap-2 rounded-lg px-3 py-2 text-left text-sm font-medium text-red-700 hover:bg-red-50"
              >
                <LogOut aria-hidden="true" className="h-4 w-4" />
                {loggingOut ? 'Signing out...' : 'Logout'}
              </button>
            </div>
          </nav>
        )}
      </header>

      <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-6 px-4 py-8 sm:px-6">
        {children(organization)}
      </main>
    </div>
  );
}
