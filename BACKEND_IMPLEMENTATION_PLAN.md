# Backend Implementation Plan

Prepared 2026-12-12. **Stage A was approved and completed the same day. Stage B waits for the Supabase account.** Reasons are in `BACKEND_AUDIT.md`.

## 1. Recommended architecture

**Keep the existing one: Next.js on Vercel as the server, Supabase for the database, logins and photos.** It matches the preferred stack, is already written, and needs no new packages or separate backend server.

```
Visitor or admin
      |
Next.js on Vercel (Montréal): pages, server actions, /api
      |-- publishable key, visitor rules --> public listings
      |-- signed-in admin's own rights ----> dashboard
      |-- secret key, named modules only --> leads, newsletter, AI
      |
Supabase (Canada Central): PostgreSQL + Auth + Storage
      |
Resend: agent alerts, confirmations     Anthropic: Ahmadi AI (optional)
```

Rules that stay: browsers never hold a secret key, the database decides who sees what, and every change to it is a new migration.

## 2. Stages

Each stage ends with tests, a log entry and your approval.

**Stage A: fix the gaps (no accounts needed): done 2026-12-12**
1. G1: shrink photos in the browser before upload, to stay under 4.5 MB. The server still checks and re-encodes them.
2. G2: require a current seller consent, covering the advertising dates, before a real listing can be published.
3. G3: correct the migration list in `supabase/README.md`.
4. G4: make the launch check require the database, `HASH_SECRET`, `CRON_SECRET` and email settings.
5. G6: require the second login step in the database for listing, photo and testimonial changes.
6. G7: add a "withdraw consent" control, which takes the listing off the site.

Database work is in one new migration, `20261215120000_listing_safeguards.sql`. Each fix gets a test that fails without it.

**Stage B: connect development (needs Supabase)**
1. You create the development project and enter the keys (§3).
2. Apply all 13 migrations and the demonstration homes.
3. Run the live-project test. Then check by hand: login with authenticator, a listing with photos, each form, and a lead in the dashboard.

**Stage C: email (needs Resend and a domain)**
1. You verify the domain and enter the key.
2. Check the alert email, newsletter confirm and unsubscribe, admin invitation and password reset.

**Stage D: connected preview**
1. Set the development keys in Vercel for Preview only and deploy.
2. Run the smoke tests. Upload a large phone photo on Vercel itself, to prove G1 is fixed there.

**Stage E: Ahmadi AI (optional, needs Anthropic)**
Run the AI quality tests (about $55, separate approval) before switching it on.

**Stage F: production**
Create a separate production project, with no demonstration data. Test a backup restore, then follow `DEPLOYMENT.md`. Launch needs your explicit approval.

## 3. Accounts and credentials

Create these yourself, in the business's name, with two-step login on. **Never paste a key into the chat.** Enter keys in `.env.local` on this Mac and in Vercel's settings.

| Account | Needed for | Cost | You collect |
|---|---|---|---|
| **Supabase** | Stage B | Development: free, but pauses after about a week of low activity. Production: Pro, from $25 a month, with daily backups kept 7 days | Project URL, publishable key, secret key |
| **Resend** | Stage C | Plan to be confirmed at sign-up | API key |
| **Domain** (`ahmadiproperty.ca` or other) | Stage C, launch | Yearly fee; confirm with the registrar | DNS access |
| **Vercel** | Have it (Hobby) | Pro, about $20 a month, is expected for a business site. Confirm Vercel's commercial-use terms | Nothing new |
| **GitHub** (private) | Recommended now, as a backup | Free | Repository address |
| **Anthropic** | Stage E, optional | Pay per use, with a spending limit | API key |

You also create two random secrets, `HASH_SECRET` and `CRON_SECRET` (`DEPLOYMENT.md` §5), and choose the inbox for lead alerts.

Supabase prices: [supabase.com/pricing](https://supabase.com/pricing), checked 2026-12-12. Vercel's price is from this project's notes of 2026-12-08. Confirm both when signing up.

## 4. Decisions for the owner

| Question | Recommendation |
|---|---|
| Should the site list homes for rent? | Decide before entering real listings: it changes the listing form, search and price display |
| Email visitors when their request arrives? | Yes, after Stage C. Short, and no marketing |
| Email visitors when an appointment is confirmed? | Yes, after Stage C |
| Send newsletters from the dashboard? | Later. Sign-up and consent work first |
| Edit community and page text in the dashboard? | Later. It rarely changes |
| Visitor accounts? | No. Saved homes work without collecting personal information |
| Board or CREA listing feed? | Later, after written approval from the board or brokerage |

The two visitor emails are small additions. Rentals and newsletter sending are larger pieces of work and would be planned separately.

## 5. Will not be done

- No redesign, no deleted code, no replacement of working features.
- No edits to existing migrations.
- No real personal data in development.
- No public deployment, push or paid test without your approval.

## 6. Finished when

1. Every row in `FRONTEND_BACKEND_MAPPING.md` has been tested against the real development project.
2. G1 to G7 are fixed, each with a test. (G5 is Stage B itself.)
3. A visitor cannot read private data on the real project, shown by the live-project test.
4. All existing tests still pass.
