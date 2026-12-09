'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import { z } from 'zod';
import { AuthShell } from '@/components/auth/AuthShell';
import { FormField } from '@/components/ui/FormField';
import { PasswordInput } from '@/components/ui/PasswordInput';
import { ApiClientError, registerOrganization } from '@/lib/api';

const registerFormSchema = z.object({
  name: z.string().trim().min(2, 'Organization name must be at least 2 characters').max(120),
  email: z.string().trim().email('Enter a valid email address'),
  phone: z
    .string()
    .trim()
    .regex(/^[+\d\s()-]{7,25}$/, 'Enter a valid phone number (7-25 characters)'),
  password: z.string().min(8, 'Password must be at least 8 characters').max(128),
  description: z.string().trim().max(1000).optional(),
  logoUrl: z
    .string()
    .trim()
    .refine((v) => v === '' || /^https?:\/\/.+/.test(v), 'Logo URL must start with http:// or https://')
    .optional(),
});

export default function RegisterPage() {
  const router = useRouter();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [description, setDescription] = useState('');
  const [logoUrl, setLogoUrl] = useState('');
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [apiError, setApiError] = useState('');
  const [successMessage, setSuccessMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setApiError('');
    setSuccessMessage('');

    const parsed = registerFormSchema.safeParse({
      name,
      email,
      phone,
      password,
      description,
      logoUrl,
    });

    if (!parsed.success) {
      const nextErrors: Record<string, string> = {};
      for (const issue of parsed.error.issues) {
        const key = String(issue.path[0] ?? 'form');
        if (!nextErrors[key]) {
          nextErrors[key] = issue.message;
        }
      }
      setFieldErrors(nextErrors);
      return;
    }

    setFieldErrors({});
    setSubmitting(true);

    try {
      await registerOrganization({
        name: parsed.data.name,
        email: parsed.data.email,
        phone: parsed.data.phone,
        password: parsed.data.password,
        description: parsed.data.description || undefined,
        logoUrl: parsed.data.logoUrl || undefined,
      });
      setSuccessMessage('Organization registered! Redirecting to your dashboard...');
      router.replace('/dashboard');
    } catch (error) {
      if (error instanceof ApiClientError) {
        setApiError(error.message);
        if (error.details.length > 0) {
          const nextErrors: Record<string, string> = {};
          for (const detail of error.details) {
            nextErrors[detail.field] = detail.message;
          }
          setFieldErrors(nextErrors);
        }
      } else {
        setApiError('Unable to complete registration right now. Please try again.');
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <AuthShell
      badge="Organization Onboarding"
      title="Create organization account"
      subtitle="Sign up to manage events, public landing pages, and participant registrations."
      footer={
        <p className="text-slate-600">
          Already registered?{' '}
          <Link href="/login" className="font-medium text-slate-900 underline underline-offset-4">
            Sign in to organization dashboard
          </Link>
        </p>
      }
    >
      <form onSubmit={handleSubmit} className="space-y-4" noValidate>
        {apiError && (
          <div
            role="alert"
            className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-900"
          >
            {apiError}
          </div>
        )}

        {successMessage && (
          <div
            role="status"
            className="rounded-lg border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-sm text-emerald-900"
          >
            {successMessage}
          </div>
        )}

        <FormField id="org-name" label="Organization name" required error={fieldErrors.name}>
          <input
            id="org-name"
            name="name"
            type="text"
            autoComplete="organization"
            required
            aria-invalid={Boolean(fieldErrors.name)}
            aria-describedby={fieldErrors.name ? 'org-name-error' : undefined}
            value={name}
            onChange={(e) => {
              setName(e.target.value);
              if (fieldErrors.name) setFieldErrors((prev) => ({ ...prev, name: '' }));
            }}
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-base text-slate-900 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-slate-900"
          />
        </FormField>

        <FormField id="org-email" label="Work email" required error={fieldErrors.email}>
          <input
            id="org-email"
            name="email"
            type="email"
            autoComplete="email"
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            required
            aria-invalid={Boolean(fieldErrors.email)}
            aria-describedby={fieldErrors.email ? 'org-email-error' : undefined}
            value={email}
            onChange={(e) => {
              setEmail(e.target.value);
              if (fieldErrors.email) setFieldErrors((prev) => ({ ...prev, email: '' }));
            }}
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-base text-slate-900 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-slate-900"
          />
        </FormField>

        <FormField id="org-phone" label="Phone number" required error={fieldErrors.phone}>
          <input
            id="org-phone"
            name="phone"
            type="tel"
            autoComplete="tel"
            required
            aria-invalid={Boolean(fieldErrors.phone)}
            aria-describedby={fieldErrors.phone ? 'org-phone-error' : undefined}
            value={phone}
            onChange={(e) => {
              setPhone(e.target.value);
              if (fieldErrors.phone) setFieldErrors((prev) => ({ ...prev, phone: '' }));
            }}
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-base text-slate-900 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-slate-900"
          />
        </FormField>

        <FormField
          id="org-password"
          label="Password"
          required
          hint="Use at least 8 characters."
          error={fieldErrors.password}
        >
          <PasswordInput
            id="org-password"
            name="password"
            autoComplete="new-password"
            required
            aria-invalid={Boolean(fieldErrors.password)}
            aria-describedby={
              fieldErrors.password ? 'org-password-hint org-password-error' : 'org-password-hint'
            }
            value={password}
            onChange={(e) => {
              setPassword(e.target.value);
              if (fieldErrors.password) setFieldErrors((prev) => ({ ...prev, password: '' }));
            }}
          />
        </FormField>

        <FormField
          id="org-description"
          label="Organization description"
          hint="Optional summary about your organization."
          error={fieldErrors.description}
        >
          <textarea
            id="org-description"
            name="description"
            rows={2}
            aria-invalid={Boolean(fieldErrors.description)}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-base text-slate-900 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-slate-900"
          />
        </FormField>

        <FormField
          id="org-logo"
          label="Logo URL"
          hint="Optional image URL (Cloudinary upload integration arrives in Phase 2)."
          error={fieldErrors.logoUrl}
        >
          <input
            id="org-logo"
            name="logoUrl"
            type="url"
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            aria-invalid={Boolean(fieldErrors.logoUrl)}
            aria-describedby={fieldErrors.logoUrl ? 'org-logo-hint org-logo-error' : 'org-logo-hint'}
            value={logoUrl}
            onChange={(e) => {
              setLogoUrl(e.target.value);
              if (fieldErrors.logoUrl) setFieldErrors((prev) => ({ ...prev, logoUrl: '' }));
            }}
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-base text-slate-900 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-slate-900"
          />
        </FormField>

        <button
          type="submit"
          disabled={submitting}
          className="w-full rounded-lg bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-900"
        >
          {submitting ? 'Creating account...' : 'Create organization account'}
        </button>
      </form>
    </AuthShell>
  );
}
