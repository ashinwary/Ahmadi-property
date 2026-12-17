# Backend Audit

Audited 2026-12-12 at commit `8fd7798`. Read-only: no application code, database or hosting setting was changed.

## 1. Conclusion

**The backend is already written and connected to the frontend in code. It is not connected to any real service.** No Supabase project, email account or AI account is set up for it, so today the site shows demonstration homes and its forms answer "This form is not connected yet".

It already uses the preferred stack: Supabase with PostgreSQL, Authentication and Storage. The right next step is to connect it, fix the gaps in §9 and test it against a real project. Building a second backend would duplicate it.

| Area | Code | Real service |
|---|---|---|
| Listings, search, property pages | Built | Not connected; demonstration data |
| Contact, viewing and consultation requests | Built | Not connected |
| Newsletter sign-up, confirm, unsubscribe | Built (sending newsletters is not) | Not connected |
| Admin login, two-step login, dashboard | Built | Not connected |
| Photo upload and storage | Built, with one fault on Vercel (§9, G1) | Not connected |
| Agent email alerts | Built | No email account |
| Ahmadi AI | Built, switched off | No AI account |
| Daily jobs (alert retries, data clean-up) | Built | No production deployment |

## 2. What was checked

| Check | Result on 2026-12-12 |
|---|---|
| Lint, types, production build | Pass |
| Unit and database tests | 221 passed, 2 skipped (they need a real Supabase project) |
| Known vulnerabilities in runtime packages (`npm audit --omit=dev`) | 0 |
| All 11 migrations applied to a fresh local PostgreSQL | Pass: 25 public tables, all with row-level security |
| Browser tests | Not re-run. Last full run 2026-12-10, same code: 426 passed, 6 skipped |
| Any real Supabase, Resend or Anthropic account | **Never tested.** All tests use local stand-ins |

## 3. Framework and tools

- **Framework:** Next.js 16.5.1 (App Router, server components, server actions), React 19.3.1.
- **Language:** TypeScript 6.0.3. SQL for the database.
- **Package manager:** npm 11 with `package-lock.json`; Node 24.
- **Styling:** Tailwind CSS 4.3.5.
- **Runtime packages:** `@supabase/supabase-js`, `@supabase/ssr`, `@anthropic-ai/sdk`, `zod`, `sharp`, `server-only`. **No new package is needed.**
- **Tests:** Vitest, Playwright, axe, PGlite (PostgreSQL in memory).

## 4. Routes

**Public pages:** `/`, `/buy`, `/sell`, `/properties`, `/properties/[slug]`, `/communities`, `/communities/[slug]`, `/about`, `/contact`, `/consultation`, `/saved`, `/newsletter/confirm`, `/newsletter/unsubscribe`, `/privacy`, `/terms`, `/accessibility`. Also `/design-system` (internal reference), `robots.txt` and `sitemap.xml`.

**Dashboard:** `/admin` (overview), `/admin/listings`, `/admin/listings/new`, `/admin/listings/[id]`, `/admin/leads`, `/admin/leads/[id]`, `/admin/appointments`, `/admin/testimonials`, `/admin/admins`, `/admin/activity`. Login: `/admin/sign-in`, `/admin/verify`, `/admin/security`, `/admin/forgot-password`, `/admin/set-password`, `/admin/auth/confirm`.

**Server endpoints:**

| Endpoint | Purpose | Protection |
|---|---|---|
| `GET/POST/DELETE /api/advisor` | Chat state, start, delete | Same-site check, rate limits |
| `POST /api/advisor/messages` | One chat message, streamed reply | Same, plus daily budget |
| `POST/DELETE /api/advisor/actions/[id]` | Visitor confirms or dismisses a request | Same, plus validation |
| `GET /api/saved-homes` | Current details of saved homes | Public data only |
| `GET /listing-photos/[...path]` | Photos of public listings | Database rule |
| `GET /api/cron/notifications`, `/api/cron/retention` | Daily jobs | `CRON_SECRET` |

Forms use server actions, so they have no separate endpoints. Every form and button is listed in `FRONTEND_BACKEND_MAPPING.md`.

## 5. Listings

- **One entry point:** `src/features/properties/repository.ts`. It reads Supabase when configured. Otherwise it uses labelled demonstration homes, or nothing on the public site. Pages do not know which is in use.
- **Fields:** title, description, features, type, luxury flag, price, community, address, position, bedrooms (plus below grade), bathrooms, square feet, lot size, parking, status, listing number, listing brokerage, advertising dates, photos, consents.
- **Privacy:** the exact address shows only when the seller agrees. The sold price is never sent to visitors.
- **Visible to the public only when** published, verified, inside the advertising dates and not "unavailable".
- **Property page:** gallery, facts, description, features, similar homes, viewing request, question, save, WhatsApp, Ask Ahmadi AI.

## 6. Authentication and security already in place

- Supabase Auth for the dashboard only. Visitors have no accounts. Owner and staff roles; an authenticator code is required.
- Login checked on every admin page and action, then again by database rules. Personal information needs the second login step in the database too.
- Rate limits on forms, chat, login, codes and password resets.
- Secret key usable only in named server modules, enforced by lint. The site refuses to start with a secret key in a public setting.
- Strict Content Security Policy, same-site checks, hidden spam trap field, consent records with exact wording, audit log, retention clean-up.
- Photos are re-encoded and stripped of location data; the photo bucket is private.

## 7. Hosting

- Vercel project `ahmadi-property`, Hobby plan, Montréal region (`yul1`), two daily jobs in `vercel.json`.
- Only preview deployments have succeeded. They need a Vercel login since 2026-12-10, when client access was withdrawn.
- **No environment variables are set in Vercel.** No GitHub remote: the code exists only on this Mac.
- The production build refuses to run while required content is missing. Today it names two items: the policy review, and the agent's original portrait. It also needs `SITE_URL`.

## 8. Environment variables

Names only. `.env.local` holds just `VERCEL_OIDC_TOKEN`, created by the Vercel tool; it is ignored by git. No environment file with values was ever committed (only `.env.example`, which is empty names).

| Variable | Visible to browsers | Set? | Needed for |
|---|---|---|---|
| `SITE_URL` | No | No | Links, emails, indexing |
| `NEXT_PUBLIC_SUPABASE_URL` | Yes | No | Database |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Yes, by design | No | Database |
| `SUPABASE_SECRET_KEY` | **Never** | No | Leads, newsletter, logins, AI |
| `HASH_SECRET` | No | No | Rate limits, forms, login |
| `CRON_SECRET` | No | No | Daily jobs |
| `RESEND_API_KEY`, `EMAIL_FROM`, `LEAD_NOTIFICATION_EMAIL` | No | No | Alerts, newsletter confirmation |
| `ANTHROPIC_API_KEY`, `AI_DAILY_BUDGET_USD` | No | No | Ahmadi AI (optional) |
| `AI_PROVIDER`, `AI_MODEL` | No | No | Leave empty |

## 9. Gaps found

**Update, later on 2026-12-12: G1, G2, G3, G4, G6 and G7 are fixed and tested locally** (`BACKEND_IMPLEMENTATION_PLAN.md`, Stage A). G1 still needs one check on Vercel itself. G5, G8 and G9 remain. The table below is the audit as it was made.

**Fix before real use**

| # | Gap | Evidence |
|---|---|---|
| G1 | **Large photo uploads will fail on Vercel.** The dashboard accepts 15 MB, but Vercel Functions refuse request bodies over 4.5 MB by default. Many phone photos are larger. Local tests cannot show this | `next.config.ts` (`16mb`), `photos.ts`; [Vercel limits](https://vercel.com/docs/functions/limitations) |
| G2 | **A listing can go public with no seller consent on file.** The database requires advertising dates, a cover photo and a brokerage, but not a consent record | Reproduced in a local database: 0 consent records, listing publicly visible |
| G3 | **The setup guide lists 8 of the 11 migrations.** Following it leaves 19 of 57 places and no whole-area search. Ahmadi AI requests would be saved without the renter's needs, the callback flag or the contact preference, and with no error | `supabase/README.md` §3; place count and missing table reproduced locally, the rest read from the SQL |
| G4 | **The launch check does not check the backend.** A production build without Supabase would pass and show no homes and unconnected forms | `src/config/launch-check.ts` |
| G5 | **Never run against real Supabase.** Login emails, two-step login, storage rules and network behaviour are proven only with stand-ins | §2 |

**Smaller gaps**

| # | Gap |
|---|---|
| G6 | Listing changes require the second login step in the app, but the database rules for listings, photos and testimonials check only the role. Someone with a stolen staff password could bypass the dashboard |
| G7 | Seller consent can be recorded but not marked withdrawn in the dashboard |
| G8 | Failed alerts are retried only once a day. The Hobby plan allows no more often |
| G9 | The code has no off-computer backup |

**Not built (no page promises them)**

- Homes for rent: there is no rent price or lease type. "Leased" is only a status.
- Newsletter writing, sending and subscriber list.
- Emails to visitors when a request is received or an appointment is confirmed.
- Adding a lead by hand, or exporting leads.
- Editing community guides and page text in the dashboard; they live in code.
- MLS or board feed, visitor accounts.

**Prepared but unused:** tables `pages`, `site_settings`, `community_facts`, `saved_properties`; buckets `property-drafts`, `site-images`. Harmless. Keep them.

## 10. Must be preserved

1. All pages, components, styles and wording, including consent wording and its versions.
2. `repository.ts` as the only way to read listings, and the privacy rules in SQL.
3. The 11 migrations, unedited. Changes go in new migration files.
4. The Ahmadi AI rule that only the visitor's Confirm button saves a request.
5. Login checks, rate limits, security headers, lint import rules, launch check.
6. Demonstration labelling, and the production database's refusal of demonstration homes.
7. The test suite and its stand-ins.
