@AGENTS.md

# Ofakim Portal

Hebrew/RTL annual Gantt + event portal for Ofakim municipality (עיריית אופקים). Three audiences:
- **Education staff** (מנהל החינוך) — manage their dept Gantt
- **Youth staff** (מחלקת הנוער) — manage their dept Gantt
- **Public / parents** — read-only "luach" (לוח) calendar, no login

## Stack

- Next.js 16.2 App Router (read AGENTS.md — breaking changes vs older docs)
- React 19.2, TypeScript 5
- Supabase (Postgres + Auth + Realtime). Client: [src/lib/supabase.ts](src/lib/supabase.ts), SSR via `@supabase/ssr`
- Tailwind v4 (`@tailwindcss/postcss`); design tokens in [src/app/globals.css](src/app/globals.css)
- Zustand, TanStack Query, Framer Motion
- `@hebcal/core` — Hebrew dates / holidays
- `@anthropic-ai/sdk` — bot at [src/app/api/bot/route.ts](src/app/api/bot/route.ts), model `claude-opus-4-8`, streams plain-text responses; regex fallback when no API key

## Routes

| Route | Purpose |
|---|---|
| `/` | Home — this week's events, day-grouped, with audience filters; "what's coming"; staff entry band at the bottom ([src/app/page.tsx](src/app/page.tsx)) |
| `/login`, `/auth/callback` | **The only login in the product**, staff only. Google OAuth → `staff_login()` RPC → approved or pending ([src/app/login/page.tsx](src/app/login/page.tsx)) |
| `/education`, `/youth` | Staff Gantt stubs → [StaffGantt.tsx](src/components/StaffGantt.tsx) (943 LOC: 12-month grid, CRUD, realtime sync, year selector, advanced search, upcoming events quick view) |
| `/luach` | Full school-year calendar ([src/app/luach/page.tsx](src/app/luach/page.tsx)) — search, month/audience/department filters, grouped by month, iCal export. No login, ever |
| `/luach/onboarding`, `/luach/my`, `/luach/settings` | Parent personalization — multi-step survey → ParentProfile in localStorage → filtered view. No account |
| `/admin` | Dashboard ([src/app/admin/page.tsx](src/app/admin/page.tsx)) — stats, monthly bars, category breakdown, audit log tab, CSV/PDF export |
| `/admin/users` | Approve/manage staff (active toggle gates registration) |
| `/admin/infrastructures` | CRUD venues |
| `POST /api/bot` | Claude-backed Q&A over events + infrastructures + campuses; regex fallback ([src/app/api/bot/route.ts](src/app/api/bot/route.ts)) |

## Domain Model ([src/lib/](src/lib))

- **Category** ([data.ts](src/lib/data.ts)) — 15 fixed categories. Education: `early`, `elementary`, `secondary`, `camps`, `haredi`, `edu-general`, `training`, `breaks`. Youth: `dream`, `social`, `meaningful`, `movements`, `prep`, `recreation`, `youth-general`. Each has color hex + display_order.
- **Event** ([events.ts](src/lib/events.ts), [supabase.ts](src/lib/supabase.ts)) — id, name, description, category_id, start/end month (1–12), start/end day (nullable), year, location, age_groups (TEXT[]), responsible, registration_link, notes, status (`draft|published|cancelled`), created_by, timestamps.
- **AppUser** ([auth.ts](src/lib/auth.ts)) — id, email, full_name, role (`admin|staff`), department (`education|youth|null`), active (gates approval), avatar_url, auth_user_id (FK to `auth.users`), last_login_at. Session is a Supabase Auth cookie — **never** localStorage, so the server can read it.
- **CalendarEvent** ([calendar.ts](src/lib/calendar.ts)) — the display shape every public surface uses. `toCalendarEvents()` resolves month/day/year into real timestamps and attaches the primary category.
- **Infrastructure** ([infrastructure.ts](src/lib/infrastructure.ts)) — venues: name, type, address, contact, capacity, age_range, active.
- **AuditEntry** — user_name, event_id/name, action (`create|update|delete`), department, details (JSONB).
- **ParentProfile** ([parent.ts](src/lib/parent.ts)) — localStorage only: familyName, neighborhood, children (name+grade), interests, notification prefs.
- **Holiday** ([data.ts](src/lib/data.ts)) — 16 Jewish holidays/vacations (`holiday|memorial|vacation`).
- **Campus** ([campuses.ts](src/lib/campuses.ts)) — 30 extracurricular programs (instructors + skills) used by the bot for recommendations.
- **Age groups** — `גן`, `0-3`, `3-6`, `א-ו`, `ז-ט`, `י-יב`, `צוות`, `מדריכים`.

## Database (`src/lib/schema*.sql`)

Tables: `categories`, `events`, `users`, `infrastructures`, `audit_log`. Realtime publications on `events` and `users` (notification bell + Gantt sync).

**RLS lives in [schema-v2-auth-rls.sql](src/lib/schema-v2-auth-rls.sql)** — run it once in the Supabase SQL editor. It supersedes `schema-rls.sql`, which granted everyone write access to everything. It adds `users.auth_user_id`, the `staff_login()` RPC, and `is_admin()` / `is_active_staff()` / `can_write_category()` helpers used by every policy. Public reads published events; staff write only their own department; admin writes all.

## Auth & Roles

- **admin** → `/admin/*`, sees [NotificationBell](src/components/v3/NotificationBell.tsx) (realtime pending-registration count)
- **staff** → `/education` or `/youth` based on `department`; CRUD events in own dept
- **public** → `/`, `/luach`, `/luach/*`; **no login exists for residents** — any gate on this path is a bug
- New staff → first Google sign-in files an inactive row → admin approves in `/admin/users`. Bell updates via Supabase `postgres_changes` on `users`.

Enforced in three places, deliberately: [proxy.ts](src/proxy.ts) refreshes the session and bounces anonymous visitors off staff routes; the server components ([education](src/app/education/page.tsx), [youth](src/app/youth/page.tsx), [admin/layout.tsx](src/app/admin/layout.tsx)) check role and department before rendering; RLS enforces it again on the data. A check that only runs in React is not a check.

## V3 Design System ([src/components/v3/](src/components/v3))

- [TopBar.tsx](src/components/v3/TopBar.tsx) — unified header on every page; variants: `neutral|edu|youth|parent|admin`; Ofakim + Ofaktivi logos
- [NotificationBell.tsx](src/components/v3/NotificationBell.tsx) — admin-only, realtime pending-user dropdown
- [Tag.tsx](src/components/v3/Tag.tsx) — badge/label with dot, live indicator, color variants

## Conventions

- **Read [DESIGN.md](DESIGN.md) before touching UI**, and [PRODUCT.md](PRODUCT.md) before deciding what a screen should do. Tokens are defined once in `globals.css`; never hardcode a colour, size or radius in a component.
- All UI Hebrew, `dir="rtl"`, `lang="he"` set in [layout.tsx](src/app/layout.tsx). Logical properties only — no `left`/`right` in layout code.
- One font (Heebo, via `next/font`). One button shape (`.btn`). One event card ([EventCard.tsx](src/components/EventCard.tsx)) across home, calendar and search.
- Public pages use [SiteHeader](src/components/SiteHeader.tsx); staff pages use `<TopBar variant=…>`. Don't roll a custom header.
- Read helpers must not throw ([events.ts](src/lib/events.ts), [auth.ts](src/lib/auth.ts) return `ok:false` / `null`) — a rejected promise strands the UI on a skeleton forever.
- Don't add features beyond the request — no speculative abstractions
- Don't add comments unless the *why* is non-obvious

## Env

```
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_ANON_KEY=
ANTHROPIC_API_KEY=        # optional — bot falls back to regex if absent
```

## Scripts

`npm run dev` · `npm run build` · `npm run lint`
