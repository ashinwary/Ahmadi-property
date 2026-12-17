# Ahmadi Property Real Estate: Project Plan

Status: **Phases 1 to 15 complete. Phase 16 (deployment) approved and prepared; launch waits on the owner's steps in `DEPLOYMENT.md`.** Every page, the property search, the dashboard, Ahmadi AI, lead capture, the newsletter, SEO, security headers and policies are built and tested on this computer with demonstration data and stand-ins. Nothing is deployed. Launch needs the accounts, reviews and decisions listed in `DEVELOPMENT_LOG.md`.

This plan summarizes the owner's master brief. Where they differ, the brief wins.

## 1. Goal

A premium real estate website for an agent serving Durham Region, the GTA, Niagara, Waterloo Region and Oxford County (eight areas since 2026-12-09). It must generate qualified buyer and seller leads, show manually managed listings, offer a working AI property advisor, and be run by the owner without programming.

Positioning line: "Your Property. Your Future. Our Commitment."

## 2. Environment audit (2026-12-08)

| Item | Finding | Effect |
|---|---|---|
| Project folder | Empty | Clean start, nothing to migrate |
| Mac | Apple silicon, macOS 26.7.3, 8 GB RAM, 238 GB free | Enough for Next.js. Tight for Docker, so avoid a local Supabase stack |
| Git | 2.50.1 installed | Ready. No repository created yet |
| Node.js and npm | Not installed at audit. **Node 24.23.0 installed in Phase 4** | Ready |
| Docker, Homebrew, GitHub, Vercel and Supabase CLIs | Not installed | Not needed yet. Add only when a phase requires one |
| Browsers | Chrome, Firefox, Safari | Good for cross-browser checks |
| Network | npm, Node.js and GitHub reachable | Packages can be installed |
| Brand assets, photos, listings, credentials | None supplied | Placeholders until provided |

## 3. Proposed stack

Latest versions on npm on the audit date. Exact versions get pinned when the project is created.

| Area | Choice | Latest |
|---|---|---|
| Runtime | Node.js 24 LTS | 24.23.0 |
| Framework | Next.js, React | 16.5.1, 19.3.1 |
| Language | TypeScript, strict mode | 7.0.2, but **use 6.0.3** |
| Styling | Tailwind CSS | 4.3.5 |
| Animation | `motion` (the current name of Framer Motion) | 15.0.2 |
| Database, auth, images | Supabase: PostgreSQL, Auth, Storage | supabase-js 2.120.0 |
| Validation | Zod | 4.6.7 |
| Email | Resend | 6.43.0 |
| Testing | Playwright, axe | 1.65.2, 4.14.1 |
| Hosting | Vercel | n/a |
| AI provider | Claude recommended, owner to decide. Behind our own provider interface | n/a |
| Maps | The site's own region drawing. No street map in the first release | n/a |

- Node 24 over 26: some packages need Node 22 or later, and 24 is the more settled LTS line.
- TypeScript 7 is not yet supported by the Next.js linting packages, which need a version below 6.1 (checked in Phase 3).

## 4. Key early decisions

1. **Catalogue before database.** The brief builds search (Phase 7) before the database (Phase 9). Pages will read listings through one data interface. It starts with labelled demonstration records and switches to Supabase in Phase 9 without rewriting pages.
2. **One search function.** The website and the AI advisor use the same server-side property search, so a status change affects both.
3. **Hosted development database.** Use a separate Supabase project for development, because this Mac has 8 GB RAM and no Docker. Choose a Canadian region if available.
4. **The server enforces the rules.** Consent, lead saving, booking status and listing visibility are checked in code, not left to the AI prompt.
5. **Extra tables.** Phase 3 added 12 supporting tables to the brief's 12. See `DATABASE_SCHEMA.md`.

## 5. Ontario compliance findings

Read from RECO's own bulletins on 2026-12-08. They are guidance, not legal advice. **The brokerage should review the site before launch.**

| RECO guidance | What it means for this project |
|---|---|
| Agents may not advertise unless the brokerage is clearly and prominently identified | Brokerage name in the **header area and footer of every page**, not only on a legal page |
| The brokerage name must match its RECO registration and carry "brokerage" or "real estate brokerage" | Required setting, checked before launch |
| The agent's registered name must be used, with a permitted term | Required setting. "REALTOR®" only for CREA members in good standing |
| An individual agent's website is treated as a brokerage website, and the brokerage shares responsibility | Get the brokerage's approval, including for the AI advisor |
| A website must not give the impression that an unregistered name trades in real estate | **"Ahmadi Property Real Estate" could be read as a brokerage. Clear the name with the brokerage or RECO before finalizing the logo or domain** |
| Identifying a property needs the owner's consent, and content must come down when consent ends | Add consent and consent-expiry fields to each listing |
| Revealing contract terms such as a sold price needs consent from all parties | Sold prices hidden by default |
| Names and photos of buyers need written consent | Record consent for each testimonial |
| Claims must be factual and verifiable | No invented awards, statistics or superlatives |

Sources:
- https://www.reco.on.ca/agents-and-brokerages/reco-bulletins/reco-bulletin-5-1-advertising-requirements
- https://www.reco.on.ca/agents-and-brokerages/reco-bulletins/reco-bulletin-5-2-permitted-terms
- https://www.reco.on.ca/agents-and-brokerages/reco-bulletins/reco-bulletin-5-3-advertising-online

Phase 3 added RECO Bulletin 5.4, CASL, privacy, human rights and accessibility. Findings, sources and remaining gaps are in `SECURITY_AND_PRIVACY.md`. All are checked again in Phase 13.

## 6. Roadmap

Each phase ends with a summary, changed files, decisions, test results, open issues and the next phase.

| # | Phase | Main result | Needs from the owner |
|---|---|---|---|
| 1 | Audit | This plan, `SKILLS.md`, `DEVELOPMENT_LOG.md` | Approval |
| 2 | Skills | Approved skills reviewed, installed, verified | Approval of the list in `SKILLS.md` |
| 3 | Architecture | `ARCHITECTURE.md`, `DATABASE_SCHEMA.md`, `AI_AGENT_SPECIFICATION.md`, `SECURITY_AND_PRIVACY.md`, `TESTING_PLAN.md`, first `DESIGN_SYSTEM.md` | Answers in section 7 |
| 4 | Brand and design system | Project created; colours, type, components; completed `DESIGN_SYSTEM.md` | Node.js installed; logo and photos if available; design approval |
| 5 | Homepage | Navigation and all homepage sections, responsive | Feedback |
| 6 | Main and community pages | Buy, Sell, About, Contact; 11 Durham and 8 GTA pages | Agent bio; verified local facts |
| 7 | Catalogue and search | Filters, sorting, grid, list, map, favourites | None (demonstration listings) |
| 8 | Property details | Gallery, map, similar homes, viewing request | None |
| 9 | Database and backend | Schema, access policies, storage, login (done) | Supabase account |
| 10 | Admin dashboard | Listings, photographs, leads, notes, appointments, testimonials, admins (done; settings and community text deferred) | Feedback; Supabase project |
| 11 | AI advisor | Streaming chat with validated tools and real search (done; tested with stand-ins, quality tests need the account and an approved budget) | AI provider account and spending limit |
| 12 | Leads and notifications | All lead forms, consent records, owner alerts (done; tested with stand-ins, real email needs the account) | Email provider account; notification address |
| 13 | SEO, security, privacy | Metadata, sitemap, policies, security review (done; policies are drafts awaiting review) | Domain; policy review |
| 14 | Testing and performance | Full browser, access-policy, AI and speed tests | None |
| 15 | Creative review | Final design pass | Feedback |
| 16 | Deployment | Production launch | **Explicit approval**, brokerage sign-off, hosting account |

The 19 community pages need original, verified content. A page without enough of it stays unpublished, to avoid thin or duplicate pages.

## 7. Information needed

**Still open from Phase 3** (item 3 matters before logo work in Phase 4)
1. Agent's full name as registered with RECO, and registration type (salesperson or broker).
2. Brokerage name exactly as registered.
3. Whether the brokerage has approved the name "Ahmadi Property Real Estate" and an agent-run website.
4. Approval of the recommended AI provider, or another choice. Phase 11 was built for Claude, as recommended, behind a small interface that allows another provider; the owner's Anthropic account is still needed.

**Before launch**
5. Public phone, email and office address, and the address for lead alerts.
6. Logo, agent portrait, bio, and photos you have the right to use.
7. Real listings with owner consent, and testimonials with written consent.
8. Domain name.
9. Accounts in the owner's name for Supabase, the AI provider, email and hosting. Keys go into environment variables, **never into chat or these documents**.

## 8. Main risks

| Risk | Response |
|---|---|
| Brand name implies a brokerage | Clear it before Phase 4 design work |
| AI invents listings or gives advice it should not | Listings come only from database results; server-side checks; dedicated tests |
| AI uses protected characteristics to steer housing choices | Search tool has no such filters; explicit tests |
| Running costs (AI, database, email, hosting) | Confirm current pricing before each signup; rate limits and a spending cap |
| Few real listings at launch | Honest empty states; demonstration listings never shown as real or left in production |
| Personal information exposed | Access policies on every table, minimal collection, set retention periods |
| Scope is large | One phase at a time, with approval between phases |
