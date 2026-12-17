# Supabase set-up

The website already has what it needs to use Supabase: the two official packages (`@supabase/supabase-js`, `@supabase/ssr`), the database migrations, access rules, login and storage. What is missing is **your Supabase project and its keys**. Until then the site runs on demonstration homes before launch.

You do steps 1 to 5, because they involve creating an account and handling keys.

**Never paste a key into a chat, an email or a document.** Put keys only in `.env.local` on this computer, and in Vercel's settings.

## 1. Create two projects

At supabase.com, create an organization for the business, then two projects:

| Project | Region | Data |
|---|---|---|
| `ahmadi-property-dev` | Canada (Central) | Demonstration homes and test leads |
| `ahmadi-property` | Canada (Central) | Real data only. Create this one before launch |

Use a long, unique database password and keep it in a password manager. The free plan is fine for development. Production needs the Pro plan for backups (see `ARCHITECTURE.md`, section 10).

## 2. Turn off public sign-ups

In each project: Authentication, then Sign In / Providers. Turn off **Allow new users to sign up**. The owner invites admins from the dashboard.

## 3. Create the tables

In each project, open the SQL Editor and run every file in `supabase/migrations/`, one at a time, in filename order:

1. `20261208120000_core.sql`
2. `20261208120100_listing_search.sql`
3. `20261208120200_storage.sql`
4. `20261208120300_communities.sql`
5. `20261209120000_admin.sql`
6. `20261210120000_advisor.sql`
7. `20261211120000_leads.sql`
8. `20261212120000_consultation_retention.sql`
9. `20261213120000_areas.sql`
10. `20261213120100_area_search.sql`
11. `20261214120000_advisor_rentals_handoff.sql`
12. `20261215120000_listing_safeguards.sql`
13. `20261216120000_schema_additions.sql`

Run all of them. If one is missed the site may still seem to work while losing information. A test keeps this list complete.

Then, **in the development project only**, run `supabase/seed.sql`. It adds the demonstration homes. The production database refuses them.

(The Supabase command-line tool can do the same with `supabase db push`. It is not installed on this computer.)

## 4. Connect this computer to the development project

In the development project, open Project Settings, then API Keys. Copy `.env.example` to `.env.local` in the project folder and fill in:

| Setting | Where to find it |
|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | Project URL |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | The key starting `sb_publishable_` |
| `SUPABASE_SECRET_KEY` | The key starting `sb_secret_`. Server only |

The site checks these when it starts and refuses a secret key placed in a public setting.

## 5. Set up logins for the dashboard

In each project, under Authentication:

1. **URL Configuration:** set the Site URL to the site's address (`http://localhost:3000` for development) and add `<site address>/admin/auth/confirm` to the redirect URLs.
2. **Multi-Factor:** make sure the authenticator app (TOTP) is enabled.
3. **Email Templates:** in **Invite user**, make the link `{{ .SiteURL }}/admin/auth/confirm?token_hash={{ .TokenHash }}&type=invite`. In **Reset Password**, make it `{{ .SiteURL }}/admin/auth/confirm?token_hash={{ .TokenHash }}&type=recovery`.
4. **Your own login:** Users, then Invite user, with your own email. Then, in the SQL Editor, make that login the owner:

   ```sql
   insert into public.admin_users (user_id, display_name, role)
   select id, 'Your name', 'owner' from auth.users where email = 'your email';
   ```

5. Open the invitation email, choose a password, and set up your authenticator app. Invite colleagues from the dashboard's Admins page.

## 6. Check the connection

```bash
npm run db:check
```

It reads `.env.local`, only reads from the database, and prints PASS or FAIL for: the settings, the connection, that visitors cannot read private tables or the private price, that the later migrations were run, that photograph storage is private and that public sign-up is off. It never prints a key.

Then Claude can run the live-project test, which compares the real project with the demonstration data:

```bash
set -a; . ./.env.local; set +a; npm run test:unit
```

## 7. Hosting settings (Vercel)

In the Vercel project: Settings, then Environment Variables. Add the names from `.env.example`. Use the **development** project's values for Preview and the **production** project's values for Production. Mark `SUPABASE_SECRET_KEY`, `HASH_SECRET`, `CRON_SECRET`, `RESEND_API_KEY` and `ANTHROPIC_API_KEY` as sensitive. Redeploy after changing them. A production build stops if the database, secrets or email settings are missing.

## How the website connects

| Connection | File | Key | Used for |
|---|---|---|---|
| Visitor | `src/lib/supabase/public.ts` | Publishable | Public listings and testimonials. Visitor access rules apply |
| Signed-in admin | `src/lib/supabase/session.ts` | Publishable, plus the admin's login | The dashboard. The database checks the role and second login step |
| Server only | `src/lib/supabase/secret.ts` | Secret | Saving form requests, Ahmadi AI, alerts, inviting admins, daily jobs. Lint rules limit which files may import it |

**There is no browser connection, on purpose.** Forms and pages go through the website's server, so page scripts need no database address or key, and the security policy blocks direct calls. The publishable key is safe to expose, but the site does not need to send it to browsers.

A database call that does not answer is abandoned after 10 seconds (20 for saving and uploads). The visitor sees a plain "could not load" message; technical details stay in the server log.

## Changing the database later

Never edit a migration that has been run. Add a new file in `supabase/migrations/`. Anything that removes or rewrites data needs the owner's approval first.
