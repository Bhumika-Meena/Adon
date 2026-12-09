# Decision Log

| ID | Decision / Assumption | Rationale | Status |
| :--- | :--- | :--- | :--- |
| D-001 | Neon is the hosted PostgreSQL provider; Prisma (`6.19.3`) is the ORM. | Prisma 6 natively supports `url` (pooled) and `directUrl` (direct migrations) in `schema.prisma` without requiring extra driver adapter boilerplate. | Locked |
| D-002 | Nodemailer is the email library with configurable SMTP (sandbox locally, configurable in production). | Email failure after registration commit must remain non-fatal. | Locked |
| D-003 | Cloudinary is used for organization/event image assets via server-mediated uploads. | Avoids storing binary blobs in PostgreSQL and never exposes `CLOUDINARY_API_SECRET` to the client. | Locked |
| D-004 | Platform Admin (Module 10) is promoted into core implementation scope. | Explicit project scope decision per Master Specification §2 & §20. | Locked |
| D-005 | Admin uses a separate `/admin/login` and `PlatformAdmin` identity; no public admin signup. | Prevents privilege escalation between tenant and platform scopes. | Locked |
| D-006 | JWT authentication delivered via `HttpOnly`, `SameSite=Lax`, `Path=/api/v1` cookies (`COOKIE_NAME`), with distinct `purpose` and `aud` claims (`organization` vs `platform-admin`) and a single explicit `JWT_EXPIRES_IN` access-token lifetime (no refresh flow). | Prevents XSS token theft, restricts cookie transmission strictly to `/api/v1/*` API endpoints, and rejects cross-principal access with `403 FORBIDDEN_PRINCIPAL`. | Locked |
| D-007 | Repository initialized fresh on `main`; phase work proceeds on short-lived phase branches. | Follows §14.1 Git governance. | Locked |
| D-008 | All registrations are free; no payment gateway is implemented. | Assignment requirement. | Locked |
| D-009 | One polished landing page template and up/down section ordering satisfy non-bonus baseline. | Protects 12-hour core delivery focus. | Locked |
| D-010 | Modular monolith (`apps/web` + `apps/api` + `prisma/`) using `npm` (`package-lock.json`). | `pnpm` is unavailable in environment; `npm` provides consistent lockfile and workspace scripts without heavy monorepo tooling. | Locked |
| D-011 | `apps/api` startup and `/api/v1/health` distinguish app readiness from DB connectivity when `DATABASE_URL` is unconfigured. | Allows structural verification independently of DB state. | Locked |
| D-012 | PostgreSQL `CHECK` constraints for non-negative capacity/counts and date windows added directly to initial SQL migration. | Enforces invariants at database level in addition to application validation. | Implemented |
| D-013 | CSRF protection combines `SameSite=Lax` cookies, `Sec-Fetch-Site` check, and `Origin`/`Referer` validation against `WEB_ORIGIN` for state-changing requests. | Protects cookie-authenticated endpoints without requiring custom CSRF token storage. | Implemented |
| D-014 | Deleting an event or ticket category with existing registrations is blocked (`409`); organizers cancel events or deactivate ticket categories instead. | Preserves participant registration history per §7.2 and Phase 2 rules. | Implemented |
| D-015 | Missing Cloudinary credentials fail honestly with `503 CLOUDINARY_UNCONFIGURED`; image MIME allowlist (`jpeg`, `png`, `webp`), magic bytes, and 5 MB limit are enforced server-side. | Prevents fake upload states and rejects spoofed or oversized files before external storage calls. | Implemented |
| D-016 | Phase 2 frontend event routes use `/dashboard`, `/events`, `/events/new`, `/events/[eventId]`, and `/events/[eventId]/edit`. | Matches Phase 2 frontend scope cleanly while keeping shared `OrganizationShell` navigation. | Implemented |
| D-017 | Landing page themes (`primaryColor`, `fontFamily`, `appearance`, `templateKey`) and 8 section schemas use strict server-side Zod allowlists and React JSX escaping; no raw HTML is accepted or rendered. | Prevents XSS/style injection and guarantees builder preview and Phase 4 public page share `EventSectionRenderer`. | Implemented |
| D-018 | Removing a `RegistrationField` with existing `RegistrationAnswer` records soft-archives it (`isActive: false`), and changing its type is blocked (`409 FIELD_TYPE_LOCKED`). | Preserves historical registration answer integrity without violating `RegistrationAnswer` FK restrictions. | Implemented |
| D-019 | No Prisma schema changes were needed in Phase 3; `LandingPage`, `PageSection`, and `RegistrationField` from the initial migration cover all builder requirements. | Avoids unnecessary migrations and preserves existing Neon data. | Implemented |
