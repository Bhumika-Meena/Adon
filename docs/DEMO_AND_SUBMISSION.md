# Live Demo Script & Submission Checklist

## 1. Live Demo Script (3–5 Minutes)

1. **Organization Sign Up & Login (`/register`, `/dashboard`)**
   - Register a new organization account (`POST /api/v1/auth/organization/register`).
   - Show the HttpOnly cookie session landing cleanly on `/dashboard` with tenant-scoped overview cards.
2. **Create Event (`/events/new`, `/events/[eventId]`)**
   - Create an upcoming conference/workshop event with title, category, description, mode (`ONLINE` / `OFFLINE` / `HYBRID`), date/time range, and timezone.
   - Show auto-generated URL slug and upload banner/logo if Cloudinary is configured.
3. **Build Custom Landing Page (`/events/[eventId]/builder`)**
   - Pick theme primary color & font family.
   - Add/edit typed sections (`HERO`, `ABOUT`, `SCHEDULE`, `SPEAKERS`, `VENUE`, `FAQ`, `CONTACT`), reorder via Up/Down controls, toggle visibility, inspect the live `EventSectionRenderer` preview, and save.
4. **Build Dynamic Registration Form (`/events/[eventId]/form-builder`)**
   - Add custom dynamic fields (`SHORT_TEXT`, `EMAIL`, `DROPDOWN`, `CHECKBOX`, etc.), configure choice options and required flags, reorder, preview live, and save.
5. **Configure Ticket Categories (`/events/[eventId]`)**
   - Create free ticket categories (e.g. "Early Bird" with capacity 1 and "General" with capacity 25) showing server-computed remaining seats.
6. **Publish Event (`/events/[eventId]`)**
   - Click **Publish event** and navigate directly to the shareable public page `/event/<slug>`.
7. **Visitor Event Page & Registration (`/event/<slug>`, `/event/<slug]/register`)**
   - Show the published landing page sections, live remaining seat counts, select a free ticket category, fill dynamic fields, and submit.
8. **Registration Confirmation (`/event/<slug]/confirmation`)**
   - Show the server-verified `EVT-XXXXXXXX` confirmation code, ticket/event details, and email delivery indicator. Refresh `/event/<slug>` briefly to demonstrate the remaining seat decremented atomically by 1.
9. **Participant Management & Safe CSV Export (`/events/[eventId]/participants`)**
   - View the participant list, test search/ticket/date filters, open the participant detail page to show labeled dynamic registration answers, and download filtered CSV output (demonstrating RFC-4180 quoting and `'` prefixing for formula-leading values).
10. **Platform Administrator Portal (`/admin/login`, `/admin`, `/admin/organizations`, `/admin/events`)**
    - Log into the separate `/admin/login` portal (note an organization cookie is rejected with `403 FORBIDDEN_PRINCIPAL`).
    - Show platform-wide aggregates and moderation audit logs, inspect organizations, demonstrate **Take Down Event** with a mandatory reason, confirm `/event/<slug>` immediately returns `404` while existing participant records remain intact, and verify the resulting `TAKEDOWN_EVENT` entry in the audit log.

---

## 2. Pre-Submission Checklist

- [x] Git branch `phase-6-release-readiness` cleanly branched from merged `main` (`1f64d77`)
- [x] `npm run db:validate`, `npm run db:generate`, `npx prisma migrate status --schema=prisma/schema.prisma` pass against Neon
- [x] `npm run typecheck`, `npm run lint`, and `npm run build` pass across `apps/api` and `apps/web`
- [x] `npm run test` passes all unit, integration, concurrency, participant/CSV, and admin security tests (`58` tests across `20` files)
- [x] `.env` excluded from Git; `.env.example` documents all required environment variables without secrets
- [x] `docs/ERD.md`, `docs/API_CONTRACT.md`, `docs/DECISION_LOG.md`, `docs/IMPLEMENTATION_STATUS.md`, `docs/DEPLOYMENT.md`, and `README.md` synchronized with final code
- [ ] Configure live `CLOUDINARY_*` and `SMTP_*` environment secrets in deployment environment (or local `.env`) for live media upload and email delivery
- [ ] Trigger Vercel (`apps/web`) and Render (`apps/api`) deployments and smoke-test live HTTPS domains
- [ ] Record demo walkthrough video following the 10-step script above before submission
