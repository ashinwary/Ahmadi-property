# Testing Plan

Status: Phase 3 proposal, 2026-12-08, in use since Phase 5. A feature is reported as working only after its test has been run, with the result recorded in `DEVELOPMENT_LOG.md`.

## 1. Levels

| Level | Tool | Covers |
|---|---|---|
| Static checks | TypeScript strict mode, ESLint | Types, unsafe imports, secret key use |
| Unit | Vitest | Validation, search rules, price and consent logic |
| Repository contract | Vitest | The same tests against demonstration data and Supabase |
| Database | Vitest with PGlite (PostgreSQL in the test runner) and a Supabase stand-in; then the live-project test on the development project | Access policies, constraints, triggers, transactions |
| Browser | Playwright | Real visitor and admin journeys |
| Accessibility | axe, keyboard and VoiceOver checks | WCAG 2.2 AA |
| AI | Fixed conversations, scored | `AI_AGENT_SPECIFICATION.md`, section 11 |
| Performance | `scripts/measure-performance.mjs` (throttled Chrome, Lighthouse's mobile settings) and page-weight tests | Speed and page weight |

Browser tests use a fake AI provider and a fake email sender, so they are repeatable and cost nothing. Live AI tests run separately, with an approved budget.

Dashboard browser tests (from Phase 10) run against `tests/stand-in/supabase-server.mjs`: an imitation of Supabase's login, data and storage interfaces on this computer only, using the real migrations in PGlite. It has fixed test accounts with their own test password and authenticator keys, keeps "sent" emails in memory for the tests to follow, and is reset before each run. It is a test tool, not a replacement for checking the real project.

## 2. Devices

| Size | Width |
|---|---|
| Small phone | 320 |
| Phone | 390 |
| Tablet | 768 and 1024 |
| Desktop | 1440 |
| Large desktop | 1920 |

Browsers: Chromium, Firefox and WebKit in Playwright, plus a manual check in Safari and on a real phone. This Mac has 8 GB of memory, so run browsers one at a time.

## 3. Essential journeys

| # | Journey | Expected result | From phase |
|---|---|---|---|
| 1 | Use the menu by mouse, touch and keyboard | Every page reachable, focus visible | 5 |
| 2 | Search by place, price, beds, baths and type | Correct results, address bar updated, back button works | 7 |
| 3 | Search with no matches | Honest message and useful suggestions | 7 |
| 4 | Switch grid, list and map; sort; save a home | Choices kept | 7 |
| 5 | Open a property and use the gallery by keyboard | All details correct | 8 |
| 6 | Admin logs in with multi-factor; a visitor tries an admin address | Allowed; refused | 9, 10 |
| 7 | Admin adds a listing with photos | Public only when verified, published and permitted | 10 |
| 8 | Admin marks a listing sold | Gone from available homes and AI results on the next request | 10, 11 |
| 9 | Advertising permission expires | Listing hidden on the next request; images removed when the expiry job runs | 10 |
| 10 | Buyer talks to the AI and confirms a request | One lead, consent stored, owner alerted | 11, 12 |
| 11 | Same, but cancels | Nothing saved as a lead | 11 |
| 12 | Seller asks for a valuation in chat | Consultation offered, no value given | 11 |
| 13 | Viewing request | Status "requested", never "confirmed" | 12 |
| 14 | Email provider fails | Lead kept, alert retried | 12 |
| 15 | Newsletter sign-up, confirm, unsubscribe | Each state correct, no mail before confirming | 12 (built: `tests/database/leads.test.ts`, `tests/browser/connected/leads.spec.ts`) |
| 16 | AI provider fails or budget is reached | Clear message and contact form | 11 |

## 4. Security tests

- As a visitor, try to read and write **every** table and private column directly. All must fail except the listed public reads.
- As a logged-in user who is not an admin, the same.
- As staff, try owner-only actions.
- Call each admin action directly, without using its page.
- Replay a used or expired AI confirmation, and one from another conversation.
- Send a forged history, oversized messages and unknown tool fields.
- Place instructions inside a listing description and check that the AI ignores them.
- Upload a disguised file, an oversized file and a photo with location data.
- Search the browser bundle for secret key names and values.
- Exceed every rate limit.

Built in Phase 14: every rate limit at its exact edge, with a check that no limit in the migrations is left untested (`tests/database/rate-limits.test.ts`); the gate at the top of every server action, so none can be called directly without one (`tests/unit/server-actions.test.ts`); disguised, oversized, script-carrying and located photographs (`tests/unit/photo-upload.test.ts`); and the scan of browser files for secret names, test keys, server-only function names and source maps (`tests/browser/bundle.spec.ts`). Earlier phases built the table, private-column, staff, owner, AI confirmation, forged-history and oversized-message tests. Whether the AI ignores instructions placed in a listing needs the live AI tests; the website's side (listing text is sent marked as information, not instructions) is in `tests/unit/advisor.test.ts`.

## 5. Targets

| Area | Target |
|---|---|
| Largest Contentful Paint | 2.5 seconds or less |
| Interaction to Next Paint | 200 milliseconds or less |
| Cumulative Layout Shift | 0.1 or less |
| Lighthouse accessibility, SEO, best practices | 95 or more |
| Automated accessibility violations | None |
| Horizontal scrolling at 320 pixels | None |

Lab results are estimates. Real visitor figures are available only after launch.

### How speed is measured (Phase 14)

`node scripts/measure-performance.mjs [address] --runs 3` loads each main page in Chrome at phone size with Lighthouse's mobile settings (slow 4G: 150 ms delay, 1.6 Mbit/s; a processor four times slower), with nothing cached, and reports the median of the runs. It needs a production build running. Lighthouse itself is not installed: the browser reports the same figures (Largest Contentful Paint, layout shift, long tasks, response to a tap), and one less dependency is one less thing to review. Accessibility and SEO, which Lighthouse would also score, are covered by the axe scans and `seo-security.spec.ts`.

Results on 2026-12-09, demonstration data, this Mac:

| Page | LCP | Layout shift | Blocking time | Tap response | Transferred | Script |
|---|---|---|---|---|---|---|
| Home | 2.07 s | 0 | 29 ms | 48 ms | 440 kB | 192 kB |
| Properties, filtered and not | 0.70 s | 0 | 21 ms | 48 ms | 300 kB | 188 kB |
| Property details | 0.74 s | 0 | 23 ms | 48 ms | 323 kB | 155 kB |
| Community page | 0.77 s | 0 | 25 ms | 56 ms | 355 kB | 186 kB |
| Other pages (8) | 0.69–0.71 s | 0 | 20–21 ms | 48 ms | 248–291 kB | 152–186 kB |

Every page meets the targets. The home page is slowest because its photograph is the largest element; the slow-4G emulation shares bandwidth equally between files and ignores priorities, so the real figure should be lower. About 150 kB of the script on every page is React and Next.js themselves. Server rendering per visit (needed by the Phase 13 script rule) takes about 5 ms a page here, under 50 ms with 10 visits at once; with the database connected, its response time will add to this and can only be measured on the real project.

`tests/browser/site-sweep.spec.ts` keeps the results from slipping: every public page at all six widths, budgets for compressed page size and script, the map's outline written once, and the home photograph fetched first.

## 6. SEO tests

- One unique title, description, main heading and canonical address per page
- Sitemap contains only public, indexable pages. Unpublished communities and demonstration listings are excluded
- Admin, API and preview pages are not indexed
- Structured data is valid and matches visible content, with no invented ratings
- Withdrawn listings return a proper "not found" or "gone" response

Built in Phase 13: `tests/browser/seo-security.spec.ts` (titles, descriptions, headings, canonical addresses, robots, sitemap, structured data, headers, script rule) and `tests/unit/seo-security.test.ts` (production robots and sitemap, structured data, launch check).

## 7. Test data

- Demonstration listings are labelled "Demonstration property" in the title, image and details, and use no real address or MLS number.
- Test people use `example.com` email addresses.
- Real leads are never copied into development.

## 8. When tests run

| When | What |
|---|---|
| During work | Static checks and related unit tests |
| End of each phase | All tests for features built so far, plus a visual check |
| Change to prompt, model or tools | AI tests |
| Before deployment | Everything, plus the launch blockers in `SECURITY_AND_PRIVACY.md` |

A failed safety, privacy or access test blocks the release.

### Ahmadi AI without an account (Phase 11)

`tests/stand-in/anthropic-server.mjs` imitates Anthropic's streaming Messages API on this computer with scripted replies. It is not an AI and is never used by the website itself. It rejects malformed conversations (wrong order, unanswered tool requests, changed instructions), so the browser tests check the website's own handling: streaming, tools, cards, the confirmation step, limits, deletion and accessibility. Unit tests use a scripted provider, and database tests run the advisor's functions on the real migrations. The AI's own behaviour is covered only by the quality tests in `AI_AGENT_SPECIFICATION.md` §11, which need the account and an approved budget.
