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
- `GET /api/v1/public/events/:slug` (`200 OK` | `404 EVENT_NOT_FOUND`) — public read-only visibility lookup; resolves **only** `PUBLISHED`, non-taken-down, non-deleted events belonging to `ACTIVE` organizations, including visible `landingPage.sections` (`isVisible: true`, ordered by `position`), active `registrationFields`, and active `ticketCategories`.

## Landing Page & Dynamic Form Builders (Phase 3)

### Landing Page Builder
- `GET /api/v1/events/:eventId/landing-page` (`200 OK`) — returns saved `LandingPage` + ordered `PageSection[]`, or a synthesized non-persisted draft from event metadata when none is saved yet.
- `PUT /api/v1/events/:eventId/landing-page` (`200 OK`) — validates `templateKey` (`classic` | `modern`), allowlisted `theme` (`primaryColor`, `fontFamily`, `appearance`), and typed `sections` (`HERO`, `ABOUT`, `SCHEDULE`, `SPEAKERS`, `SPONSORS`, `VENUE`, `FAQ`, `CONTACT`) without arbitrary scripts/HTML, normalizing `position` `0..n-1` transactionally.

### Dynamic Registration Form Builder
- `GET /api/v1/events/:eventId/registration-form` (`200 OK`) — returns active `RegistrationField[]` ordered by `position`.
- `PUT /api/v1/events/:eventId/registration-form` (`200 OK`) — validates unique lowercase `key`s, supported types (`SHORT_TEXT`, `LONG_TEXT`, `EMAIL`, `PHONE`, `NUMBER`, `DROPDOWN`, `RADIO`, `CHECKBOX`, `DATE`), and unique non-empty options for choice fields; soft-archives (`isActive: false`) removed fields that have existing `RegistrationAnswer` rows and rejects incompatible type changes (`409 FIELD_TYPE_LOCKED`).
