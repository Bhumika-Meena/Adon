import nodemailer from 'nodemailer';
import { env } from '../../config/env';

export interface RegistrationConfirmationEmailInput {
  to: string;
  participantName: string;
  eventTitle: string;
  eventSlug: string;
  ticketName: string;
  registrationCode: string;
  eventStartAt: Date;
  eventEndAt: Date;
  timezone: string;
  mode: string;
  venue: string | null;
}

export interface EmailSendResult {
  status: 'SENT' | 'FAILED';
  errorMessage: string | null;
}

export function isSmtpConfigured(): boolean {
  return Boolean(env.SMTP_HOST && env.EMAIL_FROM);
}

export function escapeHtml(input: string): string {
  return input
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function formatDateRange(start: Date, end: Date, timezone: string): string {
  try {
    const fmt = new Intl.DateTimeFormat('en-US', {
      dateStyle: 'medium',
      timeStyle: 'short',
      timeZone: timezone,
    });
    return `${fmt.format(start)} - ${fmt.format(end)} (${timezone})`;
  } catch {
    return `${start.toISOString()} - ${end.toISOString()} (${timezone})`;
  }
}

export function buildRegistrationEmailContent(input: RegistrationConfirmationEmailInput) {
  const eventUrl = `${env.WEB_ORIGIN.replace(/\/$/, '')}/event/${encodeURIComponent(input.eventSlug)}`;
  const confirmationUrl = `${env.WEB_ORIGIN.replace(/\/$/, '')}/event/${encodeURIComponent(input.eventSlug)}/confirmation?code=${encodeURIComponent(input.registrationCode)}`;
  const dateRange = formatDateRange(input.eventStartAt, input.eventEndAt, input.timezone);
  const locationText = input.venue ? `${input.mode} — ${input.venue}` : input.mode;

  const subject = `Registration Confirmed: ${input.eventTitle} (${input.registrationCode})`;

  const text = [
    `Hello ${input.participantName},`,
    '',
    `Your free registration for ${input.eventTitle} is confirmed.`,
    `Registration Code: ${input.registrationCode}`,
    `Ticket Category: ${input.ticketName}`,
    `Date & Time: ${dateRange}`,
    `Format / Venue: ${locationText}`,
    '',
    `Event Page: ${eventUrl}`,
    `Confirmation Summary: ${confirmationUrl}`,
  ].join('\n');

  const html = `
    <div style="font-family: Arial, sans-serif; color: #0f172a; max-width: 600px; margin: 0 auto;">
      <h2 style="margin-bottom: 8px;">Registration Confirmed</h2>
      <p>Hello ${escapeHtml(input.participantName)},</p>
      <p>Your free registration for <strong>${escapeHtml(input.eventTitle)}</strong> has been confirmed.</p>
      <table style="border-collapse: collapse; width: 100%; margin: 16px 0;">
        <tr><td style="padding: 6px 0; color: #475569;">Registration Code</td><td style="padding: 6px 0; font-weight: bold;">${escapeHtml(input.registrationCode)}</td></tr>
        <tr><td style="padding: 6px 0; color: #475569;">Ticket Category</td><td style="padding: 6px 0;">${escapeHtml(input.ticketName)}</td></tr>
        <tr><td style="padding: 6px 0; color: #475569;">Date &amp; Time</td><td style="padding: 6px 0;">${escapeHtml(dateRange)}</td></tr>
        <tr><td style="padding: 6px 0; color: #475569;">Format / Venue</td><td style="padding: 6px 0;">${escapeHtml(locationText)}</td></tr>
      </table>
      <p>
        <a href="${escapeHtml(confirmationUrl)}" style="color: #1d4ed8;">View confirmation summary</a>
        &nbsp;&bull;&nbsp;
        <a href="${escapeHtml(eventUrl)}" style="color: #1d4ed8;">View event page</a>
      </p>
    </div>
  `.trim();

  return { subject, text, html };
}

export async function sendRegistrationConfirmation(
  input: RegistrationConfirmationEmailInput
): Promise<EmailSendResult> {
  if (!isSmtpConfigured()) {
    return {
      status: 'FAILED',
      errorMessage: 'SMTP transport is not configured on the server.',
    };
  }

  const content = buildRegistrationEmailContent(input);

  const transporter = nodemailer.createTransport({
    host: env.SMTP_HOST,
    port: env.SMTP_PORT,
    secure: env.SMTP_SECURE,
    ...(env.SMTP_USER
      ? {
          auth: {
            user: env.SMTP_USER,
            pass: env.SMTP_PASSWORD,
          },
        }
      : {}),
  });

  try {
    await transporter.sendMail({
      from: env.EMAIL_FROM,
      to: input.to,
      subject: content.subject,
      text: content.text,
      html: content.html,
    });
    return { status: 'SENT', errorMessage: null };
  } catch (error) {
    const safeReason =
      error instanceof Error ? error.message.slice(0, 200) : 'SMTP delivery failed';
    console.warn(`Registration confirmation email failed for code=${input.registrationCode}`);
    return {
      status: 'FAILED',
      errorMessage: safeReason,
    };
  }
}
