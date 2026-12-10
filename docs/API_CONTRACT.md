# API Contract

Base prefix: `/api/v1`

## Response Conventions (§10.1)

Success:
```json
{
  "success": true,
  "data": {}
}
```

Failure:
```json
{
  "success": false,
  "error": {
    "code": "ERROR_CODE",
    "message": "Human-readable message",
    "details": []
  }
}
```

## Health

### `GET /api/v1/health`
- **Access:** Public
- **Purpose:** Verify API process health and distinguish database connectivity state (`connected`, `unconfigured`, or `error`).

## Authentication (Phase 1)

All auth endpoints issue/clear an `HttpOnly`, `SameSite=Lax`, `Path=/api/v1` cookie (`COOKIE_NAME`, `Secure=true` in production). State-changing requests (`POST`/`PUT`/`PATCH`/`DELETE`) enforce CSRF validation via `Origin`/`Referer` and `Sec-Fetch-Site`.

- `POST /api/v1/auth/organization/register` (`201`)
- `POST /api/v1/auth/organization/login` (`200`)
- `POST /api/v1/auth/organization/logout` (`200`)
- `GET /api/v1/auth/organization/me` (`200`)
- `POST /api/v1/auth/admin/login` (`200`) — no public admin signup exists
- `POST /api/v1/auth/admin/logout` (`200`)
- `GET /api/v1/auth/admin/me` (`200`)

## Organization Dashboard (Phase 2)

### `GET /api/v1/dashboard/overview`
- **Access:** Organization JWT only (`ACTIVE` status)
- **Response (`200 OK`):** Tenant-scoped `counts` (`totalEvents`, `publishedEvents`, `upcomingEvents`, `pastEvents`, `totalRegistrations`), `upcomingEvents` (up to 5), `pastEvents` (up to 5), and `recentRegistrations` (up to 10).

## Event Management (Phase 2)

All `/api/v1/events*` routes require an authenticated `ACTIVE` organization principal and derive `organizationId` exclusively from the verified token. Cross-tenant or missing event IDs return `404 EVENT_NOT_FOUND`.

### `GET /api/v1/events`
- **Query:** `?status=DRAFT|PUBLISHED|CANCELLED|ARCHIVED&timeframe=all|upcoming|past&search=...`
- **Response (`200 OK`):** `{ "events": EventSummary[] }`

### `POST /api/v1/events`
- **Body:** `{ "title", "description", "category", "mode": "ONLINE"|"OFFLINE"|"HYBRID", "venue"?, "startAt", "endAt", "timezone", "organizerName", "contactEmail", "contactPhone"?, "maxRegistrations"? }`
- **Rules:** `endAt > startAt`, valid IANA timezone, `venue` required when `mode` is `OFFLINE` or `HYBRID`, unique slug auto-generated with collision suffixes.
- **Response (`201 Created`):** `{ "event": EventSummary }`

### `GET /api/v1/events/:eventId`
- **Response (`200 OK`):** `{ "event": EventDetail }` (includes `ticketCategories` with server-computed `remainingSeats`).

### `PATCH /api/v1/events/:eventId`
- **Body:** Partial update fields; merged date/mode/venue invariants validated; `maxRegistrations` cannot drop below existing registrations (`409 CAPACITY_BELOW_REGISTRATIONS`). Slug is preserved.
- **Response (`200 OK`):** `{ "event": EventSummary }`

### `DELETE /api/v1/events/:eventId`
- **Rules:** Blocks deletion with `409 EVENT_HAS_REGISTRATIONS` when participant registrations exist.
- **Response (`200 OK`):** `{ "id": string, "deleted": true }`

### Event Media Assets (Cloudinary)
- `POST /api/v1/events/:eventId/assets/:assetType` (`assetType`: `banner` | `logo`, multipart field `file`)
  - Validates `image/jpeg`, `image/png`, `image/webp` MIME + magic-byte signatures, max 5 MB (`400 INVALID_FILE_TYPE`, `413 FILE_TOO_LARGE`).
  - Returns `503 CLOUDINARY_UNCONFIGURED` when server Cloudinary credentials are not set.
  - Persists `secureUrl` + `publicId` and deletes replaced asset from Cloudinary.
- `DELETE /api/v1/events/:eventId/assets/:assetType` — clears URL/publicId and destroys remote asset if configured.

### Ticket Categories
- `GET /api/v1/events/:eventId/tickets` (`200 OK`) — list categories with server-computed `remainingSeats`.
- `POST /api/v1/events/:eventId/tickets` (`201 Created`) — `{ "name", "description"?, "capacity" (>= 1), "registrationStartAt"?, "registrationEndAt"?, "isActive"? }`. Duplicate names return `409 TICKET_NAME_EXISTS`.
- `PATCH /api/v1/events/:eventId/tickets/:ticketId` (`200 OK`) — transactional update; rejects reducing `capacity` below `registeredCount` (`409 CAPACITY_BELOW_REGISTRATIONS`) or invalid registration windows.
- `DELETE /api/v1/events/:eventId/tickets/:ticketId` (`200 OK`) — transactional delete; blocks deletion when `registeredCount > 0` or registrations exist (`409 TICKET_HAS_REGISTRATIONS`).

### Event Lifecycle & Public Visibility
- `POST /api/v1/events/:eventId/publish` (`200 OK`) — optional `{ "slug"?: string }`; validates non-cancelled/non-taken-down state, future `endAt > startAt`, and venue rules; preserves existing slug unless explicitly changed.
- `POST /api/v1/events/:eventId/unpublish` (`200 OK`) — moves `PUBLISHED` -> `DRAFT`, preserving slug and registrations.
- `POST /api/v1/events/:eventId/close-registration` (`200 OK`) — sets `registrationStatus: "CLOSED"`.
- `POST /api/v1/events/:eventId/reopen-registration` (`200 OK`) — sets `registrationStatus: "OPEN"` (blocked if cancelled/archived/taken down).
- `POST /api/v1/events/:eventId/cancel` (`200 OK`) — sets `status: "CANCELLED"` and `registrationStatus: "CLOSED"`, preserving registration history.
## Public Event & Registration (Phase 4)

### `GET /api/v1/public/events/:slug`
- **Access:** Public
- **Visibility rules:** Resolves **only** `PUBLISHED`, non-taken-down, non-deleted events belonging to `ACTIVE` organizations; returns `404 EVENT_NOT_FOUND` otherwise.
- **Response (`200 OK`):** Public event metadata, `organization` (`name`, `logoUrl` only — no private IDs), server-calculated `eventRemainingSeats`, overall `registrationState` (`OPEN` | `CLOSED` | `SOLD_OUT` | `NOT_YET_OPEN` | `EXPIRED` | `NO_TICKETS`), visible `landingPage.sections`, active `registrationFields`, and active `ticketCategories` with server-computed `remainingSeats` and `availabilityState` (raw `capacity`/`registeredCount` omitted).

### `POST /api/v1/public/events/:slug/registrations`
- **Access:** Public (rate-limited: 40 req / 15 min per IP)
- **Body:** `{ "ticketCategoryId": uuid, "participantName"?: string, "participantEmail"?: string, "participantPhone"?: string, "answers": Record<string, string | string[]> }` (strict; server-owned fields such as `registrationCode`, `organizationId`, `status` are rejected).
- **Validation & Transaction:**
  - Derives active form schema and ticket rules exclusively from PostgreSQL.
  - Rejects unknown/inactive keys, missing required fields, bad email/phone/number/date formats, and out-of-range choice options (`400 VALIDATION_ERROR`).
  - Checks event lifecycle, `registrationStatus === 'OPEN'`, event dates, and ticket registration windows (`404` / `409`).
  - Locks `Event` row (`FOR UPDATE`), enforces per-event active duplicate-email policy (`409 DUPLICATE_REGISTRATION`) and `maxRegistrations` cap (`409 EVENT_SOLD_OUT`), and executes atomic conditional `UPDATE "TicketCategory" SET "registeredCount" = "registeredCount" + 1 WHERE "registeredCount" < "capacity"` (`409 TICKET_SOLD_OUT` if exhausted).
  - Persists `Registration` (with unique `EVT-XXXXXXXX` code, bounded retry on `P2002`) + `RegistrationAnswer` rows in the same transaction.
  - Sends Nodemailer confirmation email strictly post-commit (`emailDeliveryStatus`: `'SENT'` or `'FAILED'`; email outage never rolls back registration).
- **Response (`201 Created`):** `{ "confirmation": { "registrationCode", "status", "emailDeliveryStatus", "registeredAt", "ticket": { "name" }, "event": { ... } } }`

### `GET /api/v1/public/events/:slug/registrations/:registrationCode`
- **Access:** Public (rate-limited: 60 req / 15 min per IP)
- **Purpose:** Safe confirmation lookup scoped to both `slug` and uppercase `registrationCode`.
- **Response (`200 OK` | `404 REGISTRATION_NOT_FOUND`):** Strict allowlist (`registrationCode`, `status`, `emailDeliveryStatus`, `registeredAt`, `ticket: { name }`, `event` public summary); omits participant email/phone/answers to prevent enumeration leaks.

## Landing Page & Dynamic Form Builders (Phase 3)

### Landing Page Builder
- `GET /api/v1/events/:eventId/landing-page` (`200 OK`) — returns saved `LandingPage` + ordered `PageSection[]`, or a synthesized non-persisted draft from event metadata when none is saved yet.
- `PUT /api/v1/events/:eventId/landing-page` (`200 OK`) — validates `templateKey` (`classic` | `modern`), allowlisted `theme` (`primaryColor`, `fontFamily`, `appearance`), and typed `sections` (`HERO`, `ABOUT`, `SCHEDULE`, `SPEAKERS`, `SPONSORS`, `VENUE`, `FAQ`, `CONTACT`) without arbitrary scripts/HTML, normalizing `position` `0..n-1` transactionally.

### Dynamic Registration Form Builder
- `GET /api/v1/events/:eventId/registration-form` (`200 OK`) — returns active `RegistrationField[]` ordered by `position`.
- `PUT /api/v1/events/:eventId/registration-form` (`200 OK`) — validates unique lowercase `key`s, supported types (`SHORT_TEXT`, `LONG_TEXT`, `EMAIL`, `PHONE`, `NUMBER`, `DROPDOWN`, `RADIO`, `CHECKBOX`, `DATE`), and unique non-empty options for choice fields; soft-archives (`isActive: false`) removed fields that have existing `RegistrationAnswer` rows and rejects incompatible type changes (`409 FIELD_TYPE_LOCKED`).

## Participant Management & CSV Export (Phase 5)

All `/api/v1/events/:eventId/registrations*` endpoints require an authenticated `ACTIVE` organization principal and derive event ownership exclusively from `organizationId` (`404 EVENT_NOT_FOUND` for missing or cross-tenant events).

### `GET /api/v1/events/:eventId/registrations`
- **Query:** `?search=...&ticketCategoryId=<uuid>&dateFrom=<YYYY-MM-DD|ISO>&dateTo=<YYYY-MM-DD|ISO>&page=1&limit=20` (`limit` 1..100, rejects `dateTo < dateFrom` with `400 VALIDATION_ERROR`).
- **Response (`200 OK`):**
  - `event`: `{ id, title, slug, status, registrationStatus }`
  - `participants`: ordered newest first (`createdAt desc, id desc`) with summary fields (`id`, `registrationCode`, `participantName`, `participantEmail`, `participantPhone`, `status`, `emailDeliveryStatus`, `createdAt`, `ticketCategory: { id, name }`). Dynamic answers are omitted from list rows.
  - `pagination`: `{ page, limit, total, totalPages }`
  - `summary`: `{ totalRegistrations, filteredTotal, ticketCounts[] }`

### `GET /api/v1/events/:eventId/registrations/:registrationId`
- **Rules:** Enforces both event ownership and `registration.eventId === event.id` (`404 REGISTRATION_NOT_FOUND` for cross-event IDs).
- **Response (`200 OK`):** Full safe registration summary, `ticketCategory`, and submitted `answers[]` ordered by field `position` with field `label`, `key`, `type`, `isActiveField`, and `value`.

### `GET /api/v1/events/:eventId/registrations/export`
- **Query:** Shares `?search=...&ticketCategoryId=<uuid>&dateFrom=...&dateTo=...` validation and tenant scope with the participant list.
- **Response (`200 OK`, `text/csv; charset=utf-8`):** Streams bounded cursor batches (`500` rows per batch, max `25,000` rows) with `Content-Disposition: attachment; filename="participants-<slug>.csv"`, `Cache-Control: no-store`, RFC-4180 quoting, deterministic dynamic-field columns, and leading-formula neutralization (`'`, matching `/^[\s]*[=+\-@\t\r]/`).

## Platform Administration & Audit Logging (Phase 5)

All `/api/v1/admin/*` endpoints require a verified `PlatformAdmin` cookie (`purpose: "platform-admin"`, `aud: "platform-admin"`, `isActive: true`). Unauthenticated requests return `401`, organization tokens return `403 FORBIDDEN_PRINCIPAL`, and organization endpoints likewise reject admin tokens.

### `GET /api/v1/admin/overview`
- **Response (`200 OK`):** Database aggregate `counts` (`totalOrganizations`, `activeOrganizations`, `inactiveOrganizations`, `totalEvents`, `publishedEvents`, `takenDownEvents`, `totalRegistrations`) and `recentAuditLogs` (up to 10 entries).

### Organization Oversight
- `GET /api/v1/admin/organizations` (`200 OK`) — paginated list (`?search=&status=ACTIVE|INACTIVE&page=1&limit=20`) with `eventsCount`, `registrationsCount`, and strict non-secret projections (`passwordHash` omitted).
- `GET /api/v1/admin/organizations/:organizationId` (`200 OK`) — organization profile, event/registration aggregates, recent organization events, and `AdminAuditLog` entries.
- `PATCH /api/v1/admin/organizations/:organizationId/status` (`200 OK`) — body `{ "status": "ACTIVE" | "INACTIVE", "reason"?: string }`. Rejects redundant transitions (`409 INVALID_STATUS_TRANSITION`). Updates `Organization.status` and inserts `AdminAuditLog` (`ACTIVATE_ORGANIZATION` / `DEACTIVATE_ORGANIZATION`) atomically in a transaction. Deactivation immediately blocks protected organization APIs (`403 ORGANIZATION_INACTIVE`) and hides public events/registrations; reactivation preserves independent event draft/cancelled/taken-down states.

### Platform Event Oversight & Takedown
- `GET /api/v1/admin/events` (`200 OK`) — paginated list (`?search=&status=&organizationId=&takenDown=all|active|only&page=1&limit=20`) with safe organizer summary and registration count.
- `GET /api/v1/admin/events/:eventId` (`200 OK`) — event detail, ticket breakdown, registration count, and event moderation audit history.
- `POST /api/v1/admin/events/:eventId/takedown` (`200 OK`) — body `{ "reason": string (5..500 chars) }`. Rejects already taken-down events with `409 EVENT_ALREADY_TAKEN_DOWN` without creating duplicate audit entries. Transactionally sets `takenDownAt`, `takenDownReason` (preserving all existing registrations) and writes `TAKEDOWN_EVENT` into `AdminAuditLog`.

### Audit Logs
- `GET /api/v1/admin/audit-logs` (`200 OK`) — paginated, read-only `AdminAuditLog` feed (`?action=&targetType=&page=1&limit=20`). Audit records are immutable via API.
