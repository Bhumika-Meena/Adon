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
- **Response (`200 OK`):**
```json
{
  "success": true,
  "data": {
    "status": "ok",
    "service": "event-platform-api",
    "environment": "development",
    "timestamp": "2026-12-09T00:00:00.000Z",
    "database": {
      "status": "connected",
      "connected": true
    }
  }
}
```

## Authentication (Phase 1)

All auth endpoints issue/clear an `HttpOnly`, `SameSite=Lax`, `Path=/api/v1` cookie (`COOKIE_NAME`, `Secure=true` in production). State-changing requests (`POST`/`PUT`/`PATCH`/`DELETE`) enforce CSRF validation via `Origin`/`Referer` and `Sec-Fetch-Site`.

### Organization Authentication

#### `POST /api/v1/auth/organization/register`
- **Access:** Public (rate-limited)
- **Body:** `{ "name": string, "email": string, "phone": string, "password": string, "description"?: string, "logoUrl"?: string }`
- **Success (`201 Created`):** `{ "success": true, "data": { "organization": { "id", "name", "email", "phone", "description", "logoUrl", "status", "createdAt", "updatedAt" } } }` + sets `HttpOnly` JWT cookie (`purpose: "organization"`).
- **Errors:** `400 VALIDATION_ERROR`, `409 EMAIL_ALREADY_EXISTS`, `429 RATE_LIMIT_EXCEEDED`.

#### `POST /api/v1/auth/organization/login`
- **Access:** Public (rate-limited)
- **Body:** `{ "email": string, "password": string }`
- **Success (`200 OK`):** `{ "success": true, "data": { "organization": { ... } } }` + sets `HttpOnly` JWT cookie (`purpose: "organization"`).
- **Errors:** `400 VALIDATION_ERROR`, `401 INVALID_CREDENTIALS`, `403 ORGANIZATION_INACTIVE`, `429 RATE_LIMIT_EXCEEDED`.

#### `POST /api/v1/auth/organization/logout`
- **Access:** CSRF-protected cookie clear
- **Success (`200 OK`):** `{ "success": true, "data": { "message": "Logged out successfully." } }` + clears session cookie.

#### `GET /api/v1/auth/organization/me`
- **Access:** Organization JWT only (`purpose: "organization"`, `ACTIVE` status)
- **Success (`200 OK`):** `{ "success": true, "data": { "organization": { "type": "organization", "organizationId", "name", "email", "phone", "description", "logoUrl", "status", "createdAt" } } }`
- **Errors:** `401 UNAUTHENTICATED` / `INVALID_TOKEN`, `403 FORBIDDEN_PRINCIPAL` (e.g., admin token), `403 ORGANIZATION_INACTIVE`.

### Platform Administrator Authentication

> No public administrator registration endpoint exists. Administrators are provisioned exclusively via `prisma/seed.ts`.

#### `POST /api/v1/auth/admin/login`
- **Access:** Public (rate-limited)
- **Body:** `{ "email": string, "password": string }`
- **Success (`200 OK`):** `{ "success": true, "data": { "admin": { "id", "name", "email", "isActive", "createdAt", "updatedAt" } } }` + sets `HttpOnly` JWT cookie (`purpose: "platform-admin"`).
- **Errors:** `400 VALIDATION_ERROR`, `401 INVALID_CREDENTIALS`, `403 ADMIN_INACTIVE`, `429 RATE_LIMIT_EXCEEDED`.

#### `POST /api/v1/auth/admin/logout`
- **Access:** CSRF-protected cookie clear
- **Success (`200 OK`):** `{ "success": true, "data": { "message": "Logged out successfully." } }` + clears session cookie.

#### `GET /api/v1/auth/admin/me`
- **Access:** PlatformAdmin JWT only (`purpose: "platform-admin"`, `isActive: true`)
- **Success (`200 OK`):** `{ "success": true, "data": { "admin": { "type": "platform-admin", "adminId", "name", "email", "isActive", "createdAt" } } }`
- **Errors:** `401 UNAUTHENTICATED` / `INVALID_TOKEN`, `403 FORBIDDEN_PRINCIPAL` (e.g., organization token), `403 ADMIN_INACTIVE`.
