# Development Log

## Phase 1: Environment inspection and project audit (2026-12-08)

**Completed**
- Inspected the project folder, Mac, developer tools, browsers and network access.
- Looked up current versions of the proposed stack.
- Assessed skill sources for the twelve areas in the brief.
- Read RECO Bulletins 5.1, 5.2 and 5.3 on advertising.
- Prepared the 16-phase roadmap.

**Files created:** `PROJECT_PLAN.md`, `SKILLS.md`, `DEVELOPMENT_LOG.md`

**Decisions proposed, not yet approved**
- Node.js 24 LTS and the stack in `PROJECT_PLAN.md`.
- Hosted Supabase project for development instead of Docker.
- A single data interface, so search can be built before the database.
- Seven project-level skills, pinned to specific commits.
- The other six documents are written in Phase 3, after the open questions are answered.

**Tests:** None. There is no application code.

**Outstanding issues**
1. Node.js is not installed. Blocks Phase 4.
2. The business name may imply a brokerage. Needs clearing with the brokerage or RECO.
3. Agent and brokerage registration details not supplied.
4. The brief's title spells the name "Ahamdi"; "Ahmadi" is used everywhere else and in this project.
5. RECO Bulletin 5.4, CASL, PIPEDA, human rights and accessibility rules not yet researched.

**Next:** Phase 2, skill review and installation. Waiting for owner approval.

## Phase 2: Skill review and installation (2026-12-08)

Approved by the owner.

**Completed**
- Downloaded six skills at pinned commits to a temporary folder outside the project, then scanned and read them.
- Installed all six at project level and confirmed the files match the reviewed copies.
- Recorded where their advice is wrong or unsuitable for this project.

**Files created:** `.claude/skills/` (six skills, 123 files), `.claude/skill-licenses/` (two licence files)

**Files changed:** `SKILLS.md`, `DEVELOPMENT_LOG.md`, `PROJECT_PLAN.md` (status line)

**Decisions**
- Skills are copied, not installed with a tool, so nothing runs and versions stay fixed.
- The skill files are unmodified. Project exceptions are kept in `SKILLS.md`.
- `playwright-cli` waits for Phase 5.

**Tests:** File comparison and checksum passed. The load test failed in this session, which was started in another folder.

**Outstanding issues**
1. Confirm the six skills load in a session opened in this folder.
2. All Phase 1 issues remain open: Node.js, the business name, registration details and the remaining legal research.

**Next:** Phase 3, technical architecture and documentation. Waiting for owner approval and answers to the questions in `PROJECT_PLAN.md`, section 7.

## Phase 3: Technical architecture and documentation (2026-12-08)

Approved by the owner. Registration details and an AI provider choice were not supplied, so placeholders and a recommendation are used.

**Completed**
- Researched sold-property advertising, CASL, privacy, human rights and accessibility rules.
- Checked package compatibility, hosting regions, map terms and AI pricing.
- Measured the contrast of the brief's colours.
- Wrote the six technical documents.

**Files created:** `ARCHITECTURE.md`, `DATABASE_SCHEMA.md`, `AI_AGENT_SPECIFICATION.md`, `SECURITY_AND_PRIVACY.md`, `TESTING_PLAN.md`, `DESIGN_SYSTEM.md` (first version)

**Files changed:** `PROJECT_PLAN.md`, `DEVELOPMENT_LOG.md`

**Decisions proposed**
- TypeScript 6.0.3 instead of 7, for compatibility with the linting packages.
- Listing pages read live data, so status changes show on the next request.
- The AI drafts leads and viewing requests; only the visitor's own confirmation saves them.
- 24 tables: the brief's 12 and 12 supporting ones.
- Data and server code in Canadian regions. AI processing may be outside Canada and is disclosed.
- Claude recommended as AI provider. No other providers were compared.
- Gold is not used for text on light backgrounds (contrast 2.24). Bronze is added for that purpose.

**Tests:** Documents compared for matching table, tool and status names. There is no application code, and the database rules have not been run.

**Outstanding issues**
1. Node.js is not installed. Blocks Phase 4.
2. The business name still needs clearing with the brokerage or RECO.
3. Agent and brokerage registration details not supplied.
4. The text of O. Reg. 567/05 and the Human Rights Code could not be opened automatically. Other gaps are listed in `SECURITY_AND_PRIVACY.md`, section 5.
5. Retention periods need brokerage or legal review.
6. Commercial terms of Vercel's free plan not confirmed. The plan assumes the paid one.
7. Skill loading is still unconfirmed.

**Next:** Phase 4, brand identity and design system. Waiting for owner approval.

## Phase 4: Brand identity and design system (2026-12-08)

Approved by the owner, including installing Node.js 24.

**Completed**
- Installed Node.js 24.23.0 from nodejs.org after checking its published checksum. It is in `~/.local/node`, with a new `~/.bash_profile` that adds it to the command path. No admin password was used.
- Created the Next.js project with exact package versions. Package install scripts were not run.
- Built the colours, typography, buttons, form fields, notices, property listing, status marks, brand and brokerage mark, and region map.
- Built a review page at `/design-system`. `/` redirects there until Phase 5. The page is hidden on a Vercel production deployment and marked not to be indexed.

**Files created**
- Project: `package.json`, `package-lock.json`, `.npmrc`, `.gitignore`, `next.config.ts`, `tsconfig.json`, `eslint.config.mjs`, `postcss.config.mjs`, `playwright.config.ts`, `.claude/launch.json`
- Code: `src/`, `scripts/build-region-map.mjs`, `tests/browser/design-system.spec.ts`

**Files changed:** `DESIGN_SYSTEM.md`, `PROJECT_PLAN.md`, `DEVELOPMENT_LOG.md`

**Decisions**
- Ibarra Real Nova and Hanken Grotesk, after comparing two pairs in the browser.
- Map from Ontario's municipal boundaries and Canada's geographical names database, both openly licensed. Credit is shown.
- The chosen place on the map is ivory instead of gold, to keep gold rare.
- Demonstration homes use drawings.
- ESLint 9, although its makers no longer support it, because three Next.js lint plugins do not yet accept version 10. It is a development tool only.
- Packages are added when first needed. `motion`, Supabase, Zod, Vitest and the AI package are not installed yet.

**Tests**
- Lint, type check and production build pass. `npm audit` reported no known vulnerabilities.
- 12 browser tests pass in Chrome on the production build: six screen widths from 320 to 1920 with automated accessibility checks, 200% text, keyboard and mouse use of the map, reduced motion, no outside requests, demonstration labels, brokerage name and form errors.
- Not yet tested: Firefox, Safari, a real phone, VoiceOver.

**Outstanding issues**
1. The business name still needs clearing. No logo has been designed.
2. Agent and brokerage details are placeholders in `src/config/identity.ts`.
3. No photographs yet. Phase 5 needs a homepage photograph.
4. `AGENTS.md` is written by Next.js itself each time the development server starts. It holds notes for AI coding tools and does not affect the site.
5. The app's preview tool cannot start a server in the Desktop folder because of a macOS restriction. Start it with `npm run dev -- --port 3100 --hostname 127.0.0.1`, then open the address.
6. The folder is not a Git repository, so there is no version history or undo.
7. The legal review items from Phase 3 remain open.

**Next:** Phase 5, homepage and responsive navigation. Waiting for owner approval.

## Phase 5: Homepage and responsive navigation (2026-12-08)

Approved by the owner, with the design direction and local Git.

**Completed**
- Set up Git on this Mac. Phases 1 to 4 are the first saved version. There is no online copy. The author is a neutral project name, not the owner's email.
- Header with the brokerage name, full menu on wide screens, full-screen menu on smaller ones, skip link and footer.
- All homepage sections in the brief, plus the property search bar.
- Placeholder pages for every link, each naming the phase that builds it, and a "page not found" page.
- A line drawing in the hero until a photograph is approved.

**Files created:** `src/app/(site)/`, `src/app/not-found.tsx`, `src/components/home/`, `src/components/site/` (header, menu, footer, contact details, placeholder page), `src/components/ui/owner-note.tsx`, `src/config/` (navigation, photos, stage), `src/data/` (places, demonstration homes), `tests/browser/homepage.spec.ts`

**Files changed:** `src/app/globals.css`, `src/config/identity.ts`, property card, region map, buttons, `playwright.config.ts`, planning documents. `src/app/page.tsx` was replaced by `src/app/(site)/page.tsx`.

**Decisions**
- The phone menu uses the browser's own dialog, which handles focus and Escape.
- The search bar is an ordinary form, so choices go into the web address for Phase 7.
- The map appears once. The GTA is a large typographic list, so the two sections do not repeat.
- Demonstration homes, owner notes and empty testimonials are left out of a production build.
- The newsletter form says it is not connected. There is no chat button until the AI works.
- Phone and email become links only when real details replace the placeholders.
- `motion` is still not installed. CSS covers the small amount of movement so far.

**Tests**
- Lint, type check, production build and `npm audit` pass.
- 87 browser tests pass: 29 each in Chrome, Firefox and WebKit (Safari's engine). They cover seven homepage widths, automated accessibility checks, the menu by keyboard, all links, search, the map, the newsletter, 200% text and the honesty rules.
- Found and fixed during testing: columns and the menu ran off the screen when only the text was enlarged.
- A simulated public build was checked to contain no demonstration homes, owner notes or testimonials section.
- Not yet tested: Safari itself, a real phone, VoiceOver, page speed.

**Outstanding issues**
1. A homepage photograph needs the owner's choice. A free licence covers the photograph, not the house owner's permission.
2. Homepage wording beyond the brief is a draft for the owner and brokerage to review.
3. Business name clearance, agent and brokerage details, portrait, biography and contact details.
4. The legal review items from Phase 3 remain open.

**Next:** Phase 6, main pages and community pages. Waiting for owner approval.

## Phase 6: Main pages and community pages (2026-12-08)

Approved by the owner, with the Ottawa photograph as a temporary main image.

**Completed**
- Buy, Sell, About and Contact pages.
- A communities index and 19 community pages: introduction, map position, search with the location already chosen, sourced local facts, homes, transit, local services and nearby communities.
- The approved photograph on the homepage: Eli Chamoun on Unsplash, Orléans, Ottawa, Unsplash License.

**Files created:** `src/app/(site)/` (buy, sell, about, contact, communities index), `src/data/communities.ts`, `src/data/community-facts.json`, `scripts/build-community-facts.mjs`, `src/components/community/locator-map.tsx`, `src/components/site/` (contact form, outside link), `src/assets/photos/`, `tests/browser/pages.spec.ts`

**Files changed:** community page, region map, property search, hero, styles, navigation, photos, places, homepage test, planning documents

**Decisions**
- Numbers come from a script that reads official data: Statistics Canada (2021 Census), GO Transit and TTC timetables, Ontario and Toronto boundaries, and the federal place-name database. Run `node scripts/build-community-facts.mjs` to refresh them.
- Other local facts were read on the official page that each one links to.
- Pages describe homes and places, never who lives there. No school ratings, safety claims or market figures.
- Bowmanville, Courtice, Brooklin, Scarborough and North York link to their municipality's housing figures instead of repeating them.
- The Buy page describes taxes and links to the official rates, because the rates are changing.
- The contact form says it is not connected. Sending is Phase 12.

**Tests**
- Lint, type check, production build and `npm audit` pass.
- 129 browser tests pass: 43 each in Chrome, Firefox and WebKit.
- Text over the photograph was measured at six widths. Phones failed at first (3.8:1) and were fixed. The lowest are now 5.9:1 for the paragraph and 3.4:1 for the headline.
- The outside links were requested. The Uxbridge and Vaughan municipal sites refuse automated visitors, so those two need opening by hand.
- Not yet tested: Safari itself, a real phone, VoiceOver, page speed.

**Outstanding issues**
1. The photograph shows winter holiday decorations, so it will look out of season in spring. The homeowner's permission is not covered by the licence.
2. The owner and brokerage need to review the wording, especially the Sell page's description of the consultation and the About page's commitments.
3. Agent and brokerage details, portrait, biography, contact details and name clearance.
4. Transit and parking details go out of date. Refresh before launch.
5. The legal review items from Phase 3 remain open.

**Next:** Phase 7, property catalogue and search. Waiting for owner approval.

## Phase 7: Property catalogue and search (2026-12-08)

Approved by the owner.

**Completed**
- One shared property search, used by the homepage and the Properties page, and ready for Ahmadi AI.
- Properties page: keyword, location, lowest and highest price, type, bedrooms, bathrooms and status filters; four sort orders; grid, list and map views; pages of 12.
- When nothing matches, the page says so and offers only changes that would show homes.
- Saved homes, with no account.
- 24 invented homes: 20 visible and labelled, and 4 that must never appear, used by the tests.

**Files created:** `src/features/properties/` (types, criteria, rules, repository, service, demonstration records), `src/features/saved/store.ts`, `src/app/(site)/properties/`, `src/app/(site)/saved/`, `src/app/api/saved-homes/`, `src/components/search/`, `src/components/property/` (save button, saved link), `tests/unit/`, `tests/browser/properties.spec.ts`, `vitest.config.mts`

**Files changed:** property card, demonstration drawings, homepage sections and search bar, region map picker, footer, navigation, styles, `package.json`, planning documents. `src/data/demo-properties.ts` was replaced.

**Decisions**
- Visibility rules sit in one place: published, verified, not unavailable, and within the advertising dates. Sold and leased prices are never sent to the browser, and price filters cannot reveal them.
- Filters live in the web address, so a search can be shared and Back works. Unknown values are ignored. The filter form works without JavaScript.
- **Changed from the plan:** the map is the site's own drawing with homes counted by community, not MapLibre with a tile provider. See `ARCHITECTURE.md`, section 5.6.
- **Changed from the plan:** saved homes stay in the visitor's browser, so they do not follow the visitor to another device.
- The homepage, like the search, reads listings on every visit, so a sold home cannot linger in a stored copy.
- Vitest 5.1.2 added for unit tests. No package was added to the website itself.

**Tests**
- Lint, type check, production build and `npm audit` pass.
- 15 unit tests pass. 177 browser tests pass: 59 each in Chrome, Firefox and WebKit.
- Found and fixed: the Properties page ran off the screen when only the text was enlarged.
- A simulated public build was checked: no demonstration homes or owner notes, and the Properties page says no homes are listed.
- The build hung several times on this Mac. The cause was a damaged build cache. Setting the generated cache in `.next` aside fixed it.
- Not yet tested: Safari itself, a real phone, VoiceOver, page speed, or search speed with many listings.

**Outstanding issues**
1. Listings do not open yet. Detail pages are Phase 8.
2. Listings cannot be added or changed until the database and dashboard exist (Phases 9 and 10).
3. The card shows only a drawing. Photographs arrive with real listings.
4. Whether to add a street map, which needs a map provider.
5. The public site shows no homes until real, verified listings are supplied.
6. The photograph, wording, identity and legal items from Phase 6 remain open.

**Next:** Phase 8, property detail pages. Waiting for owner approval.

## Phase 8: Property detail pages (2026-12-08)

Approved by the owner.

**Completed**
- A page for every home that may be shown: gallery, price, status, title, place or address, description, features, details, location, similar homes, the listing brokerage and a note that details come from the brokerage.
- Gallery: previous and next buttons, arrow keys, thumbnails, a counter, swipe, and a larger view that closes with Escape and returns focus.
- "Request a viewing" and "Ask about this home" open the contact form with the home filled in. The form still says that nothing is sent.
- Cards in the search, saved homes and similar homes now open their home's page.
- Drawings for invented homes: front, lot from above, and floor plan, each described for screen readers.

**Files created:** `src/app/(site)/properties/[slug]/page.tsx`, `src/components/property/gallery.tsx`, `src/components/property/demo-drawings.tsx`, `tests/browser/property-details.spec.ts`

**Files changed:** listing types, rules, repository, service and demonstration records; property card; contact form and page; unit tests; planning documents

**Decisions**
- Hidden and unknown homes give "page not found", with nothing about them in the reply.
- The address appears only when the seller has agreed, and the listing reference only when one was supplied. Demonstration homes have neither.
- Sold and leased homes keep their page if advertising is allowed, without a price and without viewing requests. Pending homes accept questions only.
- Similar homes come from the shared search, so they follow every visibility rule: same area and type first, then a similar price.
- The contact form accepts only a home that may be asked about. Phase 12 turns viewing requests into `appointment_requests`.
- **No street map in the first release.** See `ARCHITECTURE.md`, section 5.6.
- Structured data for listings waits for Phase 13 with the rest of the search engine work.

**Tests**
- Lint, type check, production build and `npm audit` pass.
- 20 unit tests pass. 222 browser tests pass: 74 each in Chrome, Firefox and WebKit.
- Found and fixed: arrow keys moved two pictures at once in the larger view; the title broke awkwardly in the narrow column; the location panel was far taller than its content.
- Firefox's test browser crashed when a swipe was sent through a nested lookup. Both lookups find the same picture, so the test uses the other one. Swipe was confirmed separately in Firefox.
- A simulated public build was checked: home pages give "page not found" and the contact form ignores practice homes.
- Not yet tested: Safari itself, a real phone and real swipes, VoiceOver, page speed.

**Outstanding issues**
1. The brokerage should review the note under each listing and the wording for pending, sold and leased homes.
2. Real listings need photographs with descriptions. Drawings stand in until then.
3. Listings cannot be added until the database and dashboard exist (Phases 9 and 10).
4. The photograph, wording, identity and legal items from earlier phases remain open.

**Next:** Phase 9, database and backend. It needs a Supabase project, which the owner must create or approve. Waiting for owner approval.

## Phase 9: Database and backend (2026-12-08)

Approved by the owner. No Supabase project exists yet, so everything was built and tested locally, with set-up steps for the owner.

**Completed**
- All 24 tables from `DATABASE_SCHEMA.md`, with row security on every one, column restrictions on private listing fields, and access rules for visitors, staff and the owner.
- Safeguards in the database: a sale hides a listing until a new consent; a real listing cannot be published without brokerage, advertising dates and a cover photograph; demonstration rows are refused outside development; consent records cannot be edited; new appointments are always requests; deleting a lead removes its notes and conversation; an audit log of changed field names, never values.
- Four public listing functions that the website and Ahmadi AI will use. Photograph storage buckets and rules.
- The website reads from the database when it is configured, through the same shared search, and falls back to demonstration homes before launch.
- A friendly error page with contact details if a page cannot load. The homepage still loads without its featured homes if the database is down.
- Connection settings are checked, and a secret key in a public setting is refused.

**Files created:** `supabase/migrations/` (four files), `supabase/seed.sql`, `supabase/README.md`, `scripts/build-database-seed.mjs`, `src/features/properties/database-repository.ts`, `src/lib/env.ts`, `src/lib/supabase/` (public and secret clients), `src/app/(site)/error.tsx`, `.env.example`, `tests/database/` (stand-in, harness, four test files), `tests/unit/env.test.ts`, `tests/server-only-stand-in.ts`

**Files changed:** listing repository, homepage featured section, `eslint.config.mjs`, `vitest.config.mts`, `package.json`, planning documents

**Decisions**
- Packages added: `@supabase/supabase-js` 2.120.0, `zod` 4.6.7 and `server-only` 0.0.1 for the site; `@electric-sql/pglite` 0.6.3 for tests only. All from their official maintainers. None asked to run install scripts.
- Database tests run in PGlite, real PostgreSQL inside the test runner, with a small stand-in for Supabase's roles, login functions and storage. It copies Supabase's habit of granting every new table to visitors, so the migrations must take that away.
- The community list and the development seed are generated from the website's own data. A test fails if they drift apart.
- Saved homes stay in the browser. The `saved_properties` table waits for visitor accounts, if they are ever added.
- Everything else that differs from the plan is listed in `DATABASE_SCHEMA.md`, section 10.

**Tests**
- Lint, type check, production build and `npm audit` pass.
- 52 unit and database tests pass, including 122 searches answered identically by the database and the demonstration data, and 23 tests of access rules and safeguards.
- 222 browser tests pass in Chrome, Firefox and WebKit, with the site on demonstration data.
- Checked by hand with an unreachable database: listing pages show the friendly error page, the homepage loads without featured homes, and no technical detail reaches the visitor.
- No database code or key names in the files sent to browsers.
- Not yet tested: a real Supabase project. Two live-project tests are written and skip until one is configured.

**Outstanding issues**
1. The owner needs to create the Supabase projects and connect the development one (`supabase/README.md`). Then the live-project tests must be run.
2. PGlite runs PostgreSQL 19. Supabase runs an older version, so the migrations must be run on the real project before relying on them.
3. Lead saving, consent records and notifications are built in Phase 12; photograph processing and admin logins in Phase 10.
4. Earlier items remain: the photograph, wording, identity, name clearance and legal review.

**Next:** Phase 10, the admin dashboard. It needs the development Supabase project for logins. Waiting for owner approval.

## Phase 10: Admin dashboard (2026-12-09)

Approved by the owner. No Supabase project exists yet, so the dashboard was built and tested against the real migrations, with an imitation of Supabase's login and storage service.

**Completed**
- Sign-in at `/admin` with email, password and an authenticator app. The app is required for everyone; the dashboard opens only after the 6-digit code. First sign-in walks through setting it up. Forgotten passwords are reset by an emailed link, and the code is asked before the new password is saved.
- Overview of what needs attention: new leads, follow-ups due, requested appointments, listings whose advertising permission ends within 14 days, and unpublished drafts.
- Listings: add, edit, publish and withdraw, with every rule explained beside the field it concerns. Photographs are re-encoded on the server (WebP, 2400 and 960 pixels wide), with location and camera details removed; descriptions, cover choice, order and removal. Advertising consents recorded per listing. Marking a listing sold, pending or leased hides it and its photographs at once.
- Leads: filters, follow-ups due, buyer or seller details, consent history, notes with author and follow-up date, status changes.
- Appointment requests: confirm, decline or mark done. Confirming moves the lead to "Appointment scheduled".
- Testimonials: shown on the homepage only when published with a recorded consent, and hidden after the consent ends. The homepage shows none until there is a real one.
- Owner only: delete listings and leads, invite and remove admins, and the activity log (who changed which fields, never the contents). Removing someone's access ends their sessions at once.
- Phone layout with a menu; dashboard pages are never cached or indexed.

**Files created:** `supabase/migrations/20261209120000_admin.sql`, `src/features/admin/` (store, errors, session, forms, sign-in actions, listing actions, people actions, logins, photos, site address), `src/features/content/testimonials.ts`, `src/lib/supabase/session.ts`, `src/lib/supabase/session-cookies.ts`, `src/proxy.ts`, `src/app/(admin)/` (6 sign-in pages, 11 dashboard pages, email link handler), `src/app/listing-photos/`, `src/components/admin/` (7 files), `src/components/property/listing-picture.tsx`, `tests/stand-in/` (Supabase imitation, test accounts, code generator), `tests/browser/admin/dashboard.spec.ts`, `tests/database/admin-store.test.ts`, `tests/unit/admin-forms.test.ts`

**Files changed:** property pages, cards and homepage (real photographs when present), `globals.css`, `format.ts`, property types and database repository, `next.config.ts`, `eslint.config.mjs`, `playwright.config.ts`, `package.json`, database test harness, planning documents

**Decisions**
- Every dashboard change is a database function run as the signed-in admin, so the database's access rules apply to it, not just the page. Pages check the admin again before showing anything.
- Authenticator codes are required for all admins, not just the owner: the dashboard holds people's contact details.
- The `property-images` bucket is now private. Visitors receive photographs through `/listing-photos/`, which can read a file only while its listing is public; admins see them through links valid for one hour. Previously anyone holding a file's address could open it after a sale.
- A sale or withdrawal saves even when the advertising dates are missing, and ends the advertising permission. A new consent is needed to publish again.
- Packages added, both pinned and from their official maintainers, neither runs install scripts: `@supabase/ssr` 0.12.7 (login cookies) and `sharp` 0.35.6 (photograph processing). `npm audit` finds no vulnerabilities.
- Browser tests run against `tests/stand-in/`, which serves Supabase's login, data and storage interfaces over the real migrations in PGlite. It has fixed test accounts and its own test password, and only listens on this computer.
- Deferred: a settings screen and editing community page text. Both stay in the code for now.

**Tests**
- Lint, type check, production build and `npm audit` pass.
- 81 unit and database tests pass, 2 skipped (live project). New: 19 tests of the dashboard's database functions under each role, including the photograph access rule, and 10 of form checks.
- 261 browser tests pass: the 222 public-site tests, and 13 dashboard journeys in each of Chrome, Firefox and WebKit, with axe accessibility scans and a phone-width check.
- Found and fixed by the tests: dashboard pages built while no database was configured were stored as redirects; email links lost their session; the page did not redraw after a change; a sold listing without dates could not be saved; two accessibility issues in the dashboard layout.
- No secret, key name or database code in the files sent to browsers.
- In Firefox, axe scans run in a separate tab, because Playwright's Firefox build crashes a page after scanning some dashboard pages. Chrome and WebKit scan the pages in place.

**Outstanding issues**
1. Still needs the real Supabase project (`supabase/README.md`, now with the email templates, the redirect address and creating the first owner). Then the dashboard must be checked against it, including real invitation and reset emails.
2. Login attempt limits rely on Supabase's built-in limits. Reviewed again in Phase 13.
3. After a sale, a photograph may stay in a visitor's browser or a cache for up to 5 minutes.
4. Earlier items remain: the photograph, wording, identity, name clearance and legal review.

**Next:** Phase 11, the AI advisor. It needs an Anthropic account with a spending limit. Waiting for owner approval.

## Phase 11: AI advisor (2026-12-09)

Approved by the owner. No Anthropic account exists yet, so Ahmadi AI was built and tested against a local imitation of Anthropic's streaming interface with scripted replies. Nothing here has talked to a real AI model.

**Completed**
- A quiet "Ask Ahmadi AI" button, bottom right, shown only when the AI, the daily budget, the hashing secret and the database are all configured. It never opens by itself.
- A first screen saying it is an AI and not a licensed professional, that messages are stored for 30 days and processed by Anthropic possibly outside Canada, not to share sensitive information, with links to the privacy and contact pages. The chat starts only after "Start chat".
- Streaming replies; side panel on desktop, full screen on phones; keyboard and screen-reader support (replies announced when complete); Stop, Start again and Delete.
- Six validated tools: search, listing details, buyer and seller needs, and two drafts (contact request, viewing request). Listing cards come only from database results.
- The confirmation step: a form the AI never sees. Only the visitor's Confirm saves a lead, with its consent record and a queued notification; a viewing is always a request, never a booking.
- Limits enforced in the database: message length, 40 messages per conversation, 10 a minute and 100 a day per visitor, 5 new conversations an hour, one reply at a time, 5 tool rounds, 60 seconds per reply, and a daily spending limit. Each limit has a plain explanation in the panel.

**Files created:** `supabase/migrations/20261210120000_advisor.sql`, `src/features/ai/` (settings, provider interface, Claude provider, prompt, tools, reply loop, store, request checks, wording, confirmation form), `src/app/api/advisor/` (status and start, messages, confirm or dismiss a draft), `src/components/advisor/advisor.tsx`, `tests/stand-in/anthropic-server.mjs`, `tests/unit/advisor.test.ts`, `tests/database/advisor-store.test.ts`, `tests/browser/connected/advisor.spec.ts`, `tests/browser/connected/advisor-scan.spec.ts`, `tests/browser/advisor-off.spec.ts`

**Files changed:** the site layout (mounts the panel), `package.json` and lock file, `playwright.config.ts`, `.env.example`, `supabase/README.md`, and the planning documents

**Decisions**
- Claude, as recommended, through Anthropic's official library `@anthropic-ai/sdk` 1.18.0 (pinned, no install scripts, `npm audit` clean), behind our own provider interface. Effort is set to low for quick replies.
- Our server runs the tool loop, so limits, retention and the confirmation step stay under our control. The browser sends only the new message.
- A refused, cut-off, failed or stopped reply runs no tools and saves nothing, so the stored conversation stays valid; its cost still counts against the budget.
- `strict` tool mode is not used, because its supported schema features could not be checked without an account. Every tool input is validated on our server.
- The marketing-email box on the confirmation form is left for Phase 12, with the newsletter's double opt-in. Phase 12 also sends the queued notifications.
- No chat button at all without an account: no imitation of a working assistant.

**Tests**
- Lint, type check, production build and `npm audit` pass. No key, prompt text or server code in the files sent to browsers.
- 113 unit and database tests pass, 2 skipped (live project). New: 20 for the tools, reply loop, prompt rules, settings and form (with a scripted provider), and 12 for the advisor's database functions (who may call them, every limit, the confirmation step, deletion).
- 286 browser tests pass, 2 skipped: the 222 public-site tests, the dashboard journeys, a check that the chat is not offered without an account, and 6 chat journeys in each of Chrome, Firefox and WebKit plus accessibility scans at desktop and phone widths. The journeys cover streaming, cards matching the database, the browser sending only the new message, the AI never seeing the form's contents, single-use drafts, forged and foreign requests, refusals, limits, deletion and keyboard use.
- Found and fixed by the tests: the panel's header counted as a second page banner; refusals from the server (limit reached, busy, budget) were attached to the visitor's own message and never shown; a message typed during "Start again" could be lost.
- The 2 skipped tests are the scans in Firefox, where Playwright's Firefox build crashes the page process (signal 11) when scripts run in these pages. Chrome and WebKit scan the same markup.

**Outstanding issues**
1. Needs the owner's Anthropic account (Claude Console), a monthly spending limit there, and `ANTHROPIC_API_KEY`, `AI_DAILY_BUDGET_USD` and `HASH_SECRET` in the hosting settings; plus the Supabase project from Phase 10.
2. The quality tests in `AI_AGENT_SPECIFICATION.md` §11 (60 conversations, run several times, both models) have not been run. They cost money, so they need an approved budget. Using the estimate in §2 (about $0.20 a conversation on Opus, $0.10 on Sonnet), three runs of 60 conversations on both models would cost roughly $55; prices are checked again first.
3. Real Firefox needs a manual check of the chat: Playwright's Firefox build crashes when tests run scripts in these pages, so in Firefox the journeys run without accessibility scans.
4. The privacy policy (Phase 13) must describe the chat as the notice does, and `advisor_purge()` must be scheduled (Phase 13).
5. Brokerage review of the wording for sellers already listed elsewhere, and of the notice.
6. Earlier items remain: the photograph, wording, identity, name clearance and legal review.

**Next:** Phase 12, lead capture and notifications. Waiting for owner approval.

## Phase 12: Leads and notifications (2026-12-09)

Approved by the owner. No email account exists yet, so email was built and tested against a local imitation of Resend's sending interface. No real email has been sent.

**Completed**
- The contact form now saves: general questions, buying, selling, renting, questions about a home and viewing requests. Each field says what is wrong beside it; the form works without JavaScript; a hidden field catches automated senders.
- The lead, a viewing's appointment request, the consent record (with the exact wording shown) and the agent's alert are saved in one database transaction before any email is tried. An email outage cannot lose a lead.
- The agent's alert email: the visitor's name, the kind of request and a dashboard link. Contact details and the message stay in the dashboard. Failed alerts are retried by `/api/cron/notifications` (protected by `CRON_SECRET`) after 1, 4, 16 and 64 minutes.
- Newsletter with double opt-in, from the homepage, the contact form and the chat's confirmation step. The box is separate, unticked and optional. Only the confirmation request is sent until the visitor confirms. Confirm and unsubscribe pages each need one button press and no sign-in; unsubscribing withdraws the consent record at once.
- Ahmadi AI's confirmed requests now also alert the agent, and its confirmation form has the same optional newsletter box.
- Sell and Buy pages' "Ask a question" now open the form on the right topic.

**Files created:** `supabase/migrations/20261211120000_leads.sql`, `src/features/leads/` (form checks, wording, server actions), `src/features/consent/newsletter.ts`, `src/features/notifications/` (email, alerts), `src/lib/visitor.ts`, `src/app/(site)/newsletter/confirm/page.tsx`, `src/app/(site)/newsletter/unsubscribe/page.tsx`, `src/components/newsletter/link-action.tsx`, `src/app/api/cron/notifications/route.ts`, `tests/stand-in/email-server.mjs`, `tests/unit/leads.test.ts`, `tests/database/leads.test.ts`, `tests/browser/connected/leads.spec.ts`

**Files changed:** `src/components/site/contact-form.tsx`, `src/components/home/newsletter-form.tsx`, `src/app/(site)/contact/page.tsx`, the Sell and Buy pages, the chat's confirmation (`src/components/advisor/advisor.tsx`, `src/features/ai/confirmation.ts`, `src/app/api/advisor/actions/[id]/route.ts`), `playwright.config.ts`, `.env.example`, `supabase/README.md`, two older browser tests, and the planning documents

**Decisions**
- Resend's sending interface is called directly with `fetch` (one request shape, checked against Resend's documentation), so the `resend` package in the plan was not installed. One less dependency.
- Leads are saved without email settings; alerts wait in the queue until email is configured. Newsletter sign-up, which needs an email to confirm, says plainly that it is not available.
- Confirm and unsubscribe links open a page with a button rather than acting on opening, because email security scanners open links.
- The visitor sees the same newsletter answer whether or not the address was already subscribed, so the form cannot be used to find out who subscribes.
- Sending newsletters themselves (writing and sending an issue) is not built: there is no content or sender approval yet. Subscribers are collected and recorded properly for when it is.

**Tests**
- Lint, type check, production build and `npm audit` pass. No email key, cron secret or database function names in the files sent to browsers.
- 136 unit and database tests pass, 2 skipped (live project). New: 10 for the form checks, email settings, email wording and visitor fingerprints, and 13 for the database functions (who may call them, the one-transaction save, viewing rules, limits, every newsletter state, the alert queue's retries).
- 304 browser tests pass, 2 skipped (the Firefox chat scans, as in Phase 11). New: 6 journeys in each of Chrome, Firefox and WebKit, covering a message with the newsletter box, one without it, a viewing request, an email outage followed by the retry job, the homepage newsletter, and broken links, with accessibility scans.
- Found and fixed by the tests: links such as `/contact?topic=seller` always opened the form on "A general question", because the contact page read the topic list from a browser-side file (present since an earlier phase). The newsletter box's note was shortened to "(optional)".

**Outstanding issues**
1. Needs a Resend account in the owner's name with the sending domain verified, and `RESEND_API_KEY`, `EMAIL_FROM`, `LEAD_NOTIFICATION_EMAIL` and `CRON_SECRET` in the hosting settings. Real delivery (including spam-folder placement) must be checked by hand once it exists.
2. The retry job must be scheduled at deployment (Phase 16). Vercel's cron sends `CRON_SECRET` as required; on Vercel's free plan scheduled jobs run at most once a day (to be checked against Vercel's current terms then), so the owner may choose between a paid plan and a daily retry (each lead's alert is still tried immediately).
3. The privacy policy (Phase 13) must describe the contact form, newsletter and alert email, and the retention of unsubscribed addresses.
4. The consent wording for the contact form and newsletter needs the brokerage's review.
5. Earlier items remain: the Anthropic account and AI quality tests, a manual check of the chat in real Firefox, the photograph, wording, identity, name clearance and legal review.

**Next:** Phase 13, SEO, security and privacy. Waiting for owner approval.

## Phase 13: SEO, security and privacy (2026-12-09)

Approved by the owner. There is no domain yet, so everything that depends on the live address is switched on only for the production deployment at an https address.

**Completed**
- **Carried over from Phase 12:** the "Book a Consultation" page was still a "not built yet" placeholder, although every page links to it. It is now a working request form (buying, selling as a valuation consultation, renting, not sure), saved like other leads and alerting the agent. Nothing is booked until the agent confirms.
- **Search engines:** each page has its own title, description and canonical address; filtered and sorted searches point to the plain list and are not indexed; demonstration homes, sold homes, saved homes, newsletter links and the design system page are never indexed. `robots.txt` and `sitemap.xml` list only public pages and homes for sale. Structured data: breadcrumbs on listings and community pages, listing facts for real homes for sale, and the business once its details are entered; never ratings. Outside production, everything says "do not index".
- **Browser protections:** a strict content security policy with a fresh one-time script code on every page view, HSTS, no framing, `nosniff`, a strict referrer policy and a restrictive permissions policy. The site loads nothing from other websites.
- **Policies:** privacy policy, terms of use and accessibility statement, written from how the site actually works (every company that processes data, retention periods, cookies, rights, complaints). Each is marked "Draft for review" until the review is recorded in `src/config/policies.ts`.
- **Launch check** (promised in ARCHITECTURE §5.7, not built until now): the production deployment build stops while any identity field is a placeholder, the policies are unreviewed, or the address is not https.
- **Retention:** a daily clean-up job applies the proposed retention periods, including the chat purge from Phase 11. Both scheduled jobs are in `vercel.json`, daily.
- **Dashboard sign-in limits** (deferred from Phase 10): Supabase counts attempts per network address, but our server is the one calling it, so its limits would have been shared by every visitor. The site now limits sign-in, authenticator code and password-reset attempts per visitor and per login.
- **Breach response:** `INCIDENT_RESPONSE.md`, with steps, key replacement, the PIPEDA reporting and record-keeping duties, and a contact list to fill in.

**Files created:** `supabase/migrations/20261212120000_consultation_retention.sql`, `src/app/(site)/consultation/page.tsx`, `src/components/site/consultation-form.tsx`, `src/app/(site)/privacy/page.tsx`, `src/app/(site)/terms/page.tsx`, `src/app/(site)/accessibility/page.tsx`, `src/components/site/policy-page.tsx`, `src/config/policies.ts`, `src/config/launch-check.ts`, `src/config/site.ts`, `src/features/leads/topics.ts`, `src/features/seo/structured-data.ts`, `src/components/site/structured-data.tsx`, `src/lib/security-headers.ts`, `src/lib/cron.ts`, `src/app/robots.ts`, `src/app/sitemap.ts`, `src/app/api/cron/retention/route.ts`, `vercel.json`, `INCIDENT_RESPONSE.md`, `tests/unit/seo-security.test.ts`, `tests/database/retention.test.ts`, `tests/browser/seo-security.spec.ts`

**Files changed:** `src/proxy.ts`, `next.config.ts`, the root layout and every public page's metadata, the contact, Sell and alert code, the dashboard's sign-in actions and `logins.ts`, `globals.css`, `playwright.config.ts`, `.env.example`, `tests/browser/connected/leads.spec.ts`, and the planning documents. Removed: the planned-page stand-in and its route.

**Decisions**
- Nonce-based script protection needs every page rendered per visit, so pages are no longer pre-built. Phase 14 measures the cost.
- Styles allow inline style attributes, which the maps use; styles cannot run code.
- `NEXT_PUBLIC_SITE_URL` is now `SITE_URL`. Next.js builds `NEXT_PUBLIC_` values into the code at build time, which gave one test server another's address and broke its same-site check; no browser code needs the address.
- Zod (form checks) was reaching browsers only because the forms imported topic lists from the same file. Moving the lists out removed it from browser files, which also stopped a blocked `eval` probe that Firefox reported.
- Both scheduled jobs run daily so they work on any Vercel plan; each lead alert is still tried at once.
- Policy text describes only what is built and tested. Legal conclusions are left to the brokerage and a lawyer.

**Tests**
- Lint, type check, production build and `npm audit` pass. No keys, secrets, server function names or form-checking code in the files sent to browsers.
- 153 unit and database tests pass, 2 skipped (live project). New: 10 for headers, the script rule, the launch check, structured data, and robots and sitemap in production mode; 7 for consultations, the retention clean-up and the sign-in limits.
- 346 browser tests pass, 2 skipped (the Firefox chat scans, as before). New, in each of Chrome, Firefox and WebKit: headers and a fresh script code on 13 pages with no blocked scripts; one title, description, heading and canonical address per page; indexing rules; robots and sitemap; structured data; the three policy pages with accessibility scans; the consultation page; a consultation journey with its alert; the clean-up job's access check; the sign-in lockout.
- Found and fixed by the tests: Zod's `eval` probe blocked in Firefox; the site address being built into the code, which broke the chat's same-site check on the second test server; the sign-in limits correctly locking out the dashboard tests, whose helper now clears the counters.

**Outstanding issues**
1. **Policy review:** the brokerage (and a lawyer where needed) must review the privacy policy, terms, accessibility statement, consent wording and `INCIDENT_RESPONSE.md`, then record the review in `src/config/policies.ts`.
2. **Retention periods** are still proposals; confirm them with the brokerage's record-keeping duties.
3. **Domain:** needed for `SITE_URL`, indexing and the sitemap.
4. **Rate limits trust the hosting platform's address header** (`x-real-ip`), which Vercel sets. On any other host, check that it cannot be supplied by visitors.
5. **Accessibility testing** by people who use assistive technology has not been done; the statement says so.
6. Earlier items remain: email and Anthropic accounts, the AI quality tests, a manual check of the chat in real Firefox, the photograph, identity, name clearance and legal review.

**Next:** Phase 14, testing and performance. Waiting for owner approval.

## Phase 14: Testing and performance (2026-12-09)

Approved by the owner. Measured on this Mac with demonstration data and the stand-ins; real visitor figures come only after launch.

**Completed**
- **Speed measured** on every main page in Chrome at phone size, with Lighthouse's mobile settings (slow 4G, a processor four times slower), median of three runs. Every page meets the targets: Largest Contentful Paint 0.69–0.77 s (home page 2.07 s, against 2.5 s), no layout shift, response to a tap 48–56 ms (against 200 ms), blocking time 20–29 ms. Full table in `TESTING_PLAN.md` §5.
- **Cost of per-visit rendering** (from the Phase 13 script rule): about 5 ms of server time per page, and under 50 ms each with 10 visits at once. Small. The database's response time will add to it once connected.
- **Fixed: the region map was sent twice.** Its outlines (80 kB) were drawn once for the shoreline and again for the land. The land now reuses the shoreline's outline. The home page went from 140 kB to 85 kB compressed, and community and property pages from about 130 kB to 73 kB. Screenshots before and after are pixel-identical in Chrome, Firefox and WebKit.
- **Fixed: the home photograph was downloaded at low priority**, competing with 11 script files. It is now requested first.
- **Fixed: Saved homes moved the page** (layout shift 0.055) when the "Loading" line was replaced by the empty-list message. Both now take the same space: shift 0.
- **Checked and left alone:** about 150 kB of the script on each page is React and Next.js. The site's own code is small (Ahmadi AI is 12 kB), so loading parts later would gain little. The map geometry was already simplified at its source; trimming it further saved little and would have been visible.
- **Tests added for the gaps in `TESTING_PLAN.md`:**
  - Every public page at all six planned widths.
  - Accessibility scans of the pages added in Phases 12 and 13.
  - One heading and a working skip link on every page.
  - Page-weight budgets.
  - Every rate limit at its exact edge, with a check that none is left untested.
  - The gate on every server action, so none can be called directly without its check.
  - Disguised, script-carrying, oversized and located photographs.
  - An automated scan of browser files for secrets. Until now this was done by hand.

**Files created:** `scripts/measure-performance.mjs`, `tests/browser/site-sweep.spec.ts`, `tests/browser/bundle.spec.ts`, `tests/database/rate-limits.test.ts`, `tests/unit/server-actions.test.ts`, `tests/unit/photo-upload.test.ts`

**Files changed:** `src/components/site/region-map.tsx`, `src/components/home/hero.tsx`, `src/components/search/saved-homes.tsx`, `TESTING_PLAN.md`, `PROJECT_PLAN.md` (its status line still said Phase 9)

**Decisions**
- Lighthouse was not installed. The browser reports the same speed figures, so the script reads them there, and the project avoids one more dependency to review. Accessibility and SEO, which Lighthouse would also score, were already covered by the axe scans and the SEO tests.
- The slow-4G emulation shares bandwidth equally between files and ignores priority, so the home page figure is pessimistic.
- The "page not found" page keeps its short form, with one heading and two links. It has no menu, so it needs no skip link (WCAG 2.4.1).
- Safari on a Mac moves between links with Option+Tab by default, so the WebKit keyboard test presses Option+Tab.

**Tests**
- Lint, type check, production build and `npm audit` (0 vulnerabilities) pass.
- 203 unit and database tests pass, 2 skipped (live project). New: 15 for rate limits, 27 for server-action gates and 8 for photo uploads.
- 399 browser tests pass, 6 skipped: the 2 Firefox chat scans, as before, and 4 file-reading checks that run once, in Chrome only. One new test failed on the first run in WebKit because of the Option+Tab rule above. After the fix it passed in all three engines.

**Outstanding issues**
1. **AI quality tests**, including whether the AI ignores instructions placed in a listing, need the Anthropic account and an approved budget (about $55).
2. **Speed on the real project:** database response time, and real visitor figures, after launch.
3. **Manual checks:** Safari and a real phone, VoiceOver, and the chat in real Firefox.
4. Earlier items remain:
   - The policy, consent and breach-plan reviews.
   - Confirming the retention periods.
   - The domain.
   - The address header outside Vercel.
   - Testing with assistive-technology users.
   - The email and Anthropic accounts.
   - The photograph, identity, name clearance and legal review.

**Next:** Phase 15, creative review. Approved.

## Phase 15: Creative review (2026-12-09)

Approved by the owner. Every public page was reviewed in full at phone (390 px) and desktop (1440 px) widths, plus the chat panel and the dashboard, against the brief and `DESIGN_SYSTEM.md`. The visual system holds up: one serif and one sans, navy, ivory and a little gold, no template patterns, and the map as the one signature. The fixes below are about details that had gone stale or looked unfinished. Decisions that belong to the owner are listed at the end.

**Completed**
- **The map's water lines showed stray ripples.** Lake Simcoe's shore and a small island appeared at the top of every map as ripples floating on dark ground, cut off by the frame. On wide frames, such as the property page, lines also ran up the straight edge where the map data stops, which is not a shore. The lines now belong to Lake Ontario only: they fade out going north, and just past each side of the view. Checked in Chrome, Firefox and WebKit on the home page, a community page, a property page, the search map and the GTA map.
- **The Ahmadi AI section on the home page:**
  - It said "Things you will be able to ask", and its owner note said the AI "is built in Phase 11 and is not available yet".
  - With the AI switched on, the heading now reads "Try asking". Each example question is a button that opens the chat with that question typed in. Nothing is sent until the visitor presses Send, and closing the chat returns focus to the question.
  - With the AI switched off, the public site hides the section instead of describing a chat that cannot open. The owner's preview keeps an updated note.
- **Consultation page on phones:** the form came after the steps *and* the contact details, about a screen and a half down. It now follows the steps, and the other ways to reach the agent come after it. The desktop layout is unchanged.
- **Out-of-date wording:**
  - The dashboard's empty Leads page said the forms were not "connected" yet.
  - The privacy, terms and accessibility pages showed "Version: 2026-12-12 draft", a date in the future. It now reads 2026-12-09.
  - A code comment still referred to Phase 11.

**Files created:** `src/components/advisor/ask-button.tsx`

**Files changed:** `src/components/site/region-map.tsx`, `src/components/home/sections.tsx`, `src/components/advisor/advisor.tsx`, `src/app/(site)/consultation/page.tsx`, `src/app/(admin)/admin/(dashboard)/leads/page.tsx`, `src/config/policies.ts`, `src/features/properties/service.ts`, `tests/browser/connected/advisor.spec.ts`, `DESIGN_SYSTEM.md`

**Decisions**
- **Map:** the fades are SVG masks drawn from the map's own view, so they work the same in every browser and need no new image files.
- **AI section:** the example questions fill in the message box but never send it. The chat still "opens only when pressed" (DESIGN_SYSTEM §5), and the visitor still sees the notice first.
- **Left alone:**
  - The dashboard sidebar looks cut off in full-page screenshots, but it is sticky and stays in place in a real browser.
  - The search map's soft edge shading was already there before this phase.
- **Consent version labels:** `contact-form-2026-12-11` and similar are internal labels stored with each consent record, never shown to visitors, so they keep their names.

**Tests**
- Lint, type check and the production build pass.
- 203 unit and database tests pass, 2 skipped (live project).
- New browser test, run in each of the three browsers: an example question opens the chat with that question typed in, sends nothing, and returns focus on closing.
- Full browser run: 397 passed, 6 skipped as in Phase 14, and 1 failed. The failure was the WebKit chat test for confirming a second request: the confirmation message took longer than 5 seconds. The 4 chat tests queued after it in that file did not run. The whole chat file was then run three times in WebKit: 21 of 21 passed. I treat it as a timing slip under load, not a fault. If it happens again, the wait should be lengthened.

**For the owner to decide** (feedback for this phase)
1. **The home page photograph** is still the temporary one, a stone house with holiday wreaths (DESIGN_SYSTEM §11). A permanent photograph should be chosen before launch.
2. **The About page heading** repeats the footer's line, "Your Property. Your Future. Our Commitment.", a few screens apart. Keep it as the brief's wording, or give the About page its own heading?
3. **The phone footer** is long, about one and a half screens: contact details, all pages, and all 19 communities. It could show only the contact details and main pages on phones.
4. Placeholders remain for the name, brokerage, portrait, contact details and biography. They need the real details and name clearance.

**Outstanding issues:** as listed for Phase 14 (accounts, reviews, domain, AI quality tests, manual checks).

**Owner feedback:** "Use your suggestions." Done the same day:
- **About page:** it has its own heading, "One agent, from first question to closing day.", so the positioning line appears once per page, in the footer.
- **Phone footer:** below 640 px it shows the contact details and the main pages in two columns. The 19 community links stay on wider screens and on the Communities page. On a phone the footer is now about one screen instead of one and a half.
- **Home page photograph:** three options are set out in DESIGN_SYSTEM §11, in order of preference: the Lake Ontario shore in Durham, a real Durham home with the owner's permission, or licensed stock of a named Durham place. No photograph was downloaded: choosing one needs the owner's decision and a licence check.
- **Tests after these changes:** lint, type check and build pass. 203 unit and database tests pass, 2 skipped. 402 browser tests pass, 6 skipped as before, and none fail. The WebKit timing slip did not recur.

**Next:** Phase 16, deployment. It needs your explicit approval, the brokerage's sign-off, and the hosting, database, email and Anthropic accounts.

## Phase 16: Deployment (prepared, 2026-12-09)

**Approved by the owner.** Everything that can be done without the owner's accounts, keys and decisions is done. The site is **not deployed**: no account was created, no key handled, nothing pushed.

**Done:**
- `DEPLOYMENT.md`: the launch, step by step, marking what is the owner's and what Claude does. It covers decisions and reviews, accounts, the two databases, email domain, secrets, GitHub, Vercel settings, a preview first, the domain, the launch itself, and rolling back.
- `vercel.json` runs the server code in Vercel's Montréal region (`yul1`). Vercel's default is Washington, D.C., which would contradict the privacy policy ("Canada for the website's server code"). A unit test keeps the two in step.
- The launch check now also refuses a production build without the agent's portrait, or with the temporary home photograph. A shared `AgentPortrait` component replaces the two placeholder boxes. Photo descriptions (`photos.ts`) are kept apart from the image files (`photo-files.ts`), so the build's configuration can read them.
- Proven: a local build with `VERCEL_ENV=production` stops and lists the 10 things still missing (7 identity fields, policy review, portrait, home photograph).
- `npm run test:smoke` (`tests/smoke/live.spec.ts`): read-only checks of a deployed site. Security headers on 12 pages; no placeholder, demonstration or draft text; nothing loaded from other websites; indexing only on production with a sitemap on the domain; dashboard needs a login and is not cached; daily jobs refuse strangers; Ahmadi AI on in production. Run against the local server: every check passes except the placeholder check, which correctly lists the 20 placeholders still showing.

**Tests:** lint, type check and build pass. 204 unit and database tests pass, 2 skipped (live-project test). 402 browser tests pass, 6 skipped as before.

**Waiting on the owner (DEPLOYMENT.md §1 to §7):** brokerage approval and identity details, policy review, portrait, home photograph, retention periods, domain, and the GitHub, Vercel, Supabase, Resend and (optional) Anthropic accounts.

**Next:** when the accounts exist, connect the development database and run the live-project test; then a preview deployment and the smoke checks; then launch with the owner's go-ahead.

## Owner changes: brokerage name and areas covered (2026-12-09)

**Brokerage name:** "Ahmadi Realty Inc.", as confirmed by the owner (sent as "Reality", corrected to "Realty" on the owner's answer). The other identity details are still placeholders.

**Areas covered.** The owner listed Durham Region, Toronto, Scarborough, Halton, Peel, Niagara, York, Waterloo Region and Oxford County, and chose: the whole site, not only the search box; and areas with their towns underneath.
- **Eight areas:** Durham Region, City of Toronto, York Region, Peel Region, Halton Region, Niagara Region, Waterloo Region, Oxford County. Scarborough sits under the City of Toronto, which it is part of, as before. Peel was listed twice.
- **Search:** each area is a choice ("All of Niagara Region") followed by its towns: 52 municipalities from Ontario's boundary data, plus Bowmanville, Courtice, Brooklin, Scarborough and North York. Choosing an area finds homes in all its towns. Ahmadi AI's search accepts the same choices.
- **Area pages** for the seven areas other than Toronto, whose existing guide serves as its area page. Everything on them is official data: the municipalities from the boundary data, and population and housing from the 2021 Census. No written descriptions were added, because each claim needs a source.
- **Community guides:** the 19 existing guides are unchanged. The new towns have no guide yet; they are search choices and are listed on their area page. Writing more guides is future work, one researched page at a time.
- **Maps:** rebuilt from the same official sources over the larger area, adding First Nations reserve lands as land. The 19 existing outlines and the Durham map are unchanged. The Communities page has a map of all eight areas.
- **Wording:** the home page, page descriptions, About page, structured data and Ahmadi AI's instructions name the new area. The footer lists the eight areas.
- **Database:** two new migrations. Existing rows keep their id, so no listing is detached. The first community migration is left as it was.
- **Lighter pages:** the place names (5 KB) are now separate from the outlines (138 KB, server only). Until now the whole 83 KB outline file reached browsers through the search form. Home page HTML went from 85 kB to 59 kB compressed.

**Known limit:** the boundary data is Ontario's, so the Niagara River's far bank is not drawn, and water lines run along Niagara's eastern edge.

**Tests:** lint, type check and build pass. Unit and database tests: 211 passed, 2 skipped. New tests cover area searches (both search versions agree for 162 searches, area searches included), the menus, the area pages' figures, and that no browser file imports the outlines. Browser tests: 408 passed, 6 skipped as before, none failed, with the three new area pages added to the page sweep and page-weight budgets.

**Data fetched:** Ontario's municipal, upper-tier and reserve boundaries (Ontario GeoHub service, Open Government Licence – Ontario), Canadian Geographical Names points, and 2021 Census division figures from Statistics Canada's service (Open Government Licence – Canada). These are the same sources and licences as before; the map credit already names them.

## Owner change: identity details (2026-12-09)

Entered as the owner supplied them: Abdul Qadeer Ahmadi, Real Estate Broker, 416-471-0680, qadeer.ahmadi425@gmail.com, 123 Brock St., and the biography. Only its spelling was corrected ("driven", "e-commerce", "entrepreneurial"); the claims are the owner's.

**For the owner to check before launch:**
- The address has no town or postal code. Commercial email needs a full mailing address (CASL), so the launch check now refuses an address without a Canadian postal code.
- The biography mentions a top rating at RE/MAX while the site names Ahmadi Realty Inc. as the brokerage. RECO requires advertising to show the brokerage the agent is registered with; check that this cannot mislead, and whether RE/MAX's name may be used.
- "Over two dozen home sales since 2023" and "top rating" must be provable from records (RECO, false or misleading advertising).

**Effects:** contact details are now real links (phone and email), and the home page describes the business to search engines (RealEstateAgent, the eight areas served, no ratings). Tests that expected placeholders now check the real values. The launch check still refuses: address without postal code, policy review, portrait, home photograph, https address.

**Tests:** lint and type check pass. Unit and database tests: 211 passed, 2 skipped. Browser tests: 405 passed in the full run; the 3 that failed (the home-page link check treated the new phone and email links as outside links) were fixed and pass, with the rest of their files: 84 passed.

**Address completed (2026-12-09):** "123 Brock St., Oshawa, ON L1K 4G4", as supplied by the owner. The launch check now lists only the policy review, the agent's portrait and the permanent home photograph (and the https address, set at deployment). Tests: 117 unit tests passed; 220 browser tests in the home page, page sweep, search-engine, pages and design-system files passed, 2 skipped.

**Brokerage changed (2026-12-09):** the owner gave "RIGHT AT HOME REALTY INC." as the name under the brand, then the office address "242 King St East Unit 1, Oshawa On, L1H 1C7". Read as: the agent's brokerage is Right At Home Realty Inc., written in ordinary capitals, and that is its office, replacing "Ahmadi Realty Inc." and "123 Brock St.". "Ahmadi Property" stays as the brand above it. The biography's mention of a top rating at RE/MAX now sits beside a different brokerage's name; the broker of record should approve that sentence. Tests: 211 unit and database tests passed, 2 skipped; 220 browser tests in the files that cover the header, footer, contact details and structured data passed, 2 skipped. Checked at 320 px: header and footer fit.

**Biography (2026-12-09):** at the owner's request, the sentence about a top rating at RE/MAX was removed, so the site names only the agent's own brokerage. The claim "over two dozen home sales since 2023" remains and must be provable. Tests: 211 unit and database tests passed, 2 skipped; 93 browser tests on the home page and main pages passed.

## Owner changes: home page background and the agent's portrait (2026-12-09)

**Home page:** the owner asked for an "elegant, professional" background. The temporary stone-house photograph (holiday decorations, pink sky) was removed; the hero is now solid navy with the gold-free line drawing of a house, which the design already had as its no-photograph state. The first screen downloads no image. The launch check no longer asks for a home photograph. A speed test now checks that the hero has no image; if a photograph returns it must again be preloaded.

**Portrait:** the owner supplied a PDF of a phone screenshot of his own advertisement. The embedded image (1080 x 2340) was cropped to a 4:5 portrait (456 x 570) with the ad's text, flag and app icons cut away. It is marked temporary: at that size it is soft on large and high-density screens, so the launch check asks for the original photograph.

**Tests:** lint and types pass. Unit and database: 211 passed, 2 skipped. Browser: 408 passed, 6 skipped.

**Home photograph in natural colour (2026-12-09):** at the owner's request ("real professional home pic ... with real color"), the hero shows a stone and dark wood house in Ottawa, Ontario (Eli Chamoun on Unsplash, Unsplash License, https://unsplash.com/photos/O-5-CGbQSUc; downloaded at 2400 x 1600 and recompressed to 773 kB). Chosen over others because it shows no house number and no seasonal decoration. From 1024px it fills the hero, with navy only behind the text: solid to just past the widest line, then fading, so the house keeps its colours. Below 1024px it sits above the text, untinted. Contrast measured against the brightest photo pixel behind each line, at 1024 to 2560px: at least 10.5:1 (4.5:1 needed). Tests: lint and types pass; 211 unit and database passed, 2 skipped; browser 411 passed, 6 skipped.

## Owner change: stock photographs on the demonstration homes (2026-12-09)

The owner asked for real photographs of houses on Ormond Drive, Oshawa, on the listing cards. Declined as asked: the demonstration cards carry invented prices and "For sale", so a photo of an identifiable real house would advertise a home that is not for sale (RECO requires the seller's written consent), and photos of those homes are not ours to use. The owner chose licensed stock photographs instead.

**What:** each of the 20 visible demonstration homes has a stock photograph of the same kind of building (Unsplash License, photographer credited), in `src/assets/photos/demo/` and `src/components/property/demo-photo.tsx`. Cards show "Stock photo" on the picture as well as "Demonstration property"; the detail gallery opens on the photograph, captioned "Stock photograph of a similar building, not this home" with the credit, followed by the drawings. The invented description now says the same. The four hidden test homes keep drawings.

**Checks made on every photograph:** no photograph taken in a town sits on a card in that town (four were taken in Oshawa: they are on the Bowmanville, Uxbridge-adjacent, Markham and Scarborough cards); readable house numbers were blurred (two photographs); a real Century 21 "For Sale" sign was cropped out of one; photographs with a holiday decoration, a business sign or licence plates in view were replaced; no photograph repeats the home page's.

**Also fixed:** gallery thumbnails had no positioning, so a photograph filling a thumbnail spread over the page. Real listing photographs would have done the same.

**Tests:** gallery tests updated for the extra picture and to check the stock-photo wording. Lint and types pass; unit and database 211 passed, 2 skipped; browser 411 passed, 6 skipped.

## Client preview (2026-12-09)

The owner wants to share the site with a client before launch. Added a third stage (`src/config/stage.ts`): on a Vercel preview, owner notes, the empty testimonials placeholder and the Ahmadi AI teaser are hidden, and a gold notice at the top says it is a preview and that the forms are not connected, with the agent's phone and email. Demonstration homes stay, labelled. On the owner's own computer nothing changes.

**Checked on a local preview build (VERCEL_ENV=preview, no keys):** every main page answers 200; no owner notes, testimonials or AI teaser; 24 "Demonstration property" labels on /properties; `X-Robots-Tag: noindex, nofollow` and robots.txt disallows all; submitting the contact form shows "This form is not connected yet". Unit tests for the three stages added. Lint and types pass; unit and database 214 passed, 2 skipped; browser 411 passed, 6 skipped. Not yet deployed: waiting for the owner's Vercel sign-in.

**Client preview published (2026-12-09):** Vercel project "ahmadi-property" (owner's account, signed in with GitHub). Vercel sends a project's first deployment to production; with the owner's approval that attempt was made and the launch check refused it as designed (policy review, original portrait, SITE_URL), so nothing went public. The preview then built (vercel.json now names the Next.js framework). The owner turned off Vercel Authentication for previews. Checked from outside, signed out: home, properties, a property page, contact, about, communities and an area page answer 200; preview notice shown, no owner notes, demonstration homes labelled, `X-Robots-Tag: noindex, nofollow`, robots.txt disallows all; the contact form says "This form is not connected yet". Address: https://ahmadi-property-2zh7l06ii-shinwary.vercel.app

## WhatsApp click-to-chat (2026-12-10)

The owner confirmed 416-471-0680 is on WhatsApp and asked for a WhatsApp button. Added plain wa.me links (`src/config/whatsapp.ts`, `src/components/site/whatsapp-button.tsx`): a "WhatsApp 416-471-0680" line in the contact details (contact, consultation, home page, footer, error page), a "Message on WhatsApp" button on the contact page and on property pages for homes that are for sale or pending, and a link in the preview notice. On a property page the suggested first message names the home; the visitor can change it before sending. Links open in a new tab with `rel="noopener noreferrer"`; the icon is our own drawing, not WhatsApp's logo. Nothing is sent automatically, so CASL consent is not engaged; the privacy policy gains a line saying the site only opens WhatsApp and does not see the conversation (part of the pending policy review).

**Not built (deliberately):** automated WhatsApp messages. They need the hosted database, a Meta business account with approved templates, and recorded consent; planned after launch.

**Checks:** unit tests for the link format and encoding; the homepage honesty test now accepts only `https://wa.me/14164710680` as an outside link and checks it opens in a new tab; a property-page test checks the suggested message names the home. Lint and types pass; unit and database 216 passed, 2 skipped; browser 414 passed, 6 skipped. Looked at on a local preview build (property page and contact page).

**Fixed preview address (2026-12-10):** at the owner's request, `https://ahmadi-property.vercel.app` now points to the latest preview (ahmadi-property-inbnkvlpl). Checked signed out: main pages answer 200, preview notice and WhatsApp button present, no owner notes, `noindex, nofollow`, robots.txt disallows all. Each later preview must be re-pointed (DEPLOYMENT.md).

## Logo (2026-12-10)

The owner supplied a logo (a ChatGPT image share link). Downloaded the 1536×1024 PNG, cropped it to the house, AHMADI, PROPERTY and REAL ESTATE (the tagline is left out: unreadable at header size, and the footer already sets it in type), made the white background transparent, and made a second version with ivory lettering for navy backgrounds: `src/assets/brand/logo.png` and `logo-on-navy.png`, 720×386. `IdentityMark` now shows the logo (alt "Ahmadi Property Real Estate") with "Right At Home Realty Inc." in plain text beneath it, as RECO requires; used in the header (preloaded), phone menu, footer, admin and the not-found page. Logo height 4rem, 4.5rem from 1024px. Looked at on phone and desktop, header and footer. The logo's orange is the owner's and is not in the site palette; it is used only inside the logo.

**Note for the owner:** the logo was made with an AI image tool. Before relying on it for signs or print, check the name is not too close to another brokerage's mark, and keep a high-resolution or vector (SVG) copy; this PNG is fine for the website.

Lint and types pass; unit and database 216 passed, 2 skipped; browser 414 passed, 6 skipped.

## Ahmadi AI, second brief (2026-12-10)

The owner sent a full chatbot brief. Inspected first: Ahmadi AI already existed from Phase 11 (server-side Anthropic calls, real database search with listing cards, buyer and seller qualification, a confirmation form as the only way a lead is saved, consent records, per-visitor and daily spending limits, the leads dashboard, Resend alerts), switched off until keys are set. Built the gaps; nothing was redesigned. Details: AI_AGENT_SPECIFICATION.md §13.

**Added:** the name with "Your Personal Property Advisor"; a dismissible invitation after about 6 seconds (once per session, nothing stored); the owner's greeting with six choices as fixed website text; the notice moved above the message box (sending or choosing is the agreement); renters (`qualify_tenant`, lead type `rental`, `rental_requirements`; the site lists homes for sale only and says so); callback requests with a preferred contact method (email, phone call, text, WhatsApp); the AI's conversation summary saved separately; dashboard and alert changes; three-dot typing indicator; instructions now limit agent facts to the published biography and forbid market statistics (prompt 2026-12-10.2). Migration `20261214120000_advisor_rentals_handoff.sql` (new table with the same access rules as the other personal-information tables; three columns on leads; `advisor_confirm`, `admin_leads`, `admin_lead` and `notifications_claim` replaced). Consent wording version `chat-contact-2026-12-10.2`. Privacy policy: contact preference and the AI summary mentioned (part of the pending review).

**Found and fixed while testing:** the chat panel's title was navy on navy (invisible), now ivory; the conversation area could not be scrolled from the keyboard (axe `scrollable-region-focusable`), now focusable; the chat panel had pulled the validation library into the browser, whose `eval` probe the strict script rule blocks in Firefox, so the contact methods moved to a library-free file; the invitation's wording contained "Ask Ahmadi AI", the chat button's own name, so it now says "Chat with Ahmadi AI".

**Tests:** unit tests for the tenant tool, the callback draft, the contact-method rule and the instructions; database tests for a rental callback lead and the new table's access rules (25 tables); browser tests (against the Anthropic, Supabase and email stand-ins: scripted replies in the real streaming format, never used by the site) for the greeting and choices, nothing stored before sending, a choice sending itself, the renter's answer, the callback form with WhatsApp needing a phone number, the saved lead, the invitation's timing and dismissal, and the dashboard's callback view. Lint and types pass; unit and database 221 passed, 2 skipped; browser 426 passed, 6 skipped, in Chrome, Firefox and Safari's engine. Screenshots checked at 1280 and 390 pixels.

**Not done, and why:** real AI conversations are not tested: that needs an Anthropic key and the owner's approval for the quality-test cost (AI_AGENT_SPECIFICATION.md §11). The chat is not on the client preview, because the preview has no database or AI key.

## Backend audit (2026-12-12)

The owner asked for a backend to be built for the finished frontend, starting with an audit. The audit found the backend already built (Phases 9 to 13) on the owner's preferred stack, but never connected to a real service.

**Files:** `BACKEND_AUDIT.md`, `FRONTEND_BACKEND_MAPPING.md`, `BACKEND_IMPLEMENTATION_PLAN.md`. No application code changed.

**Decision proposed:** keep the existing architecture, fix the gaps, then connect Supabase. Main gaps: photo uploads over Vercel's 4.5 MB limit (G1), publishing without a consent record (G2, reproduced locally), an incomplete migration list in the setup guide (G3, reproduced locally), and a launch check that ignores the backend (G4).

**Tests:** lint, types and build pass; 221 unit and database tests passed, 2 skipped. Browser tests not re-run (no code changed since the full run on 2026-12-10).

**Next:** Stage A of the plan. Waiting for owner approval.

## Backend Stage A: the gaps fixed (2026-12-12)

Approved by the owner. No accounts needed.

- **Photographs (G1):** files over 4 MB are made smaller in the browser before sending (`src/components/admin/shrink-photo.ts`), because Vercel refuses requests over 4.5 MB. The same limit now applies locally. Still to confirm on Vercel itself.
- **Consent (G2, G7):** a real listing cannot be published without a recorded consent covering all its advertising dates. A consent can be withdrawn in the dashboard, and the listing leaves the site at once unless another consent covers it. Migration `20261215120000_listing_safeguards.sql`.
- **Second login step (G6):** now required by the database for listings, photographs and testimonials too.
- **Launch check (G4):** stops a production build without the database, `HASH_SECRET`, `CRON_SECRET` or email settings. It names the setting, never its value.
- **Setup guide (G3):** lists every migration; a test keeps it complete.

**Found while testing:** one browser test read a photograph's size before it had loaded; it now waits.

## The owner's database design (2026-12-12)

The owner asked for nine tables. Most already existed, so the migration `20261216120000_schema_additions.sql` adds only what was missing: sale or rent, province, a viewing date and time, `updated_at` on four tables, one listing per MLS number, and read-only views that give six existing tables the requested names. Details: `DATABASE_SCHEMA.md`, sections 2, 4 and 15.

**Decisions:** no second copy of contact messages or admin emails; rentals cannot be published until the website can show them; no extra search indexes, because measuring showed no gain.

**Checked:** every requested column exists; visitors, staff, the owner, password-only logins and strangers each see only what they should. The access rules were then broken on purpose, and the tests failed as they should.

**Not done:** nothing was run against a real Supabase project, because none exists yet. The dashboard has no sale/rent choice and the viewing form has no date and time fields.

**Results for both sections above:** types and lint pass; 248 unit and database tests passed, 2 skipped (they need a real Supabase project). Browser: 426 passed, 6 skipped with the Stage A changes. Final full browser run with the new migration and connection work: 426 passed, 6 skipped.

## Supabase connection (2026-12-12)

The owner asked for the connection to be implemented. The packages, clients, migrations and access rules already existed. **No Supabase project exists yet, so nothing was connected to a real service.**

**Added:** `npm run db:check` (`scripts/check-database.mjs`, read-only, never prints keys); `SUPABASE_SETUP.md` (replaces the guide in `supabase/README.md`); time limits on database calls (`src/lib/supabase/timed-fetch.ts`); a dashboard error screen; the homepage no longer fails if testimonials cannot be read; `.env.example` now holds names only.

**Decision:** no browser-side Supabase client. The browser never talks to the database, and the security policy blocks it.

**Tested:** the check against the stand-in (real migrations and access rules): passes when set up correctly, and fails when visitors are granted access to leads, a migration is missing or the key is wrong. A silent database is abandoned after the time limit. The dashboard error screen has not been seen in a browser.
