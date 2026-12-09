# BDM Lead Tracker

A lightweight, mobile-first web application built for Business Development Managers (BDMs) and small sales teams to track daily cold calls, emails, WhatsApp outreach, meetings, follow-ups, and team tasks.

## Key Features

- **Excel-like Editable Leads Grid (Desktop):** Virtualized table powered by `@tanstack/react-table` and `@tanstack/react-virtual` with sticky headers/columns, inline cell editing, keyboard navigation, server-side search/filtering/sorting, and infinite pagination.
- **Mobile-First Card Layout & PWA:** Dedicated card UI below `768px` (`375px`-tested), bottom navigation bar, floating quick-add button, bottom-sheet detail drawer, offline fallback (`/offline`), and installable PWA via `@serwist/next`.
- **Today Focus Workspace (`/today`):** Action queue grouped into **Overdue** and **Due Today** follow-ups with quick filters (**All** / **Mine**) and one-tap Call, WhatsApp (`wa.me`), Email, and Touchpoint logging.
- **Automated Follow-up & Cold Cadence Rules:**
  - Postgres RPCs (`log_touchpoint`, `set_next_followup`, `find_duplicates`, `lead_status_history`, `team_overview`) enforce business rules in the database.
  - Failed cold attempts increment the attempt counter and automatically advance the next follow-up date using admin-configurable `cold_gap_days` and `cold_max_attempts` (with `suggest_close` prompt when max attempts are reached).
  - Moving a lead to a closed status cancels pending follow-ups automatically via database triggers.
- **Duplicate Detection & Phone Normalization:** Normalizes phone numbers (`libphonenumber-js`, default `IN`) and checks `find_duplicates` before creating leads, allowing you to open the existing record or proceed intentionally.
- **Tasks & Alerts:** Internal task board/list (`/tasks`) with lead linking, in-app notification inbox (`/notifications`), Web Push notifications (`web-push` + VAPID), and daily `pg_cron` dispatch at `09:00` / `09:05 IST` (`Asia/Kolkata`).
- **Realtime Collaboration:** Live Supabase Realtime subscriptions across leads, follow-ups, businesses, contacts, tasks, and notifications while protecting cells currently being edited from remote overwrites.
- **Role-Based Admin Console (`/admin`):** Invite/deactivate users, manage roles (`admin`, `user`), customize dropdown options and cadence settings, inspect `audit_log` activity, view team metrics, and restore or permanently delete soft-deleted leads.
- **Database-Enforced Security:** Row-Level Security (RLS) enabled on every table, public signups disabled by default, strict TypeScript + Zod validation, security headers + CSP in `next.config.ts`, and `CRON_SECRET`-guarded cron endpoints.

---

## Tech Stack

- **Framework:** Next.js 15 (App Router, React 19), TypeScript (`strict: true`, `noUncheckedIndexedAccess: true`)
- **UI & Styling:** Tailwind CSS v4, Lucide icons, TanStack Table, TanStack Virtual, TanStack Query
- **Backend & Database:** Supabase (PostgreSQL, Auth, RLS, Realtime, `pg_cron`, `pg_net`)
- **Validation & Utilities:** Zod v4, `libphonenumber-js`, `date-fns` / `date-fns-tz`
- **PWA & Push:** `@serwist/next`, `web-push`
- **Quality & Testing:** ESLint, Prettier, Vitest

---

## Quick Start (Self-Hosting Your Own Instance)

### 1. Prerequisites

- Node.js 22+
- A Supabase project (free tier works cleanly)
- Your own database credentials and access token (never share or commit `.env`)

### 2. Install Dependencies

```bash
npm install
```

### 3. Configure Environment Variables

Copy `.env.example` to `.env` and fill in your Supabase details and initial admin account:

```bash
cp .env.example .env
```

Verify that required keys are present:

```bash
npm run env:check
```

### 4. Initialize Database, Auth, Seeds, Types & Admin

Run the automated setup pipeline (generates local `VAPID` keys and `CRON_SECRET`, links Supabase, pushes SQL migrations in `supabase/migrations/`, configures Auth, seeds default options/settings, regenerates TypeScript database types, and creates the bootstrap admin):

```bash
npm run setup
```

### 5. Run Locally

```bash
npm run dev
```

Open `http://localhost:3000` and sign in with your bootstrap admin credentials.

---

## Production Deployment (Vercel)

1. Import this repository into Vercel.
2. Add these **8 environment variables** in **Vercel → Project Settings → Environment Variables** (values from your local `.env`):
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - `SUPABASE_SERVICE_ROLE_KEY`
   - `NEXT_PUBLIC_VAPID_PUBLIC_KEY`
   - `VAPID_PRIVATE_KEY`
   - `VAPID_SUBJECT` (`mailto:...`)
   - `CRON_SECRET`
   - `APP_URL` (your production HTTPS origin, no trailing slash, e.g. `https://your-domain.com`)
   > Do **not** add `SUPABASE_ACCESS_TOKEN`, `SUPABASE_PROJECT_REF`, `SUPABASE_DB_PASSWORD`, `DATABASE_URL`, or `ADMIN_BOOTSTRAP_*` to Vercel.
3. Deploy (and redeploy if you update `APP_URL` after obtaining your final domain).
4. Set `APP_URL` in your local `.env` to the same production HTTPS URL and run:
   ```bash
   npm run db:auth
   npm run db:cron
   ```
   - `db:auth` locks Supabase Auth `site_url` and redirect allow-list to your production domain with public signups disabled.
   - `db:cron` schedules the daily `09:05 IST` `pg_cron` + `pg_net` push dispatch against `APP_URL/api/cron/push`.

---

## Available Scripts

| Script                    | Purpose                                                   |
| ------------------------- | --------------------------------------------------------- |
| `npm run dev`             | Start Next.js development server                          |
| `npm run build`           | Build production app and Serwist service worker           |
| `npm run start`           | Start production server                                   |
| `npm run lint`            | Run ESLint                                                |
| `npm run format:check`    | Check formatting with Prettier                            |
| `npm run format`          | Format codebase with Prettier                             |
| `npm run typecheck`       | Run TypeScript compiler check (`tsc --noEmit`)            |
| `npm test`                | Run Vitest unit tests                                     |
| `npm run env:check`       | Verify required `.env` keys are set                       |
| `npm run setup:keys`      | Generate VAPID keys and `CRON_SECRET` in `.env`           |
| `npm run db:link`         | Link local project to Supabase CLI                        |
| `npm run db:push`         | Apply migrations (Supabase CLI with `pg` fallback)        |
| `npm run db:types`        | Regenerate `lib/database.types.ts` from Supabase schema   |
| `npm run db:auth`         | Disable public signups and update Auth site/redirect URLs |
| `npm run db:seed`         | Seed default pipeline options and app settings            |
| `npm run db:cron`         | Schedule daily push notification dispatch in `pg_cron`    |
| `npm run admin:bootstrap` | Create initial admin account from `.env`                  |
| `npm run setup`           | Run full initial setup sequence                           |

---

## v1.0.0 Changelog

- **Core Lead & Follow-up Engine:** PostgreSQL schema, triggers, RLS policies, views, and RPCs (`001`–`007` migrations), plus IST (`Asia/Kolkata`) date handling across overdue, due-today, upcoming, and closed buckets.
- **Desktop & Mobile UI:** Virtualized Excel-style grid (`LeadsGrid`), inline cell editors, `TodayWorkspace`, `LeadDrawer` with details/timeline/notes tabs, `AddLeadDialog` with duplicate detection, `LogTouchpointDialog`, and responsive `<768px` mobile cards + bottom navigation.
- **Collaboration & Alerts:** Tasks workspace (`/tasks`), Realtime sync with active-edit protection, notification center (`/notifications`), Web Push subscriptions + `/api/cron/push` dispatch, and PWA offline support (`/offline`, `/sw.js`).
- **Admin & Security Hardening:** Admin panel (`/admin/users`, `/admin/options`, `/admin/settings`, `/admin/overview`, `/admin/activity`, `/admin/deleted`), security headers & CSP in `next.config.ts`, Dependabot + GitHub Actions CI (`lint`, `typecheck`, `test`, `npm audit`).

---

## License & Fair Use

- **License:** Released under the [MIT License](./LICENSE).
- **Bring Your Own Infrastructure:** Each deployment requires its own Supabase project, environment variables, and VAPID keys. This repository contains zero user data or live credentials.
- **Fair & Responsible Use:** If you self-host or fork this software, you are responsible for complying with applicable telecommunications, email/WhatsApp messaging, consent, and data-protection regulations in your jurisdiction, securing your own environment secrets, and maintaining appropriate access controls for any client data stored in your database.
- **Warranty Disclaimer:** Provided "AS IS" without warranty of any kind, as set out in the [MIT License](./LICENSE).
