# Event Management & Registration Platform

Multi-tenant event management and registration platform where organizations sign up, create events, build custom public landing pages, configure dynamic registration forms and free ticket categories, publish shareable event URLs, collect registrations, and manage participants from a dashboard, alongside a separate platform administrator portal.

## Tech Stack & Rationale

- **Frontend:** Next.js `15.5.29` (App Router) + React `19.1.0` + TypeScript + Tailwind CSS v4 + shadcn/ui conventions — type-safe routing/UI and fast, consistent component primitives.
- **Backend:** Node.js + Express `4.22.1` + TypeScript — modular monolith REST API with explicit server-side tenant isolation and clear separation from the presentation layer.
- **Database & ORM:** Neon PostgreSQL + Prisma `6.19.3` — relational integrity for organizations, events, ticket capacities, and registrations, with selective JSONB for flexible page sections and dynamic form schemas.
- **Validation & Security:** Zod (request/env/schema validation), `bcrypt` password hashing, `jsonwebtoken` HS256 JWTs delivered in `HttpOnly`, `SameSite=Lax`, `Path=/api/v1` cookies (`Secure=true` in production), `Origin`/`Referer` + `Sec-Fetch-Site` CSRF validation, and `express-rate-limit` on auth endpoints.
- **Media & Integrations:** Cloudinary (`cloudinary` + `multer` memory storage with MIME & magic-byte validation, max 5 MB) for event banner/logo uploads; Nodemailer (SMTP confirmation emails) in Phase 4.

## Local Setup

1. Copy `.env.example` to `.env` and fill in your credentials (`DATABASE_URL`, `DIRECT_URL`, `JWT_SECRET`, `ADMIN_EMAIL`, `ADMIN_PASSWORD`, `CLOUDINARY_*` for live image uploads, and `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASSWORD`, `EMAIL_FROM` for live confirmation emails).
2. Install dependencies:
   ```bash
   npm install
   ```
3. Generate Prisma client and apply migrations:
   ```bash
   npm run db:generate
   npx prisma migrate deploy --schema=prisma/schema.prisma
   ```
4. Seed the platform administrator account (idempotent, reads `ADMIN_EMAIL` and `ADMIN_PASSWORD` from `.env`):
   ```bash
   npm run db:seed
   ```
5. Start development servers:
   ```bash
   npm run dev
   ```
   - Web: `http://localhost:3000`
     - Auth & Admin: `/register`, `/login`, `/admin/login`, `/admin`
     - Organization Event Management & Builders: `/dashboard`, `/events`, `/events/new`, `/events/[eventId]`, `/events/[eventId]/edit`, `/events/[eventId]/builder`, `/events/[eventId]/form-builder`
     - Public Event & Registration: `/event/[slug]`, `/event/[slug]/register`, `/event/[slug]/confirmation`
   - API: `http://localhost:4000`
   - Health check: `GET http://localhost:4000/api/v1/health`

## Verification Commands

- `npm run db:validate` — validate Prisma schema syntax
- `npm run db:generate` — generate Prisma Client
- `npm run typecheck` — TypeScript checks for `apps/api` and `apps/web`
- `npm run lint` — Next.js ESLint checks
- `npm run test` — Vitest unit and Neon-backed integration suite (`apps/api`)
- `npm run build` — production build for `apps/api` and `apps/web`

## Documentation

- [Decision Log](docs/DECISION_LOG.md)
- [Implementation Status](docs/IMPLEMENTATION_STATUS.md)
- [API Contract](docs/API_CONTRACT.md)
- [Database ERD](docs/ERD.md)

## Status

**Phase 4: Public Event & Registration** is implemented on branch `phase-4-public-registration`:
- Completed: Public `/event/[slug]` showcase using `EventSectionRenderer`, `/event/[slug]/register` using `DynamicRegistrationForm`, `/event/[slug]/confirmation` server-verified booking lookup, `POST /api/v1/public/events/:slug/registrations` with server-side dynamic schema validation, atomic conditional seat increment (`registeredCount < capacity`), per-event duplicate email guard (`409 DUPLICATE_REGISTRATION`), collision-safe `EVT-XXXXXXXX` registration codes, rate limiting, and post-commit Nodemailer integration.
- **Phase 5 Participant Management & Platform Administration:**
  - Tenant-scoped participant management routes `/events/[eventId]/participants` and `/events/[eventId]/participants/[registrationId]` (paginated list, search by name/email/phone/code, ticket & date filters, detailed registration answers, and streamed CSV export with spreadsheet formula-injection neutralization).
  - Separate Platform Administrator workspace under `/admin`, `/admin/organizations`, `/admin/organizations/[organizationId]`, `/admin/events`, and `/admin/events/[eventId]` backed by `platform-admin` JWT purpose/audience checks, transactional `AdminAuditLog` entries, immediate organization suspension, and non-destructive event takedowns.
- External Credential Blockers:
  - `CLOUDINARY_*` credentials are empty in `.env` (image uploads return `503 CLOUDINARY_UNCONFIGURED`).
  - `SMTP_HOST` / `SMTP_USER` / `SMTP_PASSWORD` are empty in `.env` (registrations commit cleanly and record `emailDeliveryStatus: "FAILED"` until a sandbox/production SMTP provider such as Mailtrap, Ethereal, Resend, or Gmail SMTP is configured).
- Deferred to Phase 6 / Post-Core: Final deployment/production hardening, QR tickets, drag-and-drop reordering, additional templates, chart widgets, and file-upload form fields.
