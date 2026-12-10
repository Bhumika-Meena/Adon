# Event Management & Registration Platform

Multi-tenant event management and free registration SaaS platform. Organizations register, manage events, customize section-based public landing pages, build dynamic registration forms, configure ticket categories with capacity limits, publish shareable event URLs, collect free visitor registrations, and inspect/export participant data. A separate Platform Administrator portal oversees organizations, events, moderation takedowns, and audit logs.

---

## Core Features

- **Organization Workspace:** Sign up, login/logout, tenant-scoped overview dashboard, event lifecycle management (`DRAFT`, `PUBLISHED`, `CANCELLED`, `OPEN`/`CLOSED` registrations), banner/logo uploads (Cloudinary), and ticket category CRUD.
- **Builders:** Section-based Landing Page Builder (`HERO`, `ABOUT`, `SCHEDULE`, `SPEAKERS`, `SPONSORS`, `VENUE`, `FAQ`, `CONTACT`) with allowlisted theme colors/fonts and shared live preview; Dynamic Registration Form Builder (`SHORT_TEXT`, `LONG_TEXT`, `EMAIL`, `PHONE`, `NUMBER`, `DROPDOWN`, `RADIO`, `CHECKBOX`, `DATE`) with field reordering and archival protection.
- **Public Event & Registration Flow:** Public landing page (`/event/[slug]`), free ticket selector + dynamic registration form (`/event/[slug]/register`), concurrency-safe atomic ticket capacity enforcement, collision-safe `EVT-XXXXXXXX` codes, non-PII confirmation lookup (`/event/[slug]/confirmation`), and post-commit confirmation emails via Nodemailer.
- **Participant Management & CSV Export:** Searchable, ticket-filtered, date-filtered, paginated participant directory (`/events/[eventId]/participants`), dynamic answer inspection (`/events/[eventId]/participants/[registrationId]`), and streamed CSV export with spreadsheet formula-injection neutralization (`'`).
- **Platform Administration:** Separate `PlatformAdmin` portal (`/admin/login`, `/admin`, `/admin/organizations*`, `/admin/events*`) with platform aggregates, immediate organization activation/deactivation, non-destructive event takedowns with mandatory reasons, and transactional `AdminAuditLog` records.

---

## Architecture & Tech Stack

Modular monolith organized into `apps/web`, `apps/api`, and `prisma/`:

- **Frontend (`apps/web`):** Next.js `15.5.29` (App Router), React `19.1.0`, TypeScript, Tailwind CSS v4, shadcn/ui component conventions.
- **Backend (`apps/api`):** Node.js, Express `4.22.1`, TypeScript, Zod validation, `bcrypt`, `jsonwebtoken`, `helmet`, `cors`, `express-rate-limit`, `multer`, `cloudinary`, `nodemailer`.
- **Database (`prisma/`):** PostgreSQL on Neon with Prisma ORM `6.19.3` (`url` pooled + `directUrl` migrations).

---

## Prerequisites

- Node.js `>= 20` (verified with Node `v24.19.0`)
- npm `>= 10`
- A Neon PostgreSQL database (pooled `DATABASE_URL` + direct `DIRECT_URL`)

---

## Local Installation & Startup

1. **Install dependencies:**
   ```bash
   npm install
   ```
2. **Configure environment variables:**
   Copy `.env.example` to `.env` and fill in your values (never commit `.env`).
3. **Generate Prisma client and apply migrations:**
   ```bash
   npm run db:generate
   npx prisma migrate deploy --schema=prisma/schema.prisma
   ```
4. **Seed the initial Platform Administrator (idempotent):**
   ```bash
   npm run db:seed
   ```
   Reads `ADMIN_EMAIL` and `ADMIN_PASSWORD` from `.env` and creates/updates the active `PlatformAdmin` record safely on repeated runs.
5. **Start both servers in development:**
   ```bash
   npm run dev
   ```
   - Frontend: `http://localhost:3000`
   - Backend API: `http://localhost:4000` (`GET /api/v1/health`)

Or build and start production artifacts locally:
```bash
npm run build
npm run start --workspace=apps/api
npm run start --workspace=apps/web
```

---

## Environment Variable Reference (`.env.example`)

| Variable | Scope | Purpose |
| :--- | :--- | :--- |
| `NODE_ENV` | API | `development`, `test`, or `production` (`trust proxy` + `Secure` cookies in production). |
| `PORT` | API | Express listening port (default `4000`). |
| `WEB_ORIGIN` | API | Allowed frontend origin for CORS and CSRF `Origin`/`Referer` checks (e.g. `http://localhost:3000`). |
| `API_BASE_URL` | API | Public base URL of the Express API. |
| `DATABASE_URL` | API / Prisma | Pooled PostgreSQL connection string (Neon `-pooler`). |
| `DIRECT_URL` | Prisma | Direct unpooled PostgreSQL connection string for migrations. |
| `JWT_SECRET` | API | Strong secret (`>= 16` chars, high-entropy random in production) for HS256 JWT signing. |
| `JWT_EXPIRES_IN` | API | JWT expiry duration (e.g. `7d`, `1h`). |
| `COOKIE_NAME` | API | Auth cookie name (default `adon_session`). |
| `COOKIE_DOMAIN` | API | Optional cookie domain attribute. |
| `COOKIE_SAME_SITE` | API | `lax` (default for local/same-site) or `none` (required for split-domain HTTPS hosting such as Vercel + Render). |
| `BCRYPT_ROUNDS` | API / Seed | Password hashing cost factor (`10..15`, default `12`). |
| `ADMIN_EMAIL` | Seed | Bootstrap administrator email used by `npm run db:seed`. |
| `ADMIN_PASSWORD` | Seed | Bootstrap administrator password (`>= 8` chars) used by `npm run db:seed`. |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASSWORD`, `EMAIL_FROM` | API | Optional Nodemailer SMTP configuration for confirmation emails. |
| `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET` | API | Optional server-side Cloudinary credentials for event banner/logo uploads. |
| `NEXT_PUBLIC_API_BASE_URL` | Web (public) | Browser-facing API base URL compiled into the Next.js frontend. |

---

## Login Instructions (Local Verification)

- **Organizations:** Register at `/register` or sign in at `/login`, then manage events at `/dashboard` and `/events`.
- **Platform Administrator:** Sign in separately at `/admin/login` using the `ADMIN_EMAIL` and `ADMIN_PASSWORD` configured when running `npm run db:seed`. Public admin self-registration is intentionally disabled.

---

## API Overview

Base prefix: `/api/v1` (see [docs/API_CONTRACT.md](docs/API_CONTRACT.md) for complete request/response schemas):

- **Health:** `GET /api/v1/health`
- **Auth:** `/api/v1/auth/organization/{register,login,logout,me}`, `/api/v1/auth/admin/{login,logout,me}`
- **Dashboard:** `GET /api/v1/dashboard/overview`
- **Events & Builders:** `/api/v1/events`, `/events/:eventId/{publish,unpublish,close-registration,reopen-registration,cancel}`, `/events/:eventId/assets/:assetType`, `/events/:eventId/tickets`, `/events/:eventId/landing-page`, `/events/:eventId/registration-form`
- **Participants & CSV:** `/api/v1/events/:eventId/registrations`, `/events/:eventId/registrations/:registrationId`, `/events/:eventId/registrations/export`
- **Public Visitor:** `/api/v1/public/events/:slug`, `POST /api/v1/public/events/:slug/registrations`, `GET /api/v1/public/events/:slug/registrations/:registrationCode`
- **Platform Admin:** `/api/v1/admin/overview`, `/api/v1/admin/organizations*`, `/api/v1/admin/events*`, `/api/v1/admin/audit-logs`

---

## Security & Tenant Isolation

- **Separate Identity Scopes:** Organization JWTs (`purpose: "organization"`, `aud: "organization"`) and Platform Admin JWTs (`purpose: "platform-admin"`, `aud: "platform-admin"`) are strictly isolated (`403 FORBIDDEN_PRINCIPAL` across boundaries) and stored in `HttpOnly`, `Path=/api/v1` cookies—never `localStorage` or `sessionStorage`.
- **Server-Derived Ownership:** Every organization route extracts `organizationId` solely from `req.organization.organizationId` and scopes Prisma queries accordingly; client-supplied `organizationId` or status overrides are rejected.
- **CSRF & Rate Limiting:** Mutating requests validate `Origin`/`Referer` (plus `Sec-Fetch-Site` in same-site mode); auth and public registration endpoints enforce Express rate limits.
- **CSV & XSS Safety:** CSV cells neutralize leading `=`, `+`, `-`, `@`, tab, and carriage return characters (`'`); landing page sections render via structured React JSX without `dangerouslySetInnerHTML`, and email HTML escapes user values.
- **Atomic Seat Reservation:** Public registrations lock the `Event` row (`FOR UPDATE`), execute `UPDATE "TicketCategory" SET "registeredCount" = "registeredCount" + 1 WHERE "registeredCount" < "capacity"`, and retry `EVT-XXXXXXXX` code `P2002` collisions across fresh transactions.

---

## Verification Commands

- `npm run db:validate` — Validate Prisma schema
- `npm run db:generate` — Generate Prisma Client
- `npx prisma migrate status --schema=prisma/schema.prisma` — Verify migration state on Neon
- `npm run typecheck` — TypeScript verification across `apps/api` and `apps/web`
- `npm run lint` — Next.js ESLint check
- `npm run build` — Build Express API (`tsc`) and Next.js Web (`next build`)
- `npm run test` — Run all Vitest unit + Neon integration test suites (`apps/api` & `apps/web`)

---

## Deployment, Demo & Reference Docs

- [API Contract](docs/API_CONTRACT.md)
- [Database ERD](docs/ERD.md)
- [Decision Log](docs/DECISION_LOG.md)
- [Implementation Status](docs/IMPLEMENTATION_STATUS.md)
- [Deployment Runbook (Vercel + Render + Neon)](docs/DEPLOYMENT.md)
- [Demo Script & Submission Checklist](docs/DEMO_AND_SUBMISSION.md)

---

## Known Limitations & Pending External Configuration

- **Cloudinary credentials unset in local `.env`:** Server-side MIME/signature/size guards and `503 CLOUDINARY_UNCONFIGURED` handling are tested locally, while live upload/replacement/deletion against Cloudinary awaits real credentials.
- **SMTP credentials unset in local `.env`:** Post-commit email non-rollback and `emailDeliveryStatus: "FAILED"` reporting are tested against Vitest mocks and unconfigured local runtime; live email delivery awaits real SMTP credentials.
- **Cloud hosting (Vercel / Render):** Production deployment instructions and cross-origin cookie/proxy configurations are ready, pending external provider credentials/deployment triggers.
- **Deferred Bonus Features:** Payment gateway (all registrations are free), QR/PDF ticket downloads, drag-and-drop section/field reordering, extra landing page templates, analytics charts, and file-upload form fields.
