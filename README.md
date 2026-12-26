# Tamil Vanigam — Business Networking & Referral Platform

A full-stack, enterprise-grade business networking and referral management platform inspired by chapter-based referral ecosystems. Built with **original branding, UI, imagery, and code**.

## Highlights
- **Original Brand:** Tamil Vanigam (*Deep Navy `#101D35`, Professional Blue `#2457A7`, Premium Gold `#D9A441`*).
- **13+ Full Pages:** Home, About Us, How It Works, Find a Chapter (interactive OpenStreetMap), Chapter Detail, Business Directory, Member Profile, Membership (plans + live exclusivity application wizard), Events & Meetings, Success Stories, Contact Us, Auth suite (Login, Register, Verify Email, Forgot/Reset Password), Member Dashboard, and Admin Console.
- **Core Referral Management Engine:** Submit referrals, update statuses (`new` → `submitted` → `accepted` → `contacted` → `in_progress` → `converted` → `closed` / `rejected`), record actual closed revenue, view immutable timeline history, export CSV.
- **Configurable Industry Exclusivity:** Default one active member per category per chapter, with live conflict detection and administrator override workflow.
- **Real Relational Database:** Runs locally with Node 24's built-in `node:sqlite` (`PRAGMA foreign_keys = ON`, WAL mode) with zero external setup. Mirror PostgreSQL/Supabase schema with Row-Level Security policies is included at [`database/postgres_schema.sql`](database/postgres_schema.sql).
- **Real Analytics & Notifications:** Recharts dashboards powered by actual database records, plus unified in-app notification center and inspectable Email Outbox (`Admin -> Email Outbox`).

## Quick Start

```bash
# Install dependencies (root, server, client)
npm install
npm --prefix server install
npm --prefix client install

# Run full-stack development servers (API on :4000, Client on :5173)
npm run dev

# Or build and run production server (serves API + built SPA on :4000)
npm run build
npm start
```

The database automatically initializes and seeds clearly tagged demo records (`is_demo = 1`) on first boot. You can re-run seeding manually via `npm run seed`.

## Demo Sandbox Accounts
Shared password: **`Demo@2026!`**

| Role | Email | Access Scope |
|---|---|---|
| Super Admin | `admin@tamilvanigam.org` | Full Admin Console, roles, plans, payments, settings, audit logs |
| Regional Admin | `regional@tamilvanigam.org` | Chapters, applications, referrals, reports, content |
| Chapter Leader | `karthik@tamilvanigam.org` | Chennai Coromandel leadership, meetings, visitor requests, referrals |
| Active Member | `anitha@tamilvanigam.org` | Referrals, directory, connections, messages, events, profile |
| Visitor | `visitor@tamilvanigam.org` | Browsing, chapter visit requests, membership application |

## Security Controls
- Per-user salted `crypto.scrypt` password hashing with `crypto.timingSafeEqual`
- Revocable server-side sessions (SHA-256 hashed tokens, `HttpOnly`, `SameSite=Lax` cookies + Bearer support)
- Zod request validation on every mutating endpoint
- Parameterized SQL statements across all routes
- `helmet` security headers, explicit CORS allowlist, tiered rate limiting
- Consent-gated contact sharing and role-based authorization middleware
- Immutable `audit_logs` table for administrative and security actions
- Explicit manual payment confirmation workflow (never auto-charges without verified gateway integration)

## PostgreSQL / Supabase Migration
1. Create a Supabase project (or PostgreSQL 15+ instance).
2. Run `database/postgres_schema.sql` in the SQL Editor to create all 24+ tables, constraints, indexes, and sample RLS policies.
3. Configure environment variables (`DB_PATH`, `SMTP_HOST`, `CORS_ORIGINS`, `APP_URL`, `COOKIE_SECURE=true`) as needed.
