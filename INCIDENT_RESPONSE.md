# Incident Response Plan

Status: Phase 13 draft, 2026-12-12. **Planning, not legal advice.** The brokerage, and a lawyer where needed, should review it before launch. Keep a printed copy: during an incident the website or dashboard may be unavailable.

## 1. Contacts

Fill these in before launch. Square brackets are placeholders.

| Role | Name | How to reach |
|---|---|---|
| Owner (decides and leads) | [Name] | [Phone, email] |
| Brokerage contact (broker of record or delegate) | [Name] | [Phone, email] |
| Technical help (whoever maintains the site) | [Name] | [Phone, email] |
| Lawyer or privacy adviser | [Name] | [Phone, email] |
| Supabase (database) | Support | Dashboard, Support |
| Vercel (hosting) | Support | Dashboard, Help |
| Anthropic (Ahmadi AI) | Support | Claude Console, Support |
| Resend (email) | Support | Dashboard, Support |
| Office of the Privacy Commissioner of Canada | Breach reports | https://www.priv.gc.ca/en/report-a-concern/report-a-privacy-breach-at-your-organization/ |

## 2. What counts as an incident

- Anyone other than an admin could see leads, chats, newsletter addresses or the dashboard.
- A key or password may be exposed (in code, a document, a chat, a screenshot or a log).
- An admin's laptop or phone with the authenticator app is lost or stolen.
- Personal information was sent to the wrong person, or a listing showed a private address or detail.
- The site was changed by someone who should not be able to, or behaves unexpectedly (strange pages, unexpected emails, sudden AI spending).

When in doubt, treat it as an incident. Write down the time you noticed and what you saw.

## 3. First hour: contain

1. **Do not delete anything.** Evidence may be needed.
2. **Replace exposed keys first**, then investigate:
   - Supabase: create a new secret key, set it as `SUPABASE_SECRET_KEY` in Vercel, redeploy, then delete the old key.
   - Anthropic, Resend: create a new key, update `ANTHROPIC_API_KEY` or `RESEND_API_KEY`, redeploy, delete the old key.
   - `HASH_SECRET` and `CRON_SECRET`: set new random values of 32+ characters and redeploy. (Changing `HASH_SECRET` resets rate-limit counting, nothing else.)
3. **A lost device or suspect login:** in the dashboard's Admins page, set that person's access to inactive. Their access ends at once and their login is blocked. An owner can restore access once it is safe; if the device was lost, remove the old authenticator in Supabase (Authentication, Users) first.
4. **If leads or chats may be exposed now:** turn the chat off by removing `ANTHROPIC_API_KEY` in Vercel and redeploying. Ask technical help whether the site should go offline.
5. **Sudden AI spending:** lower or remove the spending limit in the Claude Console and remove `ANTHROPIC_API_KEY`.

## 4. First days: assess

- What information, about how many people, for how long, and who could have seen it?
- Use the dashboard's activity log (admin actions), Supabase's logs and Vercel's logs. Record what each shows.
- Decide whether there is a **real risk of significant harm** to anyone: consider how sensitive the information is (contact details plus a home move can enable fraud or theft) and how likely it is to be misused. Get advice from the brokerage and a lawyer.

## 5. Notify

If there is a real risk of significant harm, PIPEDA requires, as soon as feasible:

- a report to the Office of the Privacy Commissioner of Canada;
- notice to the people affected, saying what happened, what information, what has been done, what they can do, and whom to contact;
- notice to any other organization that can reduce the harm (for example, a bank, if that ever applied).

Tell the brokerage in every case. It may have its own duties under TRESA and RECO's rules.

## 6. Record

Keep a record of **every** breach of security safeguards involving personal information, whether or not it was reported, for at least 24 months: date, what happened, information involved, people affected, the risk assessment and the steps taken. The Privacy Commissioner can ask to see these records.

## 7. Afterwards

- Fix the cause, and add a test so it cannot quietly return.
- Review this plan and the contact list.
- Record what was learned in `DEVELOPMENT_LOG.md`.
