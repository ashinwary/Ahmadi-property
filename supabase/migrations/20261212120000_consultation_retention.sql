-- Consultation requests, and the daily clean-up that applies the retention periods in SECURITY_AND_PRIVACY.md.
-- Only the website's server calls these functions, with the secret key.

-- ---------------------------------------------------------------- the contact and consultation forms
-- Replaces the Phase 12 version. New: topic 'consultation', with lead ->> 'about' of buying, selling, renting or
-- unsure. A selling consultation is a valuation consultation. Either way it is a request: the agent confirms a time.
create or replace function public.lead_submit(visitor_hash text, lead jsonb, consent jsonb) returns bigint
language plpgsql security definer set search_path = ''
as $$
declare
  home public.properties;
  saved bigint;
  topic text := lead ->> 'topic';
  about text := lead ->> 'about';
  viewing boolean := topic = 'viewing';
  consultation boolean := topic = 'consultation';
begin
  perform private.checked_visitor(visitor_hash);
  if not private.take_allowance('lead:' || visitor_hash, 3600, 5) or not private.take_allowance('lead-day:' || visitor_hash, 86400, 20) then
    perform private.advisor_refuse('too_many_requests');
  end if;
  if consultation and (about is null or about not in ('buying', 'selling', 'renting', 'unsure')) then
    perform private.advisor_refuse('bad_request');
  end if;
  if coalesce(lead ->> 'homeSlug', '') <> '' and not consultation then
    select * into home from public.properties where slug = lead ->> 'homeSlug';
    if not found or not private.is_public(home) or home.status not in ('active', 'pending') or (viewing and home.status <> 'active') then
      perform private.advisor_refuse('listing_unavailable');
    end if;
  elsif viewing then
    perform private.advisor_refuse('bad_request');
  end if;

  insert into public.leads (lead_type, full_name, email, phone, message, source, property_id)
  values (
    case
      when consultation then case about when 'buying' then 'buyer' when 'selling' then 'seller' when 'renting' then 'rental' else 'general' end
      when topic in ('buyer', 'viewing') then 'buyer' when topic = 'seller' then 'seller' when topic = 'rental' then 'rental' else 'general'
    end,
    lead ->> 'fullName', lead ->> 'email', nullif(lead ->> 'phone', ''), nullif(lead ->> 'message', ''),
    case when viewing then 'viewing_request' when consultation and about = 'selling' then 'valuation_request' when consultation then 'consultation' else 'website_form' end,
    home.id)
  returning id into saved;
  if viewing or consultation then
    insert into public.appointment_requests (lead_id, property_id, kind, preferred_times)
    values (saved, home.id,
      case when viewing then 'viewing' when about = 'selling' then 'valuation_consultation' else 'consultation' end,
      nullif(lead ->> 'preferredTimes', ''));
  end if;
  insert into public.consent_records (lead_id, purpose, wording_version, wording, method)
  values (saved, 'contact_request', consent ->> 'version', consent ->> 'wording', 'website_form');
  insert into public.notification_outbox (kind, reference_id) values ('new_lead', saved);
  return saved;
end;
$$;

-- The alert says which kind of appointment was asked for.
create or replace function public.notifications_claim(batch integer) returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  claimed jsonb;
begin
  with due as (
    select id from public.notification_outbox
    where status = 'pending' and next_attempt_at <= now()
    order by next_attempt_at limit least(greatest(batch, 1), 50)
    for update skip locked
  ), taken as (
    update public.notification_outbox o set attempts = o.attempts + 1, next_attempt_at = now() + interval '10 minutes'
    from due where o.id = due.id
    returning o.id, o.kind, o.reference_id, o.attempts
  )
  select coalesce(jsonb_agg(jsonb_build_object(
    'id', t.id, 'kind', t.kind, 'attempts', t.attempts,
    'lead', (select jsonb_build_object('id', l.id, 'fullName', l.full_name, 'leadType', l.lead_type, 'source', l.source,
      'home', (select p.title from public.properties p where p.id = l.property_id),
      'viewing', exists (select 1 from public.appointment_requests a where a.lead_id = l.id and a.kind = 'viewing'),
      'appointment', (select a.kind from public.appointment_requests a where a.lead_id = l.id order by a.id limit 1))
      from public.leads l where l.id = t.reference_id)) order by t.id), '[]')
  into claimed from taken t;
  return claimed;
end;
$$;

-- ---------------------------------------------------------------- retention
-- Run once a day by the scheduled job. Periods are the proposals in SECURITY_AND_PRIVACY.md §3, which the owner
-- must confirm (with the brokerage's record-keeping duties) before launch. Returns counts only.
create function public.retention_purge() returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  advisor jsonb;
  leads integer; subscribers integer; alerts integer; audit integer;
begin
  -- Conversations (30 days, or 12 months with a lead), expired drafts, rate-limit counters (2 days).
  advisor := public.advisor_purge();
  -- Leads 24 months after the last activity. Their consent records, appointment requests and notes go with them.
  delete from public.leads where last_activity_at < now() - interval '24 months';
  get diagnostics leads = row_count;
  -- Newsletter sign-ups never confirmed: consent was never completed, so after 30 days nothing is kept.
  delete from public.newsletter_subscribers where status = 'pending' and coalesce(confirm_sent_at, created_at) < now() - interval '30 days';
  get diagnostics subscribers = row_count;
  -- Alerts already handled: a technical record, kept 30 days.
  delete from public.notification_outbox where status in ('sent', 'failed') and created_at < now() - interval '30 days';
  get diagnostics alerts = row_count;
  -- The admin audit log: 24 months.
  delete from public.audit_log where created_at < now() - interval '24 months';
  get diagnostics audit = row_count;
  return advisor || jsonb_build_object('leads', leads, 'unconfirmedSubscribers', subscribers, 'alerts', alerts, 'auditEntries', audit);
end;
$$;

revoke execute on function public.retention_purge() from public, anon, authenticated;
grant execute on function public.retention_purge() to service_role;

-- ---------------------------------------------------------------- dashboard sign-in attempts
-- Supabase limits sign-in attempts per network address, but the dashboard signs in through the website's server,
-- so Supabase sees only the server's address. These limits count per visitor (a keyed hash of their address) and
-- per login (a keyed hash of the email or user), before Supabase is asked.
create function public.auth_attempt(visitor_hash text, account_hash text, action text) returns boolean
language plpgsql security definer set search_path = ''
as $$
begin
  perform private.checked_visitor(visitor_hash);
  perform private.checked_visitor(account_hash);
  if action = 'sign_in' then
    return private.take_allowance('auth-visitor:' || visitor_hash, 900, 10) and private.take_allowance('auth-account:' || account_hash, 3600, 20);
  elsif action = 'code' then
    return private.take_allowance('code-visitor:' || visitor_hash, 900, 10) and private.take_allowance('code-account:' || account_hash, 3600, 20);
  elsif action = 'reset' then
    return private.take_allowance('reset-visitor:' || visitor_hash, 3600, 5) and private.take_allowance('reset-account:' || account_hash, 3600, 3);
  end if;
  perform private.advisor_refuse('bad_request');
end;
$$;

revoke execute on function public.auth_attempt(text, text, text) from public, anon, authenticated;
grant execute on function public.auth_attempt(text, text, text) to service_role;
