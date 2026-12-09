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

## Phase 0 Endpoints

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
      "status": "unconfigured",
      "connected": false,
      "message": "DATABASE_URL is not configured yet."
    }
  }
}
```
*(Full domain routes for Auth, Dashboard, Events, Builders, Public Registration, Participants, and Admin will be documented as implemented in Phases 1–5.)*
