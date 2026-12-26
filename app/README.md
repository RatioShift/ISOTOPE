# Isotope Web Application (v1 — Auth, Onboarding & Main App Shell)

Built strictly from:
- `docs/page-tree.md` (sections 0–6)
- `docs/security.md` (security, code rules, compliance)
- `docs/design-tokens/` & `docs/design.md` (Design System v4 — Four Cells)
- `docs/isotope-design-tokens.html` (Home, Mess, (+) Add Sheet, Calendar, More)

## Quick Start

Requires **Node.js 22.5+** (built-in `node:sqlite`, zero external dependencies, zero runtime CDN).

```bash
cd app
npm start
```

Open `http://127.0.0.1:3000`.

## Run Automated Security & Flow Tests

```bash
cd app
npm test
```

## Demo Accounts (Seeded on First Run)

| Role | Email | Password | Starting Route |
|---|---|---|---|
| Member (You) | `you@isotope.local` | `my mess password 2026` | `/app/home` (৳2,340.40 due) |
| Manager (Sajid) | `sajid@isotope.local` | `green house manager 2026` | `/app/home` + Manager Queue |
| No Mess (Farhan) | `new@isotope.local` | `new member account 2026` | `/hub` (Case 2) |

Demo Mess: **Green House** · Mess ID `GREEN-26` · Join Password `greenhouse-join-2026`

## Dev Email Outbox

Click the **Dev Email Outbox** pill in the bottom-right corner to inspect simulated:
- 6-digit email verification codes
- 6-digit password reset codes
- Email change confirmation codes & alerts
- Under-18 guardian consent links (PDPA 2026)

This endpoint (`/api/dev/outbox`) is disabled when `NODE_ENV=production`.

## Architecture (DRY & Organized)

```text
app/
├── server/
│   ├── config.js               # Single source of truth for security & business constants
│   ├── index.js                # HTTP server, router, security headers, static/SPA fallback
│   ├── db/
│   │   ├── schema.sql          # Normalized SQLite schema (integer paisa, partial unique indexes)
│   │   ├── index.js            # DatabaseSync singleton + transaction helper
│   │   └── seed.js             # Idempotent Green House & Rose Villa demo data
│   ├── utils/
│   │   ├── crypto.js           # scrypt KDF (swap-in ready for Argon2id), SHA-256, timing-safe eq
│   │   ├── http.js             # JSON envelope, cookies, CSP/headers, safe error handling
│   │   └── time-and-validation.js # Asia/Dhaka dates, age, email/phone/mess validation, paisa split
│   ├── services/
│   │   ├── code.service.js     # Unified 6-digit OTP engine (3m TTL, 5 tries, 60s cooldown, 5/hr)
│   │   ├── session.service.js  # HttpOnly DB sessions (14d idle, 30d abs, rotation on login)
│   │   ├── route-guard.service.js # Section 0 Route Guard resolver
│   │   └── security.service.js # Rate limiter, password policy, audit log, notifications, housekeeping
│   ├── middleware/auth.js      # requireAuth, requireCsrf, requireOnboarded, requireMessMember, requireManager, verifyStepUp
│   └── routes/
│       ├── auth.routes.js      # Sections 0 & 1
│       ├── hub.routes.js       # Section 2 & mess create
│       ├── mess.routes.js      # Sections 3 & 6
│       └── account.routes.js   # Section 4 & notifications
├── public/
│   ├── assets/                 # Official Isotope SVG & PNG brand assets
│   ├── css/                    # Canonical v4 tokens.css, components.css, app.css
│   ├── js/
│   │   ├── core/               # api.js, router.js
│   │   ├── ui/                 # icons.js (inline Lucide), format.js, components.js
│   │   └── pages/              # auth/, hub/, mess/, account/, app/, system/
│   ├── manifest.webmanifest
│   ├── sw.js                   # Auth-safe service worker (never caches /api/*)
│   └── index.html
└── tests/run-all.js            # End-to-end auth, security, RBAC, leave & ledger tests
```

## Security Notes
- **Password policy**: Minimum 8 characters with a mix of letters and at least one number or symbol (common weak/breached passwords rejected).
- **Password hashing**: Node `crypto.scrypt` (`N=16384, r=8, p=1`, random 16-byte salt, `timingSafeEqual`) is used out of the box with zero native compilation; Argon2id can be swapped in inside `server/utils/crypto.js`.
- **No tokens in `localStorage`**: sessions use `HttpOnly; SameSite=Lax` cookies (`Secure` in production) and SHA-256-hashed session IDs in SQLite.
- **CSRF**: `X-CSRF-Token` tied to the active session is enforced on all mutating API endpoints.
