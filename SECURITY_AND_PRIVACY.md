# Security and Privacy

Status: Phase 3 proposal, 2026-12-08. **This is planning research, not legal advice.** The brokerage, and a lawyer where needed, should review it before launch.

## 1. What we protect

| Asset | Main threats | Main protections |
|---|---|---|
| Leads and contact details | Data leak, staff misuse | Database policies, admin roles, multi-factor login, audit log, retention limits |
| Private listing details (exact address, sold price) | Accidental publication | Column restrictions, separate consent table, safe defaults |
| Admin accounts | Stolen passwords | Multi-factor login, no public sign-up, login rate limits |
| AI budget and behaviour | Abuse, manipulation | Rate limits, spending cap, restricted tools, visitor confirmation |
| Keys | Exposure in code or browser | Server-only variables, secret scanning, rotation |
| Reputation | False or out-of-date listings | Verification flag, consent dates, live reads |

## 2. Security controls

**Access**
- Admin identity and role are checked inside every admin page and action, and again by the database.
- Public sign-up is off. The owner invites admins.
- Removing an admin ends their sessions and marks them inactive, because deleting a login does not cancel tokens already issued.
- Built in Phase 10: every admin needs an authenticator app, and the whole dashboard requires the code. Login cookies are limited to `/admin`, unreadable by page scripts and secure on the live site. Sign-in and reset messages are the same whether or not an email has a login. Passwords need 12 characters. Reviewed in Phase 13: Supabase's own attempt limits count per network address, and the dashboard signs in through our server, so they see only the server. The site now limits sign-in, code and reset attempts per visitor and per login itself.

**Input**
- Every form, API and AI tool validates input on the server.
- Visitor text is always shown as plain text. No raw HTML from visitors, listings or the AI.
- State-changing requests check their origin.
- Uploads: allowed types, size limit, real file type check, re-encoding, random names, hidden photo data removed. Built in Phase 10 for listing photographs (15 MB, at least 1200 pixels, re-encoded as WebP without location or camera data). Sold listings' photographs stop loading at once, except for copies cached up to 5 minutes.

**Spam and abuse**
- Rate limits by hashed network address and visitor ID, plus a hidden trap field on forms.
- Add a CAPTCHA only if these prove insufficient.

**Browser protections**
- HTTPS only, strict content security policy, no framing, restricted permissions, safe referrer policy.
- Admin pages are never cached or indexed.

**Keys**
- Use Supabase publishable and secret keys. Supabase plans to deprecate its older `anon` and `service_role` keys in early 2027.
- `.env.local` is ignored by Git. `.env.example` lists names only.
- Never put a key in chat, a document, a log or a `NEXT_PUBLIC_` variable.
- If a key leaks: replace it first, then investigate.
- Built in Phase 9: the site refuses to start if a secret key is placed in a public setting; ESLint blocks the secret key outside leads, consent, notifications, the AI advisor and scheduled jobs; database code never reaches browsers (checked in the built files).

**Dependencies:** exact versions, committed lockfile, few packages, vulnerability check before each release.

**Backups:** daily on Supabase Pro, kept 7 days. Database backups do not cover stored images, so keep original photos separately. Test a restore before launch.

## 3. Privacy design

| Data | Purpose | Kept for (proposed) |
|---|---|---|
| Lead details | Answer the request, provide service | 24 months after last activity |
| Conversation, no lead | Continue the chat, fix problems | 30 days |
| Conversation linked to a lead | Context for the agent | 12 months |
| Saved homes | Remember saved homes | In the visitor's browser until they remove them. If moved to the database in Phase 9: 12 months after last use |
| Newsletter address | Send the newsletter | Until unsubscribed, then a do-not-contact record |
| Consent records | Prove consent | To be set with legal advice |
| Rate-limit records | Prevent abuse | 48 hours |
| Audit log | Accountability | 24 months |

The brokerage may have record-keeping duties that change these periods. **Confirm before launch.**

- Collect the minimum. Phone is optional. Never ask for government ID, banking details or protected characteristics.
- The owner can find, export, correct and delete a person's information from the dashboard.
- The privacy policy names each provider, its purpose and where it processes data.

### Service providers

| Provider | Receives | Location |
|---|---|---|
| Supabase | All stored data | Canada (Central) chosen for the database |
| Vercel | Requests in transit, technical logs | Montréal chosen for server code. Its network is global |
| AI provider | Chat messages, listing facts | May be outside Canada |
| Email provider (Resend) | Alert and confirmation emails | May be outside Canada |
| Map provider | Nothing. The map is the site's own drawing | None used. Review if a street map is added |
| Google Analytics | Usage data, if the visitor agrees | Outside Canada |

Lead alert emails say that a lead arrived and link to the dashboard. They do not contain the person's details.

### Cookies and analytics

- Essential cookies: admin login and chat. Saved homes use the browser's own storage, not a cookie. The Saved page sends the listing names to the site to fetch current details, and stores nothing.
- Google Analytics loads **only after the visitor agrees**. Declining is as easy as accepting.
- Never send names, emails, addresses or chat text to analytics.

### If there is a breach

Contain it, replace keys, record what happened, assess the risk of harm and get advice on notifying the Privacy Commissioner and the people affected. Written plan and contact list: `INCIDENT_RESPONSE.md` (Phase 13).

## 4. Rules and how the site meets them

### Real estate advertising (RECO, under TRESA)

| Guidance | Design |
|---|---|
| The brokerage must be clearly and prominently identified | Brokerage name in the header area and footer of every page, in the chat panel and in emails |
| Registered names and permitted terms must be used | Settings chosen from a fixed list. Launch blocked while blank |
| A name must not suggest an unregistered business trades in real estate | **The brand name needs clearance** |
| Advertising a property needs the owner's consent. Consents on sold homes must be written, with start and end dates | `property_consents` table, automatic hiding at expiry |
| Sold, before completion: seller's consent. After completion: buyer's consent. With price or terms: both | Listing hidden until the right consent is recorded. No sold prices in the first release |
| Statements must be accurate and verifiable | No superlatives, awards or statistics without a source |

### Email (CASL)

| Rule | Design |
|---|---|
| Marketing email needs express or limited implied consent, and the sender must be able to prove it | Separate unticked box, stored wording and time, confirmation email before the first newsletter |
| Implied consent from an inquiry lasts six months; from a transaction, two years | Not relied on. A lead is **not** added to the newsletter |
| Messages must identify the sender, with a mailing address and another contact method valid for 60 days | Required settings before any newsletter can be sent |
| Unsubscribe requests must be honoured within 10 business days | Immediate, one click, no login |

To confirm with legal advice: how CASL treats the confirmation email and replies to inquiries.

### Privacy (PIPEDA)

| Guidance | Design |
|---|---|
| The business stays responsible for data handled by its providers | Provider list, review of each provider's data terms |
| People should be told when data may be processed in another country and be accessible to its authorities | Short notice in the chat and forms, full text in the privacy policy |
| People should know they are using generative AI and be told the risks | Shown before the first message |
| Limit and schedule retention | Automatic deletion as listed above |

### Human rights

The AI rules are in `AI_AGENT_SPECIFICATION.md`, section 6. Listings and community pages follow the same rules: describe the property and place, never the preferred buyer or who lives nearby.

### Accessibility

Ontario's website rule (WCAG 2.0 AA) applies to businesses with 50 or more employees and to public bodies. The brokerage's size may matter. The site targets **WCAG 2.2 AA** regardless.

### Future MLS data

None is used in the first release. A feed, or the MLS and REALTOR marks, needs its own permission and review.

## 5. Sources and gaps

Read on 2026-12-08:
- RECO Bulletins [5.1](https://www.reco.on.ca/agents-and-brokerages/reco-bulletins/reco-bulletin-5-1-advertising-requirements), [5.2](https://www.reco.on.ca/agents-and-brokerages/reco-bulletins/reco-bulletin-5-2-permitted-terms), [5.3](https://www.reco.on.ca/agents-and-brokerages/reco-bulletins/reco-bulletin-5-3-advertising-online), [5.4](https://reco.on.ca/agents-and-brokerages/reco-bulletins/reco-bulletin-5-4-advertising-sold-property)
- [CASL, section 10](https://laws-lois.justice.gc.ca/eng/acts/E-1.6/section-10.html)
- Privacy Commissioner: [processing across borders](https://www.priv.gc.ca/en/privacy-topics/airports-and-borders/gl_dab_090127/), [generative AI principles](https://www.priv.gc.ca/en/privacy-topics/technology/artificial-intelligence/gd_principles_ai/)
- Ontario Human Rights Commission: [guide to the Code](https://www.ohrc.on.ca/en/book/export/html/10985)
- Ontario: [accessible websites](https://www.ontario.ca/page/how-make-websites-accessible)
- Anthropic: [retention](https://privacy.claude.com/en/articles/7996866-how-long-do-you-store-my-organization-s-data), [training](https://privacy.claude.com/en/articles/7996868-is-my-data-used-for-model-training)

Not fully verified:
1. Except for RECO Bulletins 5.1 to 5.3 and the accessibility page, these were read through a summarizing tool, so check exact wording before relying on it.
2. The text of [O. Reg. 567/05](https://www.ontario.ca/laws/regulation/050567) and the [Human Rights Code](https://www.ontario.ca/laws/statute/90h19). The site refused automated access. Read both by hand.
3. The CASL sender-identification and unsubscribe rules came from search summaries of [CRTC guidance](https://crtc.gc.ca/eng/com500/faq500.htm).
4. Record-keeping duties, breach notification details, and any RECO guidance on AI assistants.

## 6. Launch blockers

- [ ] Brokerage has approved the brand name, website and AI assistant in writing
- [ ] Registered names, terms and contact details entered and checked
- [ ] Privacy policy, terms and chat notice reviewed
- [ ] Retention periods approved
- [ ] Every admin uses multi-factor login
- [ ] Database policy tests pass
- [ ] No demonstration listings or placeholder text in production
- [ ] Consent recorded for every listing, photo and testimonial
- [ ] Restore from backup tested
- [ ] Spending limits set
- [x] Owner has approved deployment (Phase 16, 2026-12-09)
- [ ] The production build's launch check passes: identity details, policy review, agent's portrait, a permanent home photograph and the https address (`src/config/launch-check.ts`)
- [ ] The read-only checks pass against the live site (`npm run test:smoke`, DEPLOYMENT.md §10)

## Ahmadi AI, as built in Phase 11

- The browser sends only the new message. The conversation, drafts and limits live in the database, reached only through server functions using the secret key.
- The conversation cookie is HttpOnly, SameSite=Strict, limited to `/api/advisor`, and Secure on the live site. Requests that change something must come from the site's own pages.
- The visitor's network address is used only as a keyed hash (`HASH_SECRET`) for rate limits, and never stored.
- Message text is never written to logs. Errors record only their kind and status.
- Before the first message, visitors read that Ahmadi AI is an AI, that messages are stored for 30 days and processed by Anthropic, possibly outside Canada, and that they should not share sensitive information. The privacy policy (Phase 13) must say the same.
- A lead is saved only when the visitor presses Confirm on a form the AI never sees. The consent record stores the exact wording shown.
- [ ] Before launch: Anthropic account in the owner's name, a monthly spending limit there, and `AI_DAILY_BUDGET_USD` set.

## Leads and the newsletter, as built in Phase 12

- Every lead form shows the wording the visitor agrees to, and the consent record stores that exact wording and its version.
- The newsletter box is separate, never ticked in advance, and not needed to send a message. A lead is not added to the newsletter.
- Double opt-in: the only email before confirmation is the confirmation request. Confirming and unsubscribing each need a button press on our page, so email scanners that open links change nothing. Unsubscribing is immediate, needs no sign-in, and every newsletter email will carry the link and a `List-Unsubscribe` header.
- Every commercial email carries the sender identification from the identity settings (name, brokerage, mailing address, phone and email). The production build already refuses placeholders.
- The agent's alert email carries no contact details or message text, only a link into the dashboard.
- A hidden field catches automated senders; they are shown success and nothing is saved.
- The scheduled job is refused without `CRON_SECRET`, compared in constant time.
- [ ] Before launch: Resend account in the owner's name, the sending domain verified (SPF and DKIM), and `RESEND_API_KEY`, `EMAIL_FROM`, `LEAD_NOTIFICATION_EMAIL` and `CRON_SECRET` set.
- [x] The retry job is scheduled daily in `vercel.json` (Phase 13). More often needs a paid Vercel plan, to be checked at deployment.

## As built in Phase 13

- Browser protections: a content security policy on every page (scripts need a fresh one-time code; nothing loads from other websites; no framing; forms post only to the site), HSTS, `nosniff`, `X-Frame-Options: DENY`, a strict referrer policy, a restrictive permissions policy and a cross-origin opener policy. The form-checking library no longer reaches browsers.
- Privacy policy, terms and accessibility statement at `/privacy`, `/terms` and `/accessibility`, written from how the site works. Each shows "Draft for review" until `src/config/policies.ts` records who reviewed it and when; the production build refuses to run before then.
- The retention periods in §3 run daily through `retention_purge()`. They remain proposals until the owner confirms them.
- [ ] Before launch: retention periods confirmed with the brokerage; `INCIDENT_RESPONSE.md` contact list filled in.
