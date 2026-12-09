# Event Management & Registration Platform

Multi-tenant event management and registration platform where organizations sign up, create events, build custom public landing pages, configure dynamic registration forms and free ticket categories, publish shareable event URLs, collect registrations, and manage participants from a dashboard, alongside a separate platform administrator portal.

## Tech Stack & Rationale

- **Frontend:** Next.js `15.5.29` (App Router) + React `19.1.0` + TypeScript + Tailwind CSS v4 + shadcn/ui conventions — type-safe routing/UI and fast, consistent component primitives.
- **Backend:** Node.js + Express `4.22.1` + TypeScript — modular monolith REST API with explicit server-side tenant isolation and clear separation from the presentation layer.
- **Database & ORM:** Neon PostgreSQL + Prisma `6.19.3` — relational integrity for organizations, events, ticket capacities, and registrations, with selective JSONB for flexible page sections and dynamic form schemas.
- **Validation & Security:** Zod (request/env/schema validation), `bcrypt` password hashing, `jsonwebtoken` HS256 JWTs delivered in `HttpOnly`, `SameSite=Lax`, `Path=/api/v1` cookies (`Secure=true` in production), `Origin`/`Referer` + `Sec-Fetch-Site` CSRF validation, and `express-rate-limit` on auth endpoints.
- **Media & Integrations:** Cloudinary (`cloudinary` + `multer` memory storage with MIME & magic-byte validation, max 5 MB) for event banner/logo uploads; Nodemailer (SMTP confirmation emails) in Phase 4.

## Local Setup

1. Copy `.env.example` to `.env` and fill in your credentials (`DATABASE_URL`, `DIRECT_URL`, `JWT_SECRET`, `ADMIN_EMAIL`, `ADMIN_PASSWORD`, and `CLOUDINARY_CLOUD_NAME` / `CLOUDINARY_API_KEY` / `CLOUDINARY_API_SECRET` for live image uploads).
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
     - Organization Event Management: `/dashboard`, `/events`, `/events/new`, `/events/[eventId]`, `/events/[eventId]/edit`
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

**Phase 2: Event Management** is implemented on branch `phase-2/event-management`:
- Completed: Tenant-scoped organization dashboard overview, Event CRUD, collision-safe slug generation, server-mediated Cloudinary upload boundary (MIME/magic-byte/5 MB validation + asset replacement/removal), transactional Ticket Categories CRUD, event publish/unpublish/close/reopen/cancel lifecycle + public visibility guard, and full frontend management UI.
- Note on Cloudinary: Live Cloudinary upload execution requires setting `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, and `CLOUDINARY_API_SECRET` in `.env` (unconfigured requests return `503 CLOUDINARY_UNCONFIGURED`).
- Deferred to Phase 3+: Landing page builder, dynamic registration form builder, public `/event/[slug]` registration flow + Nodemailer emails, participant table/CSV export, and full Platform Admin management tools.
