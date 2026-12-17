# Deployment

Status: Phase 16, 2026-12-09. Deployment is approved by the owner, but the site cannot launch yet: the steps marked **Owner** need accounts, decisions or reviews that only the owner can provide. The production build checks the most important ones itself and refuses to run until they are done (`src/config/launch-check.ts`).

**Never paste a key, password or secret into a chat, an email or a document.** Keys go only into Vercel's settings, or `.env.local` on this computer.

The order matters: each step needs the ones before it.

## 1. Decisions and reviews (Owner)

These need no accounts. The production build refuses to run until items 1 to 4 are done.

1. **Name and identity:** brand name cleared, and the brokerage's written approval of the name, the website and Ahmadi AI (SECURITY_AND_PRIVACY §6). Then send these to Claude in the chat. They are public business details, not secrets: the agent's registered name and permitted title, the brokerage's registered name, phone, email, office address and a short biography. Claude enters them in `src/config/identity.ts`.
2. **Policies reviewed:** the brokerage, and a lawyer where needed, review the privacy policy, terms, accessibility statement, the consent wording and the chat notice. Tell Claude who reviewed them and on what date; it is recorded in `src/config/policies.ts`, and the "Draft for review" notices disappear.
3. **Agent's portrait:** a recent professional photograph you agree to publish. Claude adds it to `src/assets/photos`, `photos.ts` and `photo-files.ts`.
4. **Home page photograph:** choose one of the options in DESIGN_SYSTEM §11, with its licence or permission. Claude adds it the same way and measures text contrast on it.
5. **Retention periods** confirmed against the brokerage's record-keeping duties (SECURITY_AND_PRIVACY §3), and the contact list in `INCIDENT_RESPONSE.md` filled in.
6. **Domain:** buy it, or choose the one you have (for example `ahmadiproperty.ca`). Keep access to its DNS settings.

## 2. Accounts (Owner)

Create each in the business's name, with multi-factor login switched on. Claude does not create accounts.

| Service | Plan | Why |
|---|---|---|
| GitHub | Free, **private** repository | Vercel deploys from it |
| Vercel | Pro (about $20 a month). The free plan's terms are for personal, non-commercial use: check before choosing | Runs the website |
| Supabase | Pro for production (from $25 a month), free for development. Region **Canada (Central)** | Database, logins, photo storage, daily backups |
| Resend | Free tier is enough to start | Lead alerts, newsletter confirmation, dashboard login emails |
| Anthropic | Pay per use, with a **monthly spending limit** set in the console | Ahmadi AI. Optional: the site works without it, and the chat stays hidden |

Prices are from provider pages on 2026-12-08 (ARCHITECTURE §10). Confirm them when signing up.

## 3. The databases (Owner, with Claude checking)

Follow `supabase/README.md` for **both** projects: development first, then production. Do not run `seed.sql` (demonstration homes) in production; the production database refuses them anyway. In the production project's Authentication settings, the Site URL is `https://<your domain>`.

Login emails (invitations, password resets) are sent by Supabase. Its built-in sender is for testing only and sends very few emails, so in production set Authentication → SMTP to Resend's SMTP details (step 4).

When the development project is ready, tell Claude; it runs the live-project test against it.

## 4. Email (Owner)

In Resend, add the domain and create the DNS records it shows (SPF and DKIM) at your domain's DNS provider. Wait until Resend shows the domain as verified. Create one API key with sending access only.

## 5. Two secrets (Owner)

The site needs two long random values. On this Mac, run this twice in Terminal and keep each result only long enough to paste it into Vercel (step 7):

```bash
openssl rand -base64 48
```

The first is `HASH_SECRET` (turns visitors' network addresses into codes for rate limits). The second is `CRON_SECRET` (lets only Vercel's scheduler run the daily jobs). Use different values, and different ones again for Preview.

## 6. Put the code on GitHub (Owner, then Claude)

Create an empty **private** repository on GitHub. Then tell Claude its address and that it may push: Claude adds it as the remote and pushes the `main` branch. Nothing is pushed until you say so.

## 7. Create the Vercel project (Owner)

1. In Vercel: Add New → Project → import the GitHub repository. Framework: Next.js. Leave the build settings as they are.
2. **Region:** `vercel.json` already sets the server code to run in Montréal (`yul1`), as the privacy policy says. Do not change it.
3. **Environment variables.** Names are in `.env.example`; values come from the accounts above. Set them separately for each environment:

| Variable | Production | Preview |
|---|---|---|
| `SITE_URL` | `https://<your domain>` | The preview's stable branch address, from Vercel's Deployments page |
| `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_SECRET_KEY` | Production project | Development project |
| `HASH_SECRET`, `CRON_SECRET` | From step 5 | Different values |
| `RESEND_API_KEY` | From step 4 | Same key, or none |
| `EMAIL_FROM` | `Ahmadi Property <website@<your domain>>` | Same |
| `LEAD_NOTIFICATION_EMAIL` | The inbox that should receive lead alerts | Your own test inbox |
| `ANTHROPIC_API_KEY`, `AI_DAILY_BUDGET_USD` | Only if Ahmadi AI is to be on. Start with a small budget, such as `5` | Same key, a smaller budget |

Leave `AI_PROVIDER` and `AI_MODEL` empty to use the defaults. **Never** set `ANTHROPIC_BASE_URL` or `RESEND_BASE_URL`: they exist only for the test stand-ins, and the site refuses them in production.

## 8. Preview first (Owner, then Claude)

Push to any branch other than `main`, or open a pull request, and Vercel builds a preview connected to the development database. It is never indexed by search engines.

Then run the read-only checks against it:

```bash
SMOKE_URL=https://<preview address> SMOKE_EXPECT=preview npm run test:smoke
```

They load pages only: nothing is submitted or saved. Then, with a test email address, try each form, the newsletter (confirm and unsubscribe), a dashboard login with an authenticator, adding a listing with a photo, and the chat if it is on. Check that the alert email arrives.

## 9. Domain (Owner)

In Vercel: Project → Settings → Domains → add the domain, and create the DNS records Vercel shows. Vercel issues the https certificate. Then set the same address in Supabase's production Site URL and redirect URLs (`supabase/README.md` §5).

## 10. Launch (Owner approves, Claude can trigger)

Merging to `main` deploys production. The production build runs the launch check first and stops with a list of anything still missing, including the database, the two secrets and the email settings. When it succeeds:

```bash
SMOKE_URL=https://<your domain> SMOKE_EXPECT=production npm run test:smoke
```

This checks the security headers, that no placeholder or demonstration text is visible, that nothing loads from other websites, that search engines may index the site and the sitemap uses the domain, that the dashboard needs a login, that the daily jobs refuse strangers, and that Ahmadi AI is on if you set it up.

Then:
- Invite yourself as owner (`supabase/README.md` §5), set up your authenticator, and add the first real listing only with the seller's advertising consent and the brokerage's details.
- Send one real enquiry to yourself and check the alert.
- In Vercel → Settings → Cron Jobs, check both jobs are listed. The next day, check they ran.
- Test a restore of the production database from a backup (SECURITY_AND_PRIVACY §6).
- Optional: add the site to Google Search Console and submit `/sitemap.xml`.

## 11. If something goes wrong

- **Undo a release:** Vercel → Deployments → choose the previous production deployment → Instant Rollback. Database changes are not undone by this. Migrations only add, so the previous version keeps working with them.
- **Turn Ahmadi AI off at once:** remove `ANTHROPIC_API_KEY` in Vercel and redeploy. The chat button disappears and the rest of the site is unaffected.
- **A key may have leaked:** follow `INCIDENT_RESPONSE.md`.

## What Claude can and cannot do here

Claude can enter the identity details and the review record, add photographs, push to GitHub and merge to `main` when you say so, and run the smoke checks and the live-project test. Claude does not create accounts, handle keys or passwords, change DNS, or approve the launch: those are yours.

## Sharing a preview with a client (before launch)

A Vercel **preview** deployment (not production) shows the site as a visitor would, with the demonstration homes labelled, and a gold notice at the top: "Preview for review. Forms are not connected yet", with the agent's phone and email. Owner notes, the empty testimonials section and the Ahmadi AI teaser are hidden (`src/config/stage.ts`). It is never indexed (`X-Robots-Tag: noindex` and `robots.txt` disallow all). No keys are needed: without a database the forms say "This form is not connected yet. Nothing was sent or saved."

1. **Owner:** create a Vercel account (Hobby is enough) and sign in on this Mac with `npx vercel login`, which opens the browser. No token is pasted anywhere.
2. **Claude:** `npx vercel deploy` from the project folder (a preview by default, never `--prod`), then checks the address before it is shared.
3. Every later `npx vercel deploy` gives a new address; the project's stable preview address is on Vercel's Deployments page.

**Fixed client address:** `https://ahmadi-property.vercel.app`. After each preview deploy, point it at the new deployment:
`npx vercel@68.9.0 alias set <new deployment address> ahmadi-property.vercel.app`, then check it signed out. At launch this name can be removed once the real domain is connected.
