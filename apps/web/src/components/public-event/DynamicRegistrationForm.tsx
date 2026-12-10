'use client';

import { useState, type FormEvent, type ReactNode } from 'react';
import { FormField } from '@/components/ui/FormField';
import {
  CHOICE_FIELD_TYPES,
  type RegistrationFieldConfig,
} from '@/lib/builderContracts';

interface DynamicRegistrationFormProps {
  fields: RegistrationFieldConfig[];
  isPreview?: boolean;
  submitLabel?: string;
  serverError?: string;
  serverFieldErrors?: Record<string, string>;
  extraTopContent?: ReactNode;
  allowEmptyFields?: boolean;
  onBeforeValidate?: () => Record<string, string>;
  onSubmitAnswers?: (answers: Record<string, string | string[]>) => Promise<void> | void;
}

export function DynamicRegistrationForm({
  fields,
  isPreview = false,
  submitLabel = 'Complete Registration',
  serverError = '',
  serverFieldErrors = {},
  extraTopContent,
  allowEmptyFields = false,
  onBeforeValidate,
  onSubmitAnswers,
}: DynamicRegistrationFormProps) {
  const activeFields = [...fields]
    .filter((f) => f.isActive !== false)
    .sort((a, b) => a.position - b.position);

  const [values, setValues] = useState<Record<string, string | string[]>>({});
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [statusMessage, setStatusMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);

  function setSingleValue(key: string, val: string) {
    setValues((prev) => ({ ...prev, [key]: val }));
    if (errors[key]) {
      setErrors((prev) => ({ ...prev, [key]: '' }));
    }
  }

  function toggleCheckboxOption(key: string, option: string) {
    setValues((prev) => {
      const current = Array.isArray(prev[key]) ? prev[key] : [];
      const next = current.includes(option)
        ? current.filter((item) => item !== option)
        : [...current, option];
      return { ...prev, [key]: next };
    });
    if (errors[key]) {
      setErrors((prev) => ({ ...prev, [key]: '' }));
    }
  }

  function validateForm(): Record<string, string> {
    const nextErrors: Record<string, string> = {};

    for (const field of activeFields) {
      const raw = values[field.key];
      if (field.type === 'CHECKBOX') {
        const selected = Array.isArray(raw) ? raw : [];
        if (field.required && selected.length === 0) {
          nextErrors[field.key] = `${field.label} requires at least one selection.`;
        }
        continue;
      }

      const strVal = typeof raw === 'string' ? raw.trim() : '';
      if (field.required && !strVal) {
        nextErrors[field.key] = `${field.label} is required.`;
        continue;
      }

      if (!strVal) continue;

      if (field.type === 'EMAIL' && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(strVal)) {
        nextErrors[field.key] = 'Enter a valid email address.';
      } else if (field.type === 'PHONE' && !/^[+\d\s()-]{7,25}$/.test(strVal)) {
        nextErrors[field.key] = 'Enter a valid phone number.';
      } else if (field.type === 'NUMBER' && Number.isNaN(Number(strVal))) {
        nextErrors[field.key] = 'Enter a valid number.';
      } else if (CHOICE_FIELD_TYPES.has(field.type) && !field.options.includes(strVal)) {
        nextErrors[field.key] = 'Select one of the available options.';
      }
    }

    return nextErrors;
  }

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setStatusMessage('');

    const externalErrors = onBeforeValidate ? onBeforeValidate() : {};
    const validationErrors = { ...validateForm(), ...externalErrors };
    if (Object.keys(validationErrors).length > 0) {
      setErrors(validationErrors);
      return;
    }

    setErrors({});
    if (isPreview) {
      setStatusMessage(
        'Preview validation passed. Live registration submission will be enabled in Phase 4.'
      );
      return;
    }

    if (onSubmitAnswers) {
      setSubmitting(true);
      try {
        await onSubmitAnswers(values);
      } finally {
        setSubmitting(false);
      }
    }
  }

  if (activeFields.length === 0 && !allowEmptyFields) {
    return (
      <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50 p-6 text-center text-sm text-slate-600">
        No registration fields configured yet. Add fields to preview the form.
      </div>
    );
  }

  return (
    <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4" noValidate>
      {serverError && (
        <div
          role="alert"
          className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-900"
        >
          {serverError}
        </div>
      )}

      {extraTopContent}

      {statusMessage && (
        <div
          role="status"
          className="rounded-lg border border-sky-200 bg-sky-50 px-3.5 py-2.5 text-xs font-medium text-sky-900"
        >
          {statusMessage}
        </div>
      )}

      {activeFields.map((field) => {
        const inputId = `dyn-${field.key}`;
        const error = errors[field.key] || serverFieldErrors[`answers.${field.key}`];
        const strValue = typeof values[field.key] === 'string' ? (values[field.key] as string) : '';

        switch (field.type) {
          case 'SHORT_TEXT':
          case 'EMAIL':
          case 'PHONE':
          case 'NUMBER':
          case 'DATE': {
            const htmlType =
              field.type === 'EMAIL'
                ? 'email'
                : field.type === 'PHONE'
                  ? 'tel'
                  : field.type === 'NUMBER'
                    ? 'number'
                    : field.type === 'DATE'
                      ? 'date'
                      : 'text';
            return (
              <FormField
                key={field.key}
                id={inputId}
                label={field.label}
                required={field.required}
                error={error}
              >
                <input
                  id={inputId}
                  name={field.key}
                  type={htmlType}
                  required={field.required}
                  aria-invalid={Boolean(error)}
                  aria-describedby={error ? `${inputId}-error` : undefined}
                  value={strValue}
                  onChange={(e) => setSingleValue(field.key, e.target.value)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-slate-900"
                />
              </FormField>
            );
          }

          case 'LONG_TEXT':
            return (
              <FormField
                key={field.key}
                id={inputId}
                label={field.label}
                required={field.required}
                error={error}
              >
                <textarea
                  id={inputId}
                  name={field.key}
                  rows={3}
                  required={field.required}
                  aria-invalid={Boolean(error)}
                  aria-describedby={error ? `${inputId}-error` : undefined}
                  value={strValue}
                  onChange={(e) => setSingleValue(field.key, e.target.value)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-slate-900"
                />
              </FormField>
            );

          case 'DROPDOWN':
            return (
              <FormField
                key={field.key}
                id={inputId}
                label={field.label}
                required={field.required}
                error={error}
              >
                <select
                  id={inputId}
                  name={field.key}
                  required={field.required}
                  aria-invalid={Boolean(error)}
                  aria-describedby={error ? `${inputId}-error` : undefined}
                  value={strValue}
                  onChange={(e) => setSingleValue(field.key, e.target.value)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-slate-900"
                >
                  <option value="">Select an option...</option>
                  {field.options.map((opt) => (
                    <option key={opt} value={opt}>
                      {opt}
                    </option>
                  ))}
                </select>
              </FormField>
            );

          case 'RADIO':
            return (
              <fieldset key={field.key} className="space-y-1.5">
                <legend className="text-sm font-medium text-slate-800">
                  {field.label}
                  {field.required && (
                    <span aria-hidden="true" className="ml-0.5 text-red-600">
                      *
                    </span>
                  )}
                </legend>
                <div className="space-y-1.5 pt-1">
                  {field.options.map((opt, idx) => {
                    const optId = `${inputId}-opt-${idx}`;
                    return (
                      <div key={opt} className="flex items-center gap-2">
                        <input
                          id={optId}
                          name={field.key}
                          type="radio"
                          value={opt}
                          checked={strValue === opt}
                          onChange={(e) => setSingleValue(field.key, e.target.value)}
                        />
                        <label htmlFor={optId} className="text-sm text-slate-700">
                          {opt}
                        </label>
                      </div>
                    );
                  })}
                </div>
                {error && (
                  <p role="alert" className="text-xs font-medium text-red-700">
                    {error}
                  </p>
                )}
              </fieldset>
            );

          case 'CHECKBOX': {
            const selected = Array.isArray(values[field.key])
              ? (values[field.key] as string[])
              : [];
            return (
              <fieldset key={field.key} className="space-y-1.5">
                <legend className="text-sm font-medium text-slate-800">
                  {field.label}
                  {field.required && (
                    <span aria-hidden="true" className="ml-0.5 text-red-600">
                      *
                    </span>
                  )}
                </legend>
                <div className="space-y-1.5 pt-1">
                  {field.options.map((opt, idx) => {
                    const optId = `${inputId}-chk-${idx}`;
                    return (
                      <div key={opt} className="flex items-center gap-2">
                        <input
                          id={optId}
                          name={field.key}
                          type="checkbox"
                          value={opt}
                          checked={selected.includes(opt)}
                          onChange={() => toggleCheckboxOption(field.key, opt)}
                        />
                        <label htmlFor={optId} className="text-sm text-slate-700">
                          {opt}
                        </label>
                      </div>
                    );
                  })}
                </div>
                {error && (
                  <p role="alert" className="text-xs font-medium text-red-700">
                    {error}
                  </p>
                )}
              </fieldset>
            );
          }

          default:
            return null;
        }
      })}

      <button
        type="submit"
        disabled={submitting}
        className="w-full rounded-lg bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-60"
      >
        {submitting ? 'Submitting...' : submitLabel}
      </button>
    </form>
  );
}
