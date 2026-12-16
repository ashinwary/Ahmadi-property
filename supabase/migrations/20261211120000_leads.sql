-- Lead capture, the newsletter's double opt-in, and the agent's email alerts.
-- Only the website's server calls these functions, with the secret key. Visitors and admins cannot call them.
-- A lead, its consent record and its alert are saved together, before any email is attempted, so an email
-- outage cannot lose a lead.

-- When the last confirmation email was requested. A link older than 7 days no longer works.
alter table public.newsletter_subscribers add column confirm_sent_at timestamptz;

-- ---------------------------------------------------------------- the contact form
create function public.lead_submit(visitor_hash text, lead jsonb, consent jsonb) returns bigint
language plpgsql security definer set search_path = ''
as $$
declare
  home public.properties;
  saved bigint;
  viewing boolean := lead ->> 'topic' = 'viewing';
begin
  perform private.checked_visitor(visitor_hash);
  if not private.take_allowance('lead:' || visitor_hash, 3600, 5) or not private.take_allowance('lead-day:' || visitor_hash, 86400, 20) then
    perform private.advisor_refuse('too_many_requests');
  end if;
  if coalesce(lead ->> 'homeSlug', '') <> '' then
    select * into home from public.properties where slug = lead ->> 'homeSlug';
    if not found or not private.is_public(home) or home.status not in ('active', 'pending') or (viewing and home.status <> 'active') then
      perform private.advisor_refuse('listing_unavailable');
    end if;
  elsif viewing then
    perform private.advisor_refuse('bad_request');
  end if;

  insert into public.leads (lead_type, full_name, email, phone, message, source, property_id)
  values (
    case lead ->> 'topic' when 'buyer' then 'buyer' when 'viewing' then 'buyer' when 'seller' then 'seller' when 'rental' then 'rental' else 'general' end,
    lead ->> 'fullName', lead ->> 'email', nullif(lead ->> 'phone', ''), nullif(lead ->> 'message', ''),
    case when viewing then 'viewing_request' else 'website_form' end, home.id)
  returning id into saved;
  if viewing then
    insert into public.appointment_requests (lead_id, property_id, kind, preferred_times)
    values (saved, home.id, 'viewing', nullif(lead ->> 'preferredTimes', ''));
  end if;
  insert into public.consent_records (lead_id, purpose, wording_version, wording, method)
  values (saved, 'contact_request', consent ->> 'version', consent ->> 'wording', 'website_form');
  insert into public.notification_outbox (kind, reference_id) values ('new_lead', saved);
  return saved;
end;
$$;

-- ---------------------------------------------------------------- the newsletter
-- Records the visitor's consent and new link codes. The server emails the confirmation link; nothing else is sent
-- until it is opened. Answers 'confirm' (send the email) or 'quiet' (already subscribed, or too many requests for
-- this address today: send nothing, and tell the visitor the same thing either way).
create function public.newsletter_subscribe(visitor_hash text, email text, consent jsonb, method text, confirm_hash text, unsubscribe_hash text) returns text
language plpgsql security definer set search_path = ''
as $$
declare
  subscriber public.newsletter_subscribers;
  address text := lower(trim(email));
begin
  perform private.checked_visitor(visitor_hash);
  if confirm_hash !~ '^[0-9a-f]{64}$' or unsubscribe_hash !~ '^[0-9a-f]{64}$' or method not in ('website_form', 'ai_chat_confirmation', 'contact_form') then
    perform private.advisor_refuse('bad_request');
  end if;
  if not private.take_allowance('newsletter:' || visitor_hash, 3600, 5) then perform private.advisor_refuse('too_many_requests'); end if;
  select * into subscriber from public.newsletter_subscribers s where s.email = address for update;
  if found and subscriber.status = 'confirmed' then return 'quiet'; end if;
  -- At most 3 confirmation emails a day to one address, whoever asks.
  if not private.take_allowance('newsletter-address:' || md5(address), 86400, 3) then return 'quiet'; end if;
  if found then
    update public.newsletter_subscribers
    set status = 'pending', confirm_token_hash = confirm_hash, unsubscribe_token_hash = unsubscribe_hash, confirm_sent_at = now(), unsubscribed_at = null
    where id = subscriber.id returning * into subscriber;
  else
    insert into public.newsletter_subscribers (email, status, confirm_token_hash, unsubscribe_token_hash, confirm_sent_at)
    values (address, 'pending', confirm_hash, unsubscribe_hash, now()) returning * into subscriber;
  end if;
  insert into public.consent_records (subscriber_id, purpose, wording_version, wording, method)
  values (subscriber.id, 'marketing_email', consent ->> 'version', consent ->> 'wording', method);
  return 'confirm';
end;
$$;

-- The visitor opened the link and pressed Confirm.
create function public.newsletter_confirm(confirm_hash text) returns boolean
language plpgsql security definer set search_path = ''
as $$
declare
  subscriber public.newsletter_subscribers;
begin
  select * into subscriber from public.newsletter_subscribers where confirm_token_hash = confirm_hash for update;
  if not found or subscriber.status = 'unsubscribed' or subscriber.confirm_sent_at < now() - interval '7 days' then return false; end if;
  if subscriber.status = 'pending' then
    update public.newsletter_subscribers set status = 'confirmed', confirmed_at = now() where id = subscriber.id;
  end if;
  return true;
end;
$$;

-- One step, no login. Also withdraws the recorded consent. Works again on an address already unsubscribed.
create function public.newsletter_unsubscribe(unsubscribe_hash text) returns boolean
language plpgsql security definer set search_path = ''
as $$
declare
  subscriber public.newsletter_subscribers;
begin
  select * into subscriber from public.newsletter_subscribers where unsubscribe_token_hash = unsubscribe_hash for update;
  if not found then return false; end if;
  if subscriber.status <> 'unsubscribed' then
    update public.newsletter_subscribers set status = 'unsubscribed', unsubscribed_at = now(), confirm_token_hash = null where id = subscriber.id;
    update public.consent_records set withdrawn_at = now()
    where subscriber_id = subscriber.id and purpose = 'marketing_email' and withdrawn_at is null;
  end if;
  return true;
end;
$$;

-- ---------------------------------------------------------------- the agent's alerts
-- Takes up to `batch` alerts that are due, and holds them for 10 minutes so two senders never send the same one.
-- Returns what the email needs. The alert itself stores no personal details.
create function public.notifications_claim(batch integer) returns jsonb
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
      'viewing', exists (select 1 from public.appointment_requests a where a.lead_id = l.id))
      from public.leads l where l.id = t.reference_id)) order by t.id), '[]')
  into claimed from taken t;
  return claimed;
end;
$$;

-- After an attempt: sent, retried later (1, 4, 16 and 64 minutes), or given up after 5 attempts.
-- An alert whose lead was deleted is simply marked sent.
create function public.notification_result(notification bigint, sent boolean, failure text) returns void
language plpgsql security definer set search_path = ''
as $$
begin
  update public.notification_outbox set
    status = case when sent then 'sent' when attempts >= 5 then 'failed' else 'pending' end,
    next_attempt_at = case when sent or attempts >= 5 then next_attempt_at else now() + (power(4, attempts - 1) * interval '1 minute') end,
    last_error = case when sent then null else left(failure, 200) end
  where id = notification;
end;
$$;

-- ---------------------------------------------------------------- who may call them: the server only
do $$
declare
  fn text;
begin
  foreach fn in array array[
    'public.lead_submit(text, jsonb, jsonb)', 'public.newsletter_subscribe(text, text, jsonb, text, text, text)',
    'public.newsletter_confirm(text)', 'public.newsletter_unsubscribe(text)', 'public.notifications_claim(integer)',
    'public.notification_result(bigint, boolean, text)'
  ] loop
    execute format('revoke execute on function %s from public, anon, authenticated', fn);
    execute format('grant execute on function %s to service_role', fn);
  end loop;
end;
$$;
