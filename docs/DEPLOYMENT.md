# Deployment Runbook (Vercel + Render + Neon)

This repository deploys cleanly as a two-service modular monolith backed by managed Neon PostgreSQL, Cloudinary, and SMTP.

> **Status:** Production cloud deployment has not been executed from this environment because external hosting credentials (Vercel, Render, live Cloudinary, live SMTP) are not present here. All build artifacts, database migrations, proxy settings, and cross-origin cookie/CSRF controls have been prepared and locally verified.

---

## 1. Neon PostgreSQL (Database & Migrations)

1. Provision a Neon PostgreSQL database and copy:
   - Pooled connection string (`-pooler`) -> `DATABASE_URL`
   - Direct connection string (non-pooler) -> `DIRECT_URL`
2. Apply migrations safely (never use `prisma migrate reset` or `prisma db push --force-reset` against production):
   ```bash
   npx prisma migrate deploy --schema=prisma/schema.prisma
   ```
3. Bootstrap the Platform Administrator account once:
   ```bash
   npm run db:seed
   ```

---

## 2. Express API Service on Render

- **Service Type:** Web Service (Node.js)
- **Root Directory:** `.` (repository root)
- **Build Command:**
  ```bash
  npm install && npm run db:generate && npm run build:api
  ```
- **Start Command:**
  ```bash
  npx prisma migrate deploy --schema=prisma/schema.prisma && npm run start --workspace=apps/api
  ```
  *(Or run `prisma migrate deploy` as a Render pre-deploy hook / release job so migrations finish before traffic shifts.)*
- **Health Check Path:** `/api/v1/health`

### Required Render Environment Variables

| Variable | Example Production Value | Notes |
| :--- | :--- | :--- |
| `NODE_ENV` | `production` | Enables `app.set('trust proxy', 1)` and `Secure` cookies. |
| `PORT` | `10000` (Render default) | Render injects `PORT` automatically. |
| `WEB_ORIGIN` | `https://your-app.vercel.app` | Exact HTTPS frontend origin; no trailing slash. |
| `API_BASE_URL` | `https://your-api.onrender.com` | Exact HTTPS API URL. |
| `DATABASE_URL` | `postgresql://...-pooler...sslmode=require` | Neon pooled URL. |
| `DIRECT_URL` | `postgresql://...sslmode=require` | Neon direct URL for `prisma migrate deploy`. |
| `JWT_SECRET` | `64+ char cryptographically random hex/base64` | Never reuse dev secrets. |
| `JWT_EXPIRES_IN` | `7d` | Explicit access token expiry. |
| `COOKIE_NAME` | `adon_session` | Session cookie identifier. |
| `COOKIE_SAME_SITE` | `none` | **Required** when frontend (`*.vercel.app`) and API (`*.onrender.com`) use different root domains over HTTPS; use `lax` if hosting both under one custom parent domain. |
| `COOKIE_DOMAIN` | *(leave empty unless custom parent domain)* | Set `.yourdomain.com` only if both apps share `yourdomain.com`. |
| `BCRYPT_ROUNDS` | `12` | Password cost factor. |
| `ADMIN_EMAIL` | `admin@yourdomain.com` | Used only by `npm run db:seed`. |
| `ADMIN_PASSWORD` | `strong-unique-admin-password` | Never committed or sent to browser. |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASSWORD`, `EMAIL_FROM` | Provider SMTP credentials | Required for live confirmation email delivery (`SENT`). |
| `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET` | Cloudinary secrets | Required for live banner/logo uploads; kept strictly server-side. |

---

## 3. Next.js Frontend on Vercel

- **Framework Preset:** Next.js
- **Root Directory:** `apps/web` (or repo root with `npm run build:web`; recommended **Root Directory:** `.` or `apps/web` with workspace install cleanly: if `Root Directory = .`, set **Build Command** `npm run build:web` and **Output Directory** `apps/web/.next`).
- **Install Command:** `npm install`

### Required Vercel Environment Variables

| Variable | Example Production Value | Notes |
| :--- | :--- | :--- |
| `NEXT_PUBLIC_API_BASE_URL` | `https://your-api.onrender.com` | Public API URL (no trailing slash). Must NOT include any server-only secrets (`JWT_SECRET`, `DATABASE_URL`, `CLOUDINARY_API_SECRET`, `SMTP_PASSWORD`). |

---

## 4. Post-Deployment Smoke Verification Checklist

1. `GET https://your-api.onrender.com/api/v1/health` returns `{ database: { connected: true } }`.
2. Register an organization at `https://your-app.vercel.app/register` -> confirm `Set-Cookie` contains `HttpOnly; Secure; Path=/api/v1` and `/dashboard` loads properly.
3. Upload a banner/logo (requires live Cloudinary config) -> confirm image persists and displays on `/event/[slug]`.
4. Submit a public registration -> verify confirmation code page loads and confirmation email arrives at visitor inbox (requires live SMTP config).
5. Sign in at `https://your-app.vercel.app/admin/login` and verify `/admin` metrics, org status toggle, event takedown, and audit logs persist.
