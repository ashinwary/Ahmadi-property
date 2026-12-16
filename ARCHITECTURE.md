# Architecture

Status: Phase 3 proposal, 2026-12-08, updated as phases are built (database: Phase 9). Related: `DATABASE_SCHEMA.md`, `AI_AGENT_SPECIFICATION.md`, `SECURITY_AND_PRIVACY.md`.

## 1. Overview

One Next.js application serves the public site, the admin dashboard and the server APIs. Supabase provides the database, admin login and image storage.

```mermaid
flowchart LR
  V[Visitor browser] --> N[Next.js on Vercel]
  A[Admin browser] --> N
  N --> D[(Supabase: Postgres, Auth, Storage)]
  N --> L[AI provider]
  N --> E[Email provider]
```

The browser never talks to the AI provider, the email provider or private tables directly.

## 2. Versions

Checked against npm on the date above. Pin exact versions and commit the lockfile in Phase 4.

| Package | Version | Note |
|---|---|---|
| Node.js | 24 LTS | Supabase and axe packages need Node 22 or later |
| Next.js, React | 16.5.1, 19.3.1 | App Router. Next 16 uses `proxy.ts`, not `middleware.ts` |
| TypeScript | **6.0.3, not 7** | `eslint-config-next` and `typescript-eslint` support only versions below 6.1 |
| Tailwind CSS | 4.3.5 | Tokens defined in CSS |
| motion | 15.0.2 | Current name of Framer Motion |
| supabase-js, ssr | 2.120.0, 0.12.7 | |
| Zod | 4.6.7 | Validation for forms, APIs and AI tools |
| AI SDK | `@anthropic-ai/sdk` 1.18.0 | If the recommended provider is approved |
| Vitest, Playwright, axe | 5.1.2, 1.65.2, 4.14.1 | Testing |

## 3. Project structure

```
src/
  app/
    (site)/            public pages
      properties/[slug]/
      communities/[slug]/
    (admin)/admin/     dashboard, login required
    api/
      chat/            AI conversation (streaming)
      chat/confirm/    visitor confirms an AI-drafted lead or viewing
      cron/            scheduled jobs
    sitemap.ts, robots.ts
  components/          ui/, site/, admin/, chat/
  features/
    properties/        search rules, schemas, repository
    leads/  content/  ai/  notifications/  consent/
  lib/                 supabase clients, environment checks, rate limiting
  proxy.ts             refreshes admin sessions
supabase/migrations/   database changes
tests/                 unit, database, AI, browser
```

**Feature rule:** pages and API routes call a feature's service. Only a feature's repository touches the database.

## 4. Main pages

| Path | Purpose |
|---|---|
| `/` | Homepage |
| `/buy`, `/sell` | Buyer and seller guidance, lead forms |
| `/properties` | Search. Filters live in the web address, so results can be shared and the back button works |
| `/properties/[slug]` | Property details |
| `/communities`, `/communities/[slug]` | Areas map and index; 7 area pages (Durham, York, Peel, Halton, Niagara, Waterloo, Oxford) and 19 community guides. Toronto's guide is its area page |
| `/about`, `/contact`, `/consultation` | Agent, contact and booking request |
| `/saved` | Saved properties |
| `/privacy`, `/terms`, `/accessibility` | Policies |
| `/admin/...` | Overview, properties, leads, content, testimonials, settings, users |

## 5. Key decisions

### 5.1 One property search

`searchProperties(criteria)` is the only public search. The website, similar listings, community pages and the AI advisor all use it.

It sits on a `PropertyRepository` interface with two versions: demonstration data in memory, and the database (`database-repository.ts`), which calls the public listing functions and checks every answer before it reaches a page. The site uses the database when `NEXT_PUBLIC_SUPABASE_URL` and the publishable key are set; otherwise demonstration homes before launch, and none on the public site. A test puts 122 searches to both versions and requires identical answers.

### 5.2 Listing changes appear promptly

Listing search and detail pages read the database on every request, with no stored copy. Marking a home sold, or its advertising permission expiring, therefore takes effect on the next page load and the next AI search. Image files follow when the expiry job runs. The catalogue is small enough for this to be fast. Community text and static pages are cached and refreshed when an admin saves.

### 5.3 Server rendering first

Pages render on the server for speed and search engines. Browser code is limited to filters, the gallery, the map, saved homes, forms and the chat.

### 5.4 Two database access paths

| Path | Key | Used for |
|---|---|---|
| Public reads | Publishable key | Public listings and content. Database policies decide what is visible |
| Admin work | Publishable key plus the admin's login | Dashboard. Database policies check the admin's role |
| Trusted server writes | Secret key | A small set of server-only modules: leads, AI conversations, consent, saved homes, rate limits, scheduled jobs |

The secret key bypasses database policies, so importing it outside those modules must fail the build checks.

Admin identity is verified with `getClaims()` inside every admin page and action. `proxy.ts` refreshes sessions but is not the security check.

As built in Phase 10: every dashboard change calls a database function (`admin_*`) as the signed-in admin, so the same access rules apply whichever page calls it. The dashboard requires an authenticator code (Supabase's `aal2` level) on every request. Inviting, blocking and removing logins is the only admin work that uses the secret key, in `src/features/admin/logins.ts`, after the database has confirmed the caller is the owner. Listing photographs are private files: visitors get them through `/listing-photos/`, which uses the publishable key and the database's rule that a file is readable only while its listing is public.

### 5.5 Leads are saved before anything else

1. Validate the input, rate limit and consent.
2. Save the lead, its consent record and a queued notification in one database transaction.
3. Tell the visitor it was received.
4. Send the owner's email. A scheduled job retries failures.

An email outage therefore cannot lose a lead.

### 5.6 Maps

The results map is the site's own drawing of the region, with homes counted by community. It needs no map company, account or fee, sends nothing about the visitor to anyone else, and cannot reveal an address. It does not show streets and cannot be zoomed.

Detail pages use the same drawing to show the community. **Decided in Phase 8: no street map in the first release.** Addresses are hidden by default, a street map would add a provider that sees visitors' network addresses, and the brief has no listing yet whose seller agreed to show one. Revisit when real listings arrive: MapLibre with a paid tile provider, used only on homes whose address is shown. OpenStreetMap's public servers are not suitable: their policy offers no uptime guarantee and warns that commercial services may lose access. Admins would place a pin by hand, so no address-lookup service is needed.

### 5.7 Configurable identity

The agent's registered name and title, the brokerage name and contact details come from settings. The site shows a visible "not configured" marker in development. **The production build check fails while any required field is blank or a placeholder.**

As built in Phase 12: the contact form (also used for viewing requests), the homepage newsletter and the chat's confirmation step all save through database functions called with the secret key. `lead_submit` saves the lead, an appointment request for viewings, the consent record and a queued alert in one transaction; the alert is then sent straight away, after the visitor's answer, and `/api/cron/notifications` retries failures (1, 4, 16 and 64 minutes, then gives up after 5 attempts). The alert holds only the name, the kind of request and a dashboard link: contact details and the message stay behind the dashboard's sign-in. Email goes to Resend's sending interface directly with `fetch`, so no extra package was added. The forms work without JavaScript. Code: `src/features/leads/`, `src/features/consent/`, `src/features/notifications/`, `src/app/(site)/newsletter/`, `src/app/api/cron/notifications/`.

As built in Phase 13: every page gets a strict content security policy with a fresh one-time script code (nonce) from `proxy.ts`, so every page is rendered per visit (the root layout calls `connection()`); `next.config.ts` adds the other security headers. The site loads nothing from other websites. Search engines may index only the production deployment at its https address (`src/config/site.ts`); everywhere else robots.txt, a meta tag and an `X-Robots-Tag` header say no. The production deployment build runs `src/config/launch-check.ts` and stops while any identity field is a placeholder, the policies are not recorded as reviewed, or the site address is not https. Dashboard sign-in, authenticator codes and reset requests are limited per visitor and per login by the database (`auth_attempt`), because Supabase's own limits see only the server's address.

## 6. Areas covered (2026-12-09)

Eight areas: Durham Region, City of Toronto, York, Peel, Halton, Niagara, Waterloo Region and Oxford County, with the 52 municipalities in them and 5 communities inside those (Bowmanville, Courtice, Brooklin, Scarborough, North York).

- `src/data/places.json` (names only, 5 KB) is what browser code may load. `src/data/region-map.json` (outlines, 138 KB) is server only; a unit test refuses a browser file that imports it. Until this change the whole outline file reached browsers through the search form.
- Both are written by `scripts/build-region-map.mjs` from Ontario's municipal and reserve boundaries. Area census figures come from `scripts/build-area-facts.mjs` (2021 Census, census divisions).
- A search location is a town or a whole area. An area finds homes in all its towns and the places within them. The memory and database searches give identical answers for every area, checked by the same test.
- Only the 19 communities with a researched guide get their own page. The other towns are search choices and appear on their area page, so no page is thin.

## 6b. Hosting regions

Supabase offers Canada Central (`ca-central-1`) and Vercel offers Montréal (`yul1`). Use both, so stored data and server processing sit in Canada and close together. The AI and email providers may process data outside Canada, which must be disclosed (see `SECURITY_AND_PRIVACY.md`).

## 7. Environments

| Environment | Database | Data |
|---|---|---|
| Local development | Hosted development project | Demonstration listings, test leads |
| Preview | Development project | Same. Not indexed by search engines |
| Production | Separate project | Real data only. Deployment fails if any demonstration listing exists |

Environment variables (names only, values never in the repository):

| Variable | Visible to browsers |
|---|---|
| `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `NEXT_PUBLIC_GA_ID`, `NEXT_PUBLIC_MAP_STYLE_URL` | Yes |
| `SITE_URL` (renamed from `NEXT_PUBLIC_SITE_URL` in Phase 13: Next.js builds `NEXT_PUBLIC_` values into the code, and no browser code needs it), `SUPABASE_SECRET_KEY`, `AI_PROVIDER`, `AI_MODEL`, `ANTHROPIC_API_KEY`, `AI_DAILY_BUDGET_USD`, `RESEND_API_KEY`, `EMAIL_FROM`, `LEAD_NOTIFICATION_EMAIL`, `HASH_SECRET`, `CRON_SECRET` | **No** |

Hosting region (Phase 16): `vercel.json` runs the server code in Vercel's Montréal region (`yul1`), next to the Supabase project in Canada (Central), as the privacy policy says. A unit test keeps the two in step. Deployment steps are in `DEPLOYMENT.md`.

## 8. Scheduled jobs

| Job | Purpose |
|---|---|
| Notification retry | Resend failed owner alerts (`/api/cron/notifications`, daily at 08:00 Toronto time in `vercel.json`; each alert is also tried at once) |
| Retention | Delete expired conversations, leads and technical records (`/api/cron/retention`, daily at 03:30 Toronto time) |
| Permission expiry | Warn the admin before a listing's advertising permission ends, and move its images out of public storage when it does |

## 9. Errors and failure behaviour

| Failure | Result |
|---|---|
| AI provider down or budget reached | Chat says so and offers the contact form. The rest of the site is unaffected |
| Email down | Lead is saved and the alert is retried |
| Map provider down | List and grid still work |
| Database down | Friendly error page with the configured phone number |

Logs record technical events, never message text, contact details or keys.

## 10. Expected running costs

US dollars, from provider pages on 2026-12-08. Taxes, domain, email and maps are extra. Confirm before signing up.

| Service | Plan | Monthly |
|---|---|---|
| Supabase | Free works for development but pauses after a week of inactivity and has no automatic backups. Use Pro for production | from $25 |
| Vercel | Pro. Commercial terms of the free plan still to be confirmed | $20 per developer seat |
| AI provider | Pay per use. Estimate in `AI_AGENT_SPECIFICATION.md` | Varies, capped |

## 11. Room for later features

| Future feature | What allows for it |
|---|---|
| Authorized MLS feed | Listings record their `source`; search goes through one interface |
| CRM, email follow-up | Leads produce queued events; consent is stored separately |
| Calendar booking | Viewing requests already have a status, and only a booking service may set "confirmed" |
| Other languages | Text kept out of components where practical; `lang` set on pages |
| Mortgage and investment tools | Separate feature folders |

### As built in Phase 11

The chat is offered only when `ANTHROPIC_API_KEY`, `AI_DAILY_BUDGET_USD`, `HASH_SECRET` (32+ characters) and the database are all set; otherwise the button does not appear. `AI_PROVIDER` defaults to `anthropic` and `AI_MODEL` to `claude-opus-5-5`; a model without a price in `src/features/ai/config.ts` is refused. `ANTHROPIC_BASE_URL` is for tests on this computer only and is refused in production. Code: `src/features/ai/`, `src/app/api/advisor/`, `src/components/advisor/`.
