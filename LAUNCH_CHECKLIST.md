# Launch checklist

The site will not go live until everything below is done. This is on purpose: `src/config/launch-check.ts` stops every production build on Vercel while anything is missing, and the current live page stays up. Preview builds are not blocked.

Never paste a key or password into a chat, an email or this file. Keys go only in Vercel's settings (and `.env.local` on your own computer).

## 1. Legal pages reviewed

The privacy policy (`/privacy`), terms (`/terms`) and accessibility statement (`/accessibility`) are drafts.

- [ ] The brokerage (Right At Home Realty Inc.), and a lawyer where needed, reads all three pages and approves them or asks for changes.
- [ ] After that approval, fill in `src/config/policies.ts`: `reviewed: true`, who approved (`reviewedBy`) and the date (`date`, as `YYYY-MM-DD`). Only do this after a real review.

## 2. Agent photo

Done. No full-size original exists, so the owner accepted the current portrait for launch on 2026-12-17. If a larger, professional photo turns up later, replace `src/assets/photos/agent-portrait.jpg` and update its description in `src/config/photos.ts`.

## 3. Database (Supabase)

Full steps: `SUPABASE_SETUP.md`.

- [ ] Create a production project at supabase.com (Canada region).
- [ ] In its **SQL Editor**, run every file in `supabase/migrations/`, one at a time, in filename order.
- [ ] Do **not** run `supabase/seed.sql` in production (it holds the demonstration homes).
- [ ] Under **Authentication**, set the Site URL and redirect URL, turn on the authenticator app, set the email templates, and invite your own login (section 5 of `SUPABASE_SETUP.md`).
- [ ] Under **Authentication → SMTP**, use Resend's SMTP details so login emails are delivered.

## 4. Email (Resend)

- [ ] Create a Resend account, add your domain under **Domains**, and add the DNS records it shows until the domain is verified.
- [ ] Create one API key with "Sending access" only.

## 5. Vercel settings

Add these in Vercel: team **shinwary** → project **broker** (the one linked to this repository) → **Settings** → **Environment Variables**. Tick **Production** for each and click **Save**.

| Name | What it is | Where to get it |
|---|---|---|
| `SITE_URL` | The site's address, starting `https://` | Your domain, or the Vercel address until you have one |
| `NEXT_PUBLIC_SUPABASE_URL` | The database address | Supabase → Project Settings → API Keys → Project URL |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | The public database key | Same page, the key starting `sb_publishable_` |
| `SUPABASE_SECRET_KEY` | The private database key | Same page, the key starting `sb_secret_` |
| `HASH_SECRET` | A random password, 32+ characters | In Terminal: `openssl rand -base64 48` |
| `CRON_SECRET` | A *different* random password | Run the same command again |
| `RESEND_API_KEY` | Lets the site send emails | Resend → API Keys |
| `EMAIL_FROM` | Sender of the alerts | e.g. `Ahmadi Property <website@your-domain>` (a domain verified in Resend) |
| `LEAD_NOTIFICATION_EMAIL` | Where new-lead alerts go | The agent's inbox |

Optional, only to turn on the Ahmadi AI chat: `ANTHROPIC_API_KEY` (console.anthropic.com) and `AI_DAILY_BUDGET_USD` (a daily limit, e.g. `5`). Leave `AI_PROVIDER` and `AI_MODEL` empty. Never set `ANTHROPIC_BASE_URL` or `RESEND_BASE_URL`.

## 6. Go live

- [ ] Merge the pull request into `main`, or redeploy `main` in Vercel. If anything above is still missing, the build log lists exactly what.
- [ ] Optional: connect your own domain in Vercel → **Settings** → **Domains**, then update `SITE_URL` and the Supabase Site URL to match.

More detail: `DEPLOYMENT.md`.
