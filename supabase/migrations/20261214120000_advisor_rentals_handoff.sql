-- Ahmadi AI, second brief (2026-12-10): renters, asking for a person, and how the visitor wants to be contacted.
--
-- * leads.preferred_contact: the visitor's choice on the confirmation form (email, phone call, text or WhatsApp).
-- * leads.callback_requested: the visitor asked to speak with the agent. A request for a call, never an appointment.
-- * leads.ai_summary: Ahmadi AI's summary of the conversation, kept apart from the visitor's own message,
--   which the visitor may have changed or cleared on the form.
-- * rental_requirements: what a renter is looking for. The website lists homes for sale only, so these leads are
--   for the agent to follow up personally.

alter table public.leads
  add column preferred_contact text check (preferred_contact in ('email', 'phone', 'text', 'whatsapp')),
  add column callback_requested boolean not null default false,
  add column ai_summary text check (length(ai_summary) <= 1000);

create table public.rental_requirements (
  lead_id bigint primary key references public.leads (id) on delete cascade,
  property_types text[] not null default '{}',
  bedrooms_min smallint check (bedrooms_min between 0 and 10),
  monthly_budget_max numeric(10, 2) check (monthly_budget_max >= 0),
  move_in text check (length(move_in) <= 80),
  other_preferences text check (length(other_preferences) <= 500)
);

-- Same rules as the other personal-information tables: no visitor access; staff and owner with a second login
-- factor; only the owner deletes. Every change is written to the audit log.
alter table public.rental_requirements enable row level security;
revoke all on public.rental_requirements from anon, authenticated;
grant select, insert, update, delete on public.rental_requirements to authenticated;
create policy staff_read on public.rental_requirements for select to authenticated using ((select private.staff_with_mfa()));
create policy staff_add on public.rental_requirements for insert to authenticated with check ((select private.staff_with_mfa()));
create policy staff_edit on public.rental_requirements for update to authenticated
  using ((select private.staff_with_mfa())) with check ((select private.staff_with_mfa()));
create policy owner_delete on public.rental_requirements for delete to authenticated using ((select private.owner_with_mfa()));
create trigger audit after insert or update or delete on public.rental_requirements for each row execute function private.audit();

-- ---------------------------------------------------------------- saving a confirmed request
-- As before, plus the renter's needs, the contact preference, the callback flag and the AI's summary.
create or replace function public.advisor_confirm(conversation uuid, action uuid, contact jsonb, consent jsonb) returns uuid
language plpgsql security definer set search_path = ''
as $$
declare
  a public.ai_pending_actions;
  c public.ai_conversations;
  home public.properties;
  draft jsonb;
  lead public.leads;
  viewing boolean;
  method text;
begin
  select * into c from public.ai_conversations where public_id = conversation and expires_at > now();
  if not found then perform private.advisor_refuse('not_found'); end if;
  select * into a from public.ai_pending_actions where public_id = action and conversation_id = c.id for update;
  if not found or a.status <> 'awaiting_visitor' then perform private.advisor_refuse('action_unavailable'); end if;
  if a.expires_at <= now() then
    update public.ai_pending_actions set status = 'expired' where id = a.id;
    return null;
  end if;
  draft := a.payload;
  viewing := a.kind = 'request_viewing';
  if viewing then
    select * into home from public.properties where slug = draft ->> 'listingSlug';
    if not found or not private.is_public(home) or home.status <> 'active' then perform private.advisor_refuse('listing_unavailable'); end if;
  end if;
  method := coalesce(nullif(contact ->> 'preferredContact', ''), 'email');

  insert into public.leads (lead_type, full_name, email, phone, preferred_location, timeline, message, budget_min, budget_max,
    source, property_id, ai_conversation_id, preferred_contact, callback_requested, ai_summary)
  values (
    case when viewing then 'buyer' else draft ->> 'leadType' end,
    contact ->> 'fullName', contact ->> 'email', nullif(contact ->> 'phone', ''),
    draft ->> 'location', draft ->> 'timeline', nullif(contact ->> 'message', ''),
    (draft ->> 'budgetMin')::numeric, (draft ->> 'budgetMax')::numeric,
    case when viewing then 'viewing_request' else 'ai_assistant' end,
    home.id, c.id, method, coalesce((draft ->> 'callback')::boolean, false), left(draft ->> 'summary', 1000))
  returning * into lead;

  if lead.lead_type = 'buyer' and draft ? 'buyer' then
    insert into public.buyer_requirements (lead_id, property_types, bedrooms_min, bathrooms_min, neighbourhood, preapproval_status, other_preferences)
    values (lead.id, coalesce(array(select jsonb_array_elements_text(draft -> 'buyer' -> 'propertyTypes')), '{}'),
      (draft -> 'buyer' ->> 'bedroomsMin')::smallint, (draft -> 'buyer' ->> 'bathroomsMin')::numeric,
      draft -> 'buyer' ->> 'neighbourhood', coalesce(draft -> 'buyer' ->> 'preapproval', 'not_stated'), draft -> 'buyer' ->> 'otherPreferences');
  elsif lead.lead_type = 'seller' and draft ? 'seller' then
    insert into public.seller_details (lead_id, property_address, property_type, bedrooms, bathrooms, approximate_size, already_listed, other_information)
    values (lead.id, draft -> 'seller' ->> 'address', draft -> 'seller' ->> 'propertyType', (draft -> 'seller' ->> 'bedrooms')::smallint,
      (draft -> 'seller' ->> 'bathrooms')::numeric, draft -> 'seller' ->> 'approximateSize',
      coalesce(draft -> 'seller' ->> 'alreadyListed', 'not_stated'), draft -> 'seller' ->> 'otherInformation');
  elsif lead.lead_type = 'rental' and draft ? 'rental' then
    insert into public.rental_requirements (lead_id, property_types, bedrooms_min, monthly_budget_max, move_in, other_preferences)
    values (lead.id, coalesce(array(select jsonb_array_elements_text(draft -> 'rental' -> 'propertyTypes')), '{}'),
      (draft -> 'rental' ->> 'bedroomsMin')::smallint, (draft -> 'rental' ->> 'monthlyBudgetMax')::numeric,
      draft -> 'rental' ->> 'moveIn', draft -> 'rental' ->> 'otherPreferences');
  end if;
  if viewing then
    insert into public.appointment_requests (lead_id, property_id, kind, preferred_times)
    values (lead.id, home.id, 'viewing', nullif(contact ->> 'preferredTimes', ''));
  end if;

  insert into public.consent_records (lead_id, purpose, wording_version, wording, method)
  values (lead.id, 'contact_request', consent ->> 'version', consent ->> 'wording', 'ai_chat_confirmation');
  insert into public.notification_outbox (kind, reference_id) values ('new_lead', lead.id);

  update public.ai_pending_actions set status = 'confirmed' where id = a.id;
  -- A conversation that became a lead is kept with it, for up to 12 months.
  update public.ai_conversations set expires_at = greatest(expires_at, now() + interval '12 months') where id = c.id;
  return lead.public_id;
end;
$$;

-- ---------------------------------------------------------------- the dashboard
create or replace function public.admin_leads(criteria jsonb default '{}') returns jsonb
language sql stable set search_path = ''
as $$
  select coalesce(jsonb_agg(jsonb_build_object(
      'id', l.id, 'type', l.lead_type, 'fullName', l.full_name, 'email', l.email, 'phone', l.phone,
      'source', l.source, 'status', l.status, 'createdAt', l.created_at, 'lastActivityAt', l.last_activity_at,
      'property', (select p.title from public.properties p where p.id = l.property_id),
      'callbackRequested', l.callback_requested, 'preferredContact', l.preferred_contact,
      'nextFollowUp', n.follow_up_at,
      'isDue', coalesce(n.follow_up_at <= now() and l.status not in ('converted', 'closed'), false))
    order by l.created_at desc, l.id desc), '[]')
  from public.leads l
  left join lateral (
    select follow_up_at from public.lead_notes where lead_id = l.id order by created_at desc, id desc limit 1
  ) n on true
  where (coalesce(criteria ->> 'status', '') = '' or l.status = criteria ->> 'status')
    and (coalesce(criteria ->> 'type', '') = '' or l.lead_type = criteria ->> 'type')
    and (coalesce(criteria ->> 'due', '') = '' or (n.follow_up_at <= now() and l.status not in ('converted', 'closed')))
    and (coalesce(trim(criteria ->> 'q'), '') = '' or strpos(
      private.plain(concat_ws(' ', l.full_name, l.email, l.phone)), private.plain(trim(criteria ->> 'q'))) > 0);
$$;

create or replace function public.admin_lead(lead_id bigint) returns jsonb
language sql stable set search_path = ''
as $$
  select jsonb_build_object(
    'id', l.id, 'type', l.lead_type, 'fullName', l.full_name, 'email', l.email, 'phone', l.phone,
    'preferredLocation', l.preferred_location, 'timeline', l.timeline, 'message', l.message,
    'budgetMin', l.budget_min, 'budgetMax', l.budget_max, 'source', l.source, 'status', l.status,
    'createdAt', l.created_at, 'lastActivityAt', l.last_activity_at,
    'preferredContact', l.preferred_contact, 'callbackRequested', l.callback_requested, 'aiSummary', l.ai_summary,
    'property', (select jsonb_build_object('id', p.id, 'title', p.title, 'slug', p.slug) from public.properties p where p.id = l.property_id),
    'buyer', (select jsonb_build_object('propertyTypes', b.property_types, 'bedroomsMin', b.bedrooms_min,
        'bathroomsMin', b.bathrooms_min, 'neighbourhood', b.neighbourhood, 'preapproval', b.preapproval_status,
        'otherPreferences', b.other_preferences) from public.buyer_requirements b where b.lead_id = l.id),
    'seller', (select jsonb_build_object('propertyAddress', s.property_address, 'propertyType', s.property_type,
        'bedrooms', s.bedrooms, 'bathrooms', s.bathrooms, 'approximateSize', s.approximate_size,
        'alreadyListed', s.already_listed, 'otherInformation', s.other_information) from public.seller_details s where s.lead_id = l.id),
    'rental', (select jsonb_build_object('propertyTypes', r.property_types, 'bedroomsMin', r.bedrooms_min,
        'monthlyBudgetMax', r.monthly_budget_max, 'moveIn', r.move_in, 'otherPreferences', r.other_preferences)
      from public.rental_requirements r where r.lead_id = l.id),
    'notes', coalesce((select jsonb_agg(jsonb_build_object('id', n.id, 'body', n.body, 'followUpAt', n.follow_up_at,
        'createdAt', n.created_at, 'author', private.admin_name(n.admin_user_id)) order by n.created_at desc, n.id desc)
      from public.lead_notes n where n.lead_id = l.id), '[]'),
    'appointments', coalesce((select jsonb_agg(jsonb_build_object('id', a.id, 'kind', a.kind, 'preferredTimes', a.preferred_times,
        'status', a.status, 'createdAt', a.created_at) order by a.created_at desc, a.id desc)
      from public.appointment_requests a where a.lead_id = l.id), '[]'),
    'consents', coalesce((select jsonb_agg(jsonb_build_object('purpose', c.purpose, 'wording', c.wording,
        'wordingVersion', c.wording_version, 'givenAt', c.given_at, 'method', c.method, 'withdrawnAt', c.withdrawn_at)
        order by c.given_at, c.id)
      from public.consent_records c where c.lead_id = l.id), '[]'),
    'conversation', (select jsonb_agg(jsonb_build_object('role', m.role, 'text', m.display_text, 'createdAt', m.created_at)
        order by m.sequence)
      from public.ai_messages m where m.conversation_id = l.ai_conversation_id))
  from public.leads l where l.id = lead_id;
$$;

-- ---------------------------------------------------------------- the agent's alert
-- As before, plus whether the visitor asked for a call, so the alert can say so.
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
      'callback', l.callback_requested,
      'home', (select p.title from public.properties p where p.id = l.property_id),
      'viewing', exists (select 1 from public.appointment_requests a where a.lead_id = l.id and a.kind = 'viewing'),
      'appointment', (select a.kind from public.appointment_requests a where a.lead_id = l.id order by a.id limit 1))
      from public.leads l where l.id = t.reference_id)) order by t.id), '[]')
  into claimed from taken t;
  return claimed;
end;
$$;
