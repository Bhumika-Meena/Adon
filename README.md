# Event Management & Registration Platform

Multi-tenant event management and registration platform where organizations sign up, create events, build custom public landing pages, configure dynamic registration forms and free ticket categories, publish shareable event URLs, collect registrations, and manage participants from a dashboard, alongside a separate platform administrator portal.

## Tech Stack & Rationale

- **Frontend:** Next.js (App Router) + TypeScript + Tailwind CSS + shadcn/ui — type-safe routing/UI and fast, consistent component primitives.
- **Backend:** Node.js + Express + TypeScript — modular monolith REST API with explicit server-side tenant isolation and clear separation from the presentation layer.
- **Database & ORM:** Neon PostgreSQL + Prisma — relational integrity for organizations, events, ticket capacities, and registrations, with selective JSONB for flexible page sections and dynamic form schemas.
- **Validation & Security:** Zod (request/env/schema validation), bcrypt + JWT in `HttpOnly` cookies (added in Phase 1).
- **Integrations:** Nodemailer (SMTP confirmation emails) and Cloudinary (image uploads), configured in later phases.

## Local Setup (Phase 0 Baseline)

1. Copy `.env.example` to `.env` and fill in your credentials (especially `DATABASE_URL` and `DIRECT_URL` for Neon PostgreSQL once provisioned).
2. Install dependencies:
   ```bash
   npm install
   ```
3. Generate Prisma client:
   ```bash
   npm run db:generate
   ```
4. Start development servers:
   ```bash
   npm run dev
   ```
   - Web: `http://localhost:3000`
   - API: `http://localhost:4000`
   - Health check: `GET http://localhost:4000/api/v1/health`

## Documentation

- [Decision Log](docs/DECISION_LOG.md)
- [Implementation Status](docs/IMPLEMENTATION_STATUS.md)
- [API Contract](docs/API_CONTRACT.md)
- [Database ERD](docs/ERD.md)

## Status

**Phase 0: Project Foundation** structural baseline is implemented on branch `phase-0/project-foundation` (API health route, Next.js foundation shell, Zod env validation, Prisma `6.19.3` baseline). Live Neon PostgreSQL connectivity verification is pending `DATABASE_URL` and `DIRECT_URL` in `.env` (`npm run db:validate` safely uses a local placeholder URL only during schema syntax validation when `.env` values are empty, without modifying `.env` or claiming live DB connectivity). See `docs/IMPLEMENTATION_STATUS.md` for module status and Phase 1+ roadmap.
