-- Ahmadi AI: conversations, limits, drafts and the visitor's confirmation step.
-- Only the website's server calls these functions, with the secret key. Visitors and admins cannot call them.
-- A draft made by the AI never becomes a lead by itself: only advisor_confirm, called when the visitor presses
-- Confirm on the form, saves one.

-- One reply at a time per conversation, so stored messages stay in order.
alter table public.ai_conversations add column turn_started_at timestamptz;
-- Listings shown as cards with a reply. Cards are drawn again from the database, never from the AI's text.
alter table public.ai_messages add column listing_slugs text[] not null default '{}';

-- Estimated spending per day, for the owner's daily limit.
create table private.ai_spend (
  day date primary key,
  cost numeric(12, 4) not null default 0
);

-- ---------------------------------------------------------------- helpers
-- Counts one use in the current window and says whether the limit still allows it.
create function private.take_allowance(bucket text, window_seconds integer, most integer) returns boolean
language plpgsql set search_path = ''
as $$
declare
  started timestamptz := to_timestamp(floor(extract(epoch from now()) / window_seconds) * window_seconds);
  used integer;
begin
  insert into public.rate_limits as r (bucket_key, window_start, count) values (bucket, started, 1)
  on conflict (bucket_key, window_start) do update set count = r.count + 1
  returning count into used;
  return used <= most;
end;
$$;

create function private.advisor_refuse(reason text) returns void
language plpgsql set search_path = ''
as $$ begin raise exception 'advisor:%', reason using errcode = 'P0001'; end; $$;

create function private.checked_visitor(visitor_hash text) returns text
language plpgsql immutable set search_path = ''
as $$
begin
  if visitor_hash is null or visitor_hash !~ '^[0-9a-f]{64}$' then perform private.advisor_refuse('bad_request'); end if;
  return visitor_hash;
end;
$$;

-- ---------------------------------------------------------------- starting and reading
-- Called when the visitor accepts the notice. At most 5 new conversations an hour for each visitor.
create function public.advisor_start(visitor_hash text, provider text, model text, prompt_version text) returns uuid
language plpgsql security definer set search_path = ''
as $$
declare
  started uuid;
begin
  perform private.checked_visitor(visitor_hash);
  if not private.take_allowance('conversation:' || visitor_hash, 3600, 5) then perform private.advisor_refuse('too_many_conversations'); end if;
  insert into public.ai_conversations (visitor_hash, provider, model, prompt_version, notice_accepted_at, expires_at)
  values (visitor_hash, provider, model, prompt_version, now(), now() + interval '30 days')
  returning public_id into started;
  return started;
end;
$$;

-- What the visitor sees when the panel opens again: their messages, the replies, listing cards and open drafts.
create function public.advisor_view(conversation uuid) returns jsonb
language sql stable security definer set search_path = ''
as $$
  select jsonb_build_object(
    'messageCount', c.message_count,
    'messages', coalesce((select jsonb_agg(jsonb_build_object('role', m.role, 'text', m.display_text, 'slugs', to_jsonb(m.listing_slugs)) order by m.sequence)
      from public.ai_messages m where m.conversation_id = c.id and (m.display_text <> '' or cardinality(m.listing_slugs) > 0)), '[]'),
    'actions', coalesce((select jsonb_agg(jsonb_build_object('id', a.public_id, 'kind', a.kind, 'draft', a.payload) order by a.created_at)
      from public.ai_pending_actions a where a.conversation_id = c.id and a.status = 'awaiting_visitor' and a.expires_at > now()), '[]'))
  from public.ai_conversations c
  where c.public_id = conversation and c.expires_at > now();
$$;

-- ---------------------------------------------------------------- one reply
-- Checks every limit, marks the conversation busy and returns what the AI provider needs.
create function public.advisor_open_turn(conversation uuid, visitor_hash text, daily_budget numeric) returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  c public.ai_conversations;
  spent numeric;
begin
  perform private.checked_visitor(visitor_hash);
  select * into c from public.ai_conversations where public_id = conversation and expires_at > now() for update;
  if not found then perform private.advisor_refuse('not_found'); end if;
  if c.message_count >= 40 then perform private.advisor_refuse('conversation_full'); end if;
  if c.turn_started_at > now() - interval '90 seconds' then perform private.advisor_refuse('busy'); end if;
  select cost into spent from private.ai_spend where day = (now() at time zone 'America/Toronto')::date;
  if daily_budget is null or coalesce(spent, 0) >= daily_budget then perform private.advisor_refuse('budget_reached'); end if;
  if not private.take_allowance('minute:' || visitor_hash, 60, 10) then perform private.advisor_refuse('slow_down'); end if;
  if not private.take_allowance('day:' || visitor_hash, 86400, 100) then perform private.advisor_refuse('daily_limit'); end if;
  update public.ai_conversations set turn_started_at = now() where id = c.id;
  return jsonb_build_object(
    'provider', c.provider, 'model', c.model, 'promptVersion', c.prompt_version, 'draft', c.qualification_draft,
    'messageCount', c.message_count,
    'history', coalesce((select jsonb_agg(m.provider_payload order by m.sequence) from public.ai_messages m where m.conversation_id = c.id), '[]'));
end;
$$;

-- Saves a finished reply exactly as the provider returned it, adds its cost, and frees the conversation.
-- An interrupted or refused reply saves no messages, so the stored conversation stays whole; its cost still counts.
create function public.advisor_finish_turn(conversation uuid, messages jsonb, input_tokens integer, output_tokens integer, cost numeric) returns integer
language plpgsql security definer set search_path = ''
as $$
declare
  c public.ai_conversations;
  next_sequence integer;
  saved integer := 0;
  m jsonb;
begin
  if jsonb_typeof(messages) <> 'array' or jsonb_array_length(messages) > 16 or input_tokens < 0 or output_tokens < 0 or cost < 0 then
    perform private.advisor_refuse('bad_request');
  end if;
  select * into c from public.ai_conversations where public_id = conversation for update;
  if not found then return null; end if; -- deleted by the visitor while the reply was running
  select coalesce(max(sequence), 0) + 1 into next_sequence from public.ai_messages where conversation_id = c.id;
  for m in select value from jsonb_array_elements(messages) loop
    insert into public.ai_messages (conversation_id, sequence, role, display_text, provider_payload, tool_names, listing_slugs)
    values (c.id, next_sequence + saved, m ->> 'role', left(coalesce(m ->> 'text', ''), 20000), m -> 'payload',
      coalesce(array(select jsonb_array_elements_text(m -> 'tools')), '{}'),
      coalesce(array(select jsonb_array_elements_text(m -> 'slugs')), '{}'));
    saved := saved + 1;
  end loop;
  update public.ai_conversations set
    message_count = message_count + (case when saved > 0 then 1 else 0 end),
    input_tokens = ai_conversations.input_tokens + advisor_finish_turn.input_tokens,
    output_tokens = ai_conversations.output_tokens + advisor_finish_turn.output_tokens,
    estimated_cost = estimated_cost + advisor_finish_turn.cost,
    turn_started_at = null
  where id = c.id;
  insert into private.ai_spend as s (day, cost) values ((now() at time zone 'America/Toronto')::date, advisor_finish_turn.cost)
  on conflict (day) do update set cost = s.cost + excluded.cost;
  return c.message_count + (case when saved > 0 then 1 else 0 end);
end;
$$;

-- What the AI has learned about the visitor's needs, used to fill in the confirmation form.
create function public.advisor_save_draft(conversation uuid, draft jsonb) returns void
language plpgsql security definer set search_path = ''
as $$
begin
  if jsonb_typeof(draft) <> 'object' or length(draft::text) > 8000 then perform private.advisor_refuse('bad_request'); end if;
  update public.ai_conversations set qualification_draft = draft where public_id = conversation and expires_at > now();
end;
$$;

-- ---------------------------------------------------------------- drafts the visitor confirms
-- A contact or viewing request drafted by the AI. It waits 30 minutes for the visitor and can be used once.
create function public.advisor_propose(conversation uuid, kind text, draft jsonb) returns uuid
language plpgsql security definer set search_path = ''
as $$
declare
  c bigint;
  proposed uuid;
begin
  if kind not in ('save_lead', 'request_viewing') or jsonb_typeof(draft) <> 'object' or length(draft::text) > 8000 then
    perform private.advisor_refuse('bad_request');
  end if;
  select id into c from public.ai_conversations where public_id = conversation and expires_at > now();
  if not found then perform private.advisor_refuse('not_found'); end if;
  -- A new draft of the same kind replaces the earlier one.
  update public.ai_pending_actions set status = 'cancelled'
  where conversation_id = c and ai_pending_actions.kind = advisor_propose.kind and status = 'awaiting_visitor';
  insert into public.ai_pending_actions (conversation_id, kind, payload, expires_at)
  values (c, kind, draft, now() + interval '30 minutes')
  returning public_id into proposed;
  return proposed;
end;
$$;

create function public.advisor_cancel(conversation uuid, action uuid) returns void
language sql security definer set search_path = ''
as $$
  update public.ai_pending_actions a set status = 'cancelled'
  from public.ai_conversations c
  where a.public_id = action and a.conversation_id = c.id and c.public_id = conversation and a.status = 'awaiting_visitor';
$$;

-- The visitor pressed Confirm. Saves the lead, its consent record and the owner's notification in one step.
-- The server has already checked the form; the table rules check it again.
create function public.advisor_confirm(conversation uuid, action uuid, contact jsonb, consent jsonb) returns uuid
language plpgsql security definer set search_path = ''
as $$
declare
  a public.ai_pending_actions;
  c public.ai_conversations;
  home public.properties;
  draft jsonb;
  lead public.leads;
  viewing boolean;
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

  insert into public.leads (lead_type, full_name, email, phone, preferred_location, timeline, message, budget_min, budget_max,
    source, property_id, ai_conversation_id)
  values (
    case when viewing then 'buyer' else draft ->> 'leadType' end,
    contact ->> 'fullName', contact ->> 'email', nullif(contact ->> 'phone', ''),
    draft ->> 'location', draft ->> 'timeline', nullif(contact ->> 'message', ''),
    (draft ->> 'budgetMin')::numeric, (draft ->> 'budgetMax')::numeric,
    case when viewing then 'viewing_request' else 'ai_assistant' end,
    home.id, c.id)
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

-- ---------------------------------------------------------------- deleting
-- The visitor's Delete button. A lead already sent stays with the agent, without the conversation.
create function public.advisor_delete(conversation uuid) returns boolean
language sql security definer set search_path = ''
as $$
  with gone as (delete from public.ai_conversations where public_id = conversation returning 1)
  select exists (select 1 from gone);
$$;

-- For the scheduled clean-up job (Phase 13): expired conversations, old drafts and old counters.
create function public.advisor_purge() returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  conversations integer;
  limits integer;
begin
  update public.ai_pending_actions set status = 'expired' where status = 'awaiting_visitor' and expires_at <= now();
  delete from public.ai_conversations where expires_at <= now();
  get diagnostics conversations = row_count;
  delete from public.rate_limits where window_start < now() - interval '2 days';
  get diagnostics limits = row_count;
  return jsonb_build_object('conversations', conversations, 'rateLimits', limits);
end;
$$;

-- ---------------------------------------------------------------- who may call them: the server only
do $$
declare
  fn text;
begin
  foreach fn in array array[
    'public.advisor_start(text, text, text, text)', 'public.advisor_view(uuid)', 'public.advisor_open_turn(uuid, text, numeric)',
    'public.advisor_finish_turn(uuid, jsonb, integer, integer, numeric)', 'public.advisor_save_draft(uuid, jsonb)',
    'public.advisor_propose(uuid, text, jsonb)', 'public.advisor_cancel(uuid, uuid)', 'public.advisor_confirm(uuid, uuid, jsonb, jsonb)',
    'public.advisor_delete(uuid)', 'public.advisor_purge()'
  ] loop
    execute format('revoke execute on function %s from public, anon, authenticated', fn);
    execute format('grant execute on function %s to service_role', fn);
  end loop;
end;
$$;
