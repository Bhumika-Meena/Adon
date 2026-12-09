# Event Management & Registration Platform

Multi-tenant event management and registration platform where organizations sign up, create events, build custom public landing pages, configure dynamic registration forms and free ticket categories, publish shareable event URLs, collect registrations, and manage participants from a dashboard, alongside a separate platform administrator portal.

## Tech Stack & Rationale

- **Frontend:** Next.js `15.5.29` (App Router) + React `19.1.0` + TypeScript + Tailwind CSS v4 + shadcn/ui conventions — type-safe routing/UI and fast, consistent component primitives.
- **Backend:** Node.js + Express `4.22.1` + TypeScript — modular monolith REST API with explicit server-side tenant isolation and clear separation from the presentation layer.
- **Database & ORM:** Neon PostgreSQL + Prisma `6.19.3` — relational integrity for organizations, events, ticket capacities, and registrations, with selective JSONB for flexible page sections and dynamic form schemas.
- **Validation & Security:** Zod (request/env/schema validation), `bcrypt` password hashing, `jsonwebtoken` HS256 JWTs delivered in `HttpOnly`, `SameSite=Lax` cookies (`Secure=true` in production), `Origin`/`Referer` + `Sec-Fetch-Site` CSRF validation, and `express-rate-limit` on auth endpoints.
- **Integrations:** Nodemailer (SMTP confirmation emails) and Cloudinary (image uploads), configured in later phases.

## Local Setup

1. Copy `.env.example` to `.env` and fill in your credentials (`DATABASE_URL`, `DIRECT_URL`, `JWT_SECRET`, `ADMIN_EMAIL`, `ADMIN_PASSWORD`).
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
   - Web: `http://localhost:3000` (`/`, `/register`, `/login`, `/dashboard`, `/admin/login`, `/admin`)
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

**Phase 1: Database & Auth** is implemented on branch `phase-1/database-auth`:
- Completed: Full 10-entity Prisma schema & initial Neon migration (`20261209150916_init`), idempotent `PlatformAdmin` seed, `bcrypt` + JWT `HttpOnly` cookie auth with `organization` vs `platform-admin` token-purpose enforcement, CSRF + rate-limit protections, organization/admin auth APIs, automated unit/integration tests, and `/register`, `/login`, `/admin/login`, `/dashboard`, and `/admin` UI pages.
- Deferred to Phase 2+: Organization dashboard metrics, Event CRUD, Cloudinary uploads, Landing Page Builder, Dynamic Registration Form Builder, Ticket Categories, Public Registration, Participant Export, and full Admin management views.
