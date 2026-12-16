-- Ahmadi Property: tables, access rules and safeguards.
-- Row Level Security is on for every table. No policy means no access.
-- Visitors never write directly: their forms go through validated server code using the secret key.

create schema if not exists private;
revoke all on schema private from public;

-- ---------------------------------------------------------------- settings that only the database owner can change
create table private.config (
  id boolean primary key default true check (id),
  allow_demo boolean not null default false -- true only in the development seed
);
insert into private.config default values;

-- ---------------------------------------------------------------- people who can use the dashboard
create table public.admin_users (
  id bigint generated always as identity primary key,
  user_id uuid not null unique, -- Supabase login
  display_name text not null check (length(display_name) between 1 and 120),
  role text not null check (role in ('owner', 'staff')),
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

-- Role and multi-factor checks. Security definer so policies can read admin_users without exposing it.
create function private.has_role(allowed text[]) returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.admin_users
    where user_id = (select auth.uid()) and is_active and role = any(allowed)
  );
$$;

create function private.has_mfa() returns boolean
language sql stable set search_path = ''
as $$ select coalesce((select auth.jwt()) ->> 'aal', '') = 'aal2'; $$;

create function private.is_staff() returns boolean
language sql stable set search_path = '' as $$ select private.has_role(array['owner', 'staff']); $$;

create function private.is_owner() returns boolean
language sql stable set search_path = '' as $$ select private.has_role(array['owner']); $$;

-- Personal information needs a second login factor as well as the role.
create function private.staff_with_mfa() returns boolean
language sql stable set search_path = '' as $$ select private.is_staff() and private.has_mfa(); $$;

create function private.owner_with_mfa() returns boolean
language sql stable set search_path = '' as $$ select private.is_owner() and private.has_mfa(); $$;

create function private.current_admin_id() returns bigint
language sql stable security definer set search_path = ''
as $$ select id from public.admin_users where user_id = (select auth.uid()); $$;

create function private.allow_demo() returns boolean
language sql stable security definer set search_path = ''
as $$ select allow_demo from private.config; $$;

-- Lowercase and without accents, for keyword search. Must match plain() in src/features/properties/rules.ts.
create function private.plain(value text) returns text
language sql immutable set search_path = ''
as $$
  select lower(translate(coalesce(value, ''),
    'ÀÁÂÃÄÅàáâãäåÇçÈÉÊËèéêëÌÍÎÏìíîïÑñÒÓÔÕÖòóôõöÙÚÛÜùúûüÝýÿ',
    'AAAAAAaaaaaaCcEEEEeeeeIIIIiiiiNnOOOOOoooooUUUUuuuuYyy'));
$$;

revoke execute on all functions in schema private from public;
grant usage on schema private to anon, authenticated, service_role;
grant execute on function private.has_role(text[]), private.has_mfa(), private.is_staff(), private.is_owner(),
  private.staff_with_mfa(), private.owner_with_mfa(), private.current_admin_id(), private.allow_demo(),
  private.plain(text) to authenticated, service_role;
grant execute on function private.plain(text) to anon;

create function private.set_updated_at() returns trigger
language plpgsql set search_path = ''
as $$ begin new.updated_at := now(); return new; end; $$;

-- ---------------------------------------------------------------- communities and content
create table public.communities (
  id bigint generated always as identity primary key,
  slug text not null unique check (slug ~ '^[a-z0-9-]{1,80}$'),
  name text not null,
  region text not null check (region in ('durham', 'gta')),
  parent_id bigint references public.communities (id),
  introduction text, lifestyle text, neighbourhoods text, services text,
  seo_title text, seo_description text,
  is_published boolean not null default false,
  reviewed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index on public.communities (parent_id);

create table public.community_facts (
  id bigint generated always as identity primary key,
  community_id bigint not null references public.communities (id) on delete cascade,
  claim text not null,
  source_url text not null check (source_url ~ '^https://'), -- a fact without a source cannot be stored
  checked_at date not null
);
create index on public.community_facts (community_id);

create table public.pages (
  key text primary key check (key ~ '^[a-z0-9-]{1,40}$'),
  content jsonb not null default '{}',
  seo_title text, seo_description text,
  updated_at timestamptz not null default now()
);

create table public.testimonials (
  id bigint generated always as identity primary key,
  client_display_name text not null,
  quote text not null,
  consent_reference text,
  consent_expires_at timestamptz,
  is_published boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint published_needs_consent check (not is_published or nullif(trim(consent_reference), '') is not null)
);

create table public.site_settings (
  key text primary key check (key ~ '^[a-z0-9_]{1,60}$'),
  value text not null,
  is_public boolean not null default false,
  updated_at timestamptz not null default now()
);

-- ---------------------------------------------------------------- listings
create table public.properties (
  id bigint generated always as identity primary key,
  slug text not null unique check (slug ~ '^[a-z0-9-]{1,80}$'),
  title text not null check (length(title) between 1 and 160),
  description text not null default '',
  property_type text not null check (property_type in ('detached', 'semi_detached', 'townhouse', 'condo', 'investment', 'commercial', 'vacant_land')),
  is_luxury boolean not null default false,
  list_price numeric(12, 2) not null check (list_price > 0),                                        -- private
  public_price numeric(12, 2) generated always as (case when status in ('active', 'pending') then list_price end) stored,
  street_address text, postal_code text,                                                          -- private
  show_exact_address boolean not null default false,
  public_street_address text generated always as (case when show_exact_address and postal_code is not null then street_address end) stored,
  public_postal_code text generated always as (case when show_exact_address and street_address is not null then postal_code end) stored,
  community_id bigint not null references public.communities (id),
  latitude numeric(9, 6), longitude numeric(9, 6),                                                 -- private
  public_latitude numeric(9, 6) generated always as (case when show_exact_address then latitude else round(latitude, 2) end) stored,
  public_longitude numeric(9, 6) generated always as (case when show_exact_address then longitude else round(longitude, 2) end) stored,
  bedrooms smallint check (bedrooms between 0 and 50),
  bedrooms_extra smallint check (bedrooms_extra between 0 and 20),
  bathrooms numeric(3, 1) check (bathrooms between 0 and 50),
  square_feet integer check (square_feet between 1 and 1000000),
  lot_size text,
  parking_spaces smallint check (parking_spaces between 0 and 100),
  status text not null default 'unavailable' check (status in ('active', 'pending', 'sold', 'leased', 'unavailable')),
  listing_reference text,  -- exactly as supplied, never invented
  listing_brokerage text,
  source text not null default 'manual' check (source in ('manual')),
  demo_drawing text check (demo_drawing in ('detached', 'semi', 'townhouse', 'condo', 'commercial', 'land')),
  is_featured boolean not null default false,
  is_published boolean not null default false,
  is_verified boolean not null default false,
  is_demo boolean not null default false,
  advertise_from timestamptz,
  advertise_until timestamptz,
  listed_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint demo_drawing_only_for_demo check (demo_drawing is null or is_demo),
  constraint advertising_dates_in_order check (advertise_until is null or advertise_from is null or advertise_until > advertise_from)
);
create index on public.properties (community_id, status);
create index on public.properties (status, public_price) where is_published and is_verified;
create index on public.properties (listed_at desc, id);

create table public.property_images (
  id bigint generated always as identity primary key,
  property_id bigint not null references public.properties (id) on delete cascade,
  storage_path text not null unique,
  alt_text text not null check (length(trim(alt_text)) between 5 and 300),
  width integer not null check (width > 0),
  height integer not null check (height > 0),
  position smallint not null default 0,
  is_cover boolean not null default false
);
create index on public.property_images (property_id, position);
create unique index one_cover_per_property on public.property_images (property_id) where is_cover;

create table public.property_features (
  id bigint generated always as identity primary key,
  property_id bigint not null references public.properties (id) on delete cascade,
  label text not null check (length(label) between 1 and 120),
  position smallint not null default 0
);
create index on public.property_features (property_id, position);

create table public.property_consents (
  id bigint generated always as identity primary key,
  property_id bigint not null references public.properties (id) on delete cascade,
  kind text not null check (kind in ('advertise_property', 'advertise_sold', 'disclose_price')),
  party text not null check (party in ('seller', 'buyer')),
  effective_at timestamptz not null,
  expires_at timestamptz,
  document_reference text not null,
  withdrawn_at timestamptz,
  created_at timestamptz not null default now()
);
create index on public.property_consents (property_id);

-- Saved homes live in the visitor's browser. This table waits for visitor accounts, if they are ever added.
create table public.saved_properties (
  id bigint generated always as identity primary key,
  visitor_hash text not null,
  property_id bigint not null references public.properties (id) on delete cascade,
  created_at timestamptz not null default now(),
  unique (visitor_hash, property_id)
);
create index on public.saved_properties (property_id);

-- Safeguards on listings: demonstration homes, publishing requirements, and status changes.
create function private.guard_property() returns trigger
language plpgsql set search_path = ''
as $$
begin
  if new.is_demo and not private.allow_demo() then
    raise exception 'Demonstration listings are not allowed in this database';
  end if;

  -- A sale or lease ends the original permission to advertise. The listing hides until a new consent is recorded.
  if tg_op = 'UPDATE' and new.status is distinct from old.status and new.status in ('pending', 'sold', 'leased') then
    new.advertise_from := null;
    new.advertise_until := null;
  end if;

  if new.is_published and not new.is_demo then
    if nullif(trim(coalesce(new.listing_brokerage, '')), '') is null then
      raise exception 'A listing needs its listing brokerage before it is published';
    end if;
    if new.advertise_from is null or new.advertise_until is null then
      raise exception 'A listing needs advertising dates from the owner''s consent before it is published';
    end if;
    if not exists (select 1 from public.property_images where property_id = new.id and is_cover) then
      raise exception 'A listing needs a cover photograph before it is published';
    end if;
  end if;
  return new;
end;
$$;
create trigger guard_property before insert or update on public.properties
  for each row execute function private.guard_property();
create trigger set_updated_at before update on public.properties
  for each row execute function private.set_updated_at();

-- ---------------------------------------------------------------- leads
create table public.ai_conversations (
  id bigint generated always as identity primary key,
  public_id uuid not null unique default gen_random_uuid(),
  visitor_hash text not null,
  provider text not null, model text not null, prompt_version text not null,
  notice_accepted_at timestamptz,
  qualification_draft jsonb not null default '{}',
  message_count integer not null default 0,
  input_tokens integer not null default 0,
  output_tokens integer not null default 0,
  estimated_cost numeric(10, 4) not null default 0,
  expires_at timestamptz not null,
  created_at timestamptz not null default now()
);
create index on public.ai_conversations (expires_at);

create table public.leads (
  id bigint generated always as identity primary key,
  public_id uuid not null unique default gen_random_uuid(),
  lead_type text not null check (lead_type in ('buyer', 'seller', 'rental', 'general')),
  full_name text not null check (length(full_name) between 1 and 120),
  email text not null check (email = lower(email) and email like '%_@_%'),
  phone text check (length(phone) <= 30),
  preferred_location text, timeline text, message text check (length(message) <= 4000),
  budget_min numeric(12, 2) check (budget_min >= 0),
  budget_max numeric(12, 2) check (budget_max >= 0),
  source text not null check (source in ('website_form', 'ai_assistant', 'viewing_request', 'consultation', 'valuation_request')),
  status text not null default 'new' check (status in ('new', 'contacted', 'qualified', 'appointment_scheduled', 'converted', 'closed')),
  property_id bigint references public.properties (id) on delete set null,
  ai_conversation_id bigint references public.ai_conversations (id) on delete set null,
  last_activity_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  constraint budget_in_order check (budget_min is null or budget_max is null or budget_max >= budget_min)
);
create index on public.leads (status, created_at desc);
create index on public.leads (email);
create index on public.leads (property_id);
create index on public.leads (ai_conversation_id);

create table public.buyer_requirements (
  lead_id bigint primary key references public.leads (id) on delete cascade,
  property_types text[] not null default '{}',
  bedrooms_min smallint, bathrooms_min numeric(3, 1), neighbourhood text,
  preapproval_status text not null default 'not_stated' check (preapproval_status in ('yes', 'no', 'in_progress', 'not_stated')),
  other_preferences text
);

create table public.seller_details (
  lead_id bigint primary key references public.leads (id) on delete cascade,
  property_address text, property_type text, bedrooms smallint, bathrooms numeric(3, 1), approximate_size text,
  already_listed text not null default 'not_stated' check (already_listed in ('yes', 'no', 'not_stated')),
  other_information text
);

create table public.lead_notes (
  id bigint generated always as identity primary key,
  lead_id bigint not null references public.leads (id) on delete cascade,
  admin_user_id bigint references public.admin_users (id) on delete set null,
  body text not null check (length(body) between 1 and 4000),
  follow_up_at timestamptz,
  created_at timestamptz not null default now()
);
create index on public.lead_notes (lead_id);
create index on public.lead_notes (admin_user_id);

create table public.appointment_requests (
  id bigint generated always as identity primary key,
  lead_id bigint not null references public.leads (id) on delete cascade,
  property_id bigint references public.properties (id) on delete set null,
  kind text not null check (kind in ('viewing', 'consultation', 'valuation_consultation')),
  preferred_times text check (length(preferred_times) <= 300),
  status text not null default 'requested' check (status in ('requested', 'confirmed', 'declined', 'cancelled', 'completed')),
  confirmed_at timestamptz,
  confirmed_by bigint references public.admin_users (id) on delete set null,
  created_at timestamptz not null default now()
);
create index on public.appointment_requests (lead_id);
create index on public.appointment_requests (property_id);
create index on public.appointment_requests (confirmed_by);

-- A new request is always just a request. Only an admin confirms, and the database records who and when.
create function private.guard_appointment() returns trigger
language plpgsql set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    new.status := 'requested';
    new.confirmed_at := null;
    new.confirmed_by := null;
  elsif new.status = 'confirmed' and old.status is distinct from 'confirmed' then
    new.confirmed_at := now();
    new.confirmed_by := private.current_admin_id();
  end if;
  return new;
end;
$$;
create trigger guard_appointment before insert or update on public.appointment_requests
  for each row execute function private.guard_appointment();

create table public.newsletter_subscribers (
  id bigint generated always as identity primary key,
  email text not null unique check (email = lower(email) and email like '%_@_%'),
  status text not null default 'pending' check (status in ('pending', 'confirmed', 'unsubscribed')),
  confirm_token_hash text, unsubscribe_token_hash text,
  confirmed_at timestamptz, unsubscribed_at timestamptz,
  created_at timestamptz not null default now()
);

create table public.consent_records (
  id bigint generated always as identity primary key,
  lead_id bigint references public.leads (id) on delete cascade,
  subscriber_id bigint references public.newsletter_subscribers (id) on delete cascade,
  purpose text not null check (purpose in ('contact_request', 'marketing_email', 'ai_chat_notice')),
  wording_version text not null,
  wording text not null,
  given_at timestamptz not null default now(),
  method text not null,
  withdrawn_at timestamptz,
  constraint belongs_to_someone check (num_nonnulls(lead_id, subscriber_id) = 1)
);
create index on public.consent_records (lead_id);
create index on public.consent_records (subscriber_id);

-- Proof of consent is never edited. The only change allowed is recording a withdrawal.
create function private.guard_consent_record() returns trigger
language plpgsql set search_path = ''
as $$
begin
  if (to_jsonb(new) - 'withdrawn_at') is distinct from (to_jsonb(old) - 'withdrawn_at') or old.withdrawn_at is not null then
    raise exception 'Consent records cannot be changed, only withdrawn once';
  end if;
  return new;
end;
$$;
create trigger guard_consent_record before update on public.consent_records
  for each row execute function private.guard_consent_record();

create table public.ai_messages (
  id bigint generated always as identity primary key,
  conversation_id bigint not null references public.ai_conversations (id) on delete cascade,
  sequence integer not null,
  role text not null check (role in ('user', 'assistant')),
  display_text text not null,
  provider_payload jsonb not null,
  tool_names text[] not null default '{}',
  created_at timestamptz not null default now(),
  unique (conversation_id, sequence)
);

create table public.ai_pending_actions (
  id bigint generated always as identity primary key,
  public_id uuid not null unique default gen_random_uuid(),
  conversation_id bigint not null references public.ai_conversations (id) on delete cascade,
  kind text not null check (kind in ('save_lead', 'request_viewing')),
  payload jsonb not null,
  status text not null default 'awaiting_visitor' check (status in ('awaiting_visitor', 'confirmed', 'cancelled', 'expired')),
  expires_at timestamptz not null,
  created_at timestamptz not null default now()
);
create index on public.ai_pending_actions (conversation_id);

-- Deleting a lead removes the conversation that produced it, unless another lead still uses it.
create function private.delete_lead_conversation() returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  if old.ai_conversation_id is not null
     and not exists (select 1 from public.leads where ai_conversation_id = old.ai_conversation_id) then
    delete from public.ai_conversations where id = old.ai_conversation_id;
  end if;
  return old;
end;
$$;
create trigger delete_lead_conversation after delete on public.leads
  for each row execute function private.delete_lead_conversation();

-- ---------------------------------------------------------------- operations
create table public.notification_outbox (
  id bigint generated always as identity primary key,
  kind text not null,
  reference_id bigint not null,
  status text not null default 'pending' check (status in ('pending', 'sent', 'failed')),
  attempts smallint not null default 0,
  next_attempt_at timestamptz not null default now(),
  last_error text,
  created_at timestamptz not null default now()
);
create index on public.notification_outbox (next_attempt_at) where status = 'pending';

create table public.audit_log (
  id bigint generated always as identity primary key,
  admin_user_id bigint references public.admin_users (id) on delete set null,
  action text not null,
  table_name text not null,
  record_id text,
  changed_fields text[] not null default '{}', -- names only, never values
  created_at timestamptz not null default now()
);
create index on public.audit_log (admin_user_id);
create index on public.audit_log (created_at desc);

create table public.rate_limits (
  bucket_key text not null, -- hashed
  window_start timestamptz not null,
  count integer not null default 0,
  primary key (bucket_key, window_start)
);

create function private.audit() returns trigger
language plpgsql security definer set search_path = ''
as $$
declare
  before_row jsonb := case when tg_op <> 'INSERT' then to_jsonb(old) end;
  after_row jsonb := case when tg_op <> 'DELETE' then to_jsonb(new) end;
begin
  insert into public.audit_log (admin_user_id, action, table_name, record_id, changed_fields)
  values (
    private.current_admin_id(), lower(tg_op), tg_table_name,
    coalesce(after_row, before_row) ->> (case when tg_table_name in ('pages', 'site_settings') then 'key' else 'id' end),
    case when tg_op = 'UPDATE' then array(
      select key from jsonb_each(after_row)
      where key <> 'updated_at' and after_row -> key is distinct from before_row -> key order by key
    ) else '{}' end
  );
  return null;
end;
$$;

do $$
declare name text;
begin
  foreach name in array array['admin_users', 'communities', 'community_facts', 'pages', 'testimonials', 'site_settings',
    'properties', 'property_images', 'property_features', 'property_consents', 'leads', 'buyer_requirements',
    'seller_details', 'lead_notes', 'appointment_requests', 'consent_records', 'newsletter_subscribers', 'ai_conversations']
  loop
    execute format('create trigger audit after insert or update or delete on public.%I for each row execute function private.audit()', name);
  end loop;
  foreach name in array array['communities', 'pages', 'testimonials', 'site_settings'] loop
    execute format('create trigger set_updated_at before update on public.%I for each row execute function private.set_updated_at()', name);
  end loop;
end;
$$;

-- ---------------------------------------------------------------- access
-- Start from nothing: Supabase grants everything on new tables by default.
revoke all on all tables in schema public from anon, authenticated;
revoke all on all sequences in schema public from anon, authenticated;

do $$
declare name text;
begin
  for name in select tablename from pg_tables where schemaname = 'public' loop
    execute format('alter table public.%I enable row level security', name);
  end loop;
end;
$$;

-- Visitors: public listing columns only. Price, street address, postcode and exact position are not granted.
grant select (id, slug, title, description, property_type, is_luxury, public_price, show_exact_address,
  public_street_address, public_postal_code, community_id, public_latitude, public_longitude, bedrooms,
  bedrooms_extra, bathrooms, square_feet, lot_size, parking_spaces, status, listing_reference, listing_brokerage,
  demo_drawing, is_featured, is_published, is_verified, is_demo, advertise_from, advertise_until, listed_at)
  on public.properties to anon;
grant select on public.property_images, public.property_features, public.communities, public.community_facts,
  public.pages, public.testimonials, public.site_settings to anon;

-- Admins: table access, narrowed by the policies below. Server-only tables are not granted at all.
grant select, insert, update, delete on public.admin_users, public.communities, public.community_facts, public.pages,
  public.testimonials, public.site_settings, public.properties, public.property_images, public.property_features,
  public.property_consents, public.leads, public.buyer_requirements, public.seller_details, public.lead_notes,
  public.appointment_requests, public.consent_records, public.newsletter_subscribers, public.ai_conversations,
  public.ai_messages, public.audit_log to authenticated;

-- The rule for a listing that visitors may see. Repeated in private.public_listings.
create policy visitors_see_public_listings on public.properties for select to anon
  using (is_published and is_verified and status <> 'unavailable' and now() >= advertise_from and now() < advertise_until);
create policy staff_read_listings on public.properties for select to authenticated using ((select private.is_staff()));
create policy staff_add_listings on public.properties for insert to authenticated with check ((select private.is_staff()));
create policy staff_edit_listings on public.properties for update to authenticated
  using ((select private.is_staff())) with check ((select private.is_staff()));
create policy owner_delete_listings on public.properties for delete to authenticated using ((select private.is_owner()));

-- Pictures and features follow their listing. The visitor's own listing rule applies inside the check.
create policy visitors_see_listing_images on public.property_images for select to anon
  using (exists (select 1 from public.properties p where p.id = property_id));
create policy visitors_see_listing_features on public.property_features for select to anon
  using (exists (select 1 from public.properties p where p.id = property_id));
create policy staff_manage_images on public.property_images for all to authenticated
  using ((select private.is_staff())) with check ((select private.is_staff()));
create policy staff_manage_features on public.property_features for all to authenticated
  using ((select private.is_staff())) with check ((select private.is_staff()));

create policy staff_read_consents on public.property_consents for select to authenticated using ((select private.is_staff()));
create policy staff_add_consents on public.property_consents for insert to authenticated with check ((select private.is_staff()));
create policy owner_edit_consents on public.property_consents for update to authenticated
  using ((select private.is_owner())) with check ((select private.is_owner()));
create policy owner_delete_consents on public.property_consents for delete to authenticated using ((select private.is_owner()));

create policy visitors_see_published_communities on public.communities for select to anon using (is_published);
create policy visitors_see_published_facts on public.community_facts for select to anon
  using (exists (select 1 from public.communities c where c.id = community_id));
create policy visitors_see_pages on public.pages for select to anon using (true);
create policy visitors_see_testimonials on public.testimonials for select to anon
  using (is_published and (consent_expires_at is null or consent_expires_at > now()));
create policy visitors_see_public_settings on public.site_settings for select to anon using (is_public);

do $$
declare name text;
begin
  foreach name in array array['communities', 'community_facts', 'pages', 'testimonials'] loop
    execute format('create policy staff_read on public.%I for select to authenticated using ((select private.is_staff()))', name);
    execute format('create policy staff_edit on public.%I for update to authenticated using ((select private.is_staff())) with check ((select private.is_staff()))', name);
    execute format('create policy staff_add on public.%I for insert to authenticated with check ((select private.is_staff()))', name);
    execute format('create policy owner_delete on public.%I for delete to authenticated using ((select private.is_owner()))', name);
  end loop;
end;
$$;

create policy staff_read_settings on public.site_settings for select to authenticated using ((select private.is_staff()));
create policy owner_manage_settings on public.site_settings for all to authenticated
  using ((select private.is_owner())) with check ((select private.is_owner()));

-- Personal information: staff and owner with a second login factor; only the owner deletes.
do $$
declare name text;
begin
  foreach name in array array['leads', 'buyer_requirements', 'seller_details', 'lead_notes', 'appointment_requests'] loop
    execute format('create policy staff_read on public.%I for select to authenticated using ((select private.staff_with_mfa()))', name);
    execute format('create policy staff_add on public.%I for insert to authenticated with check ((select private.staff_with_mfa()))', name);
    execute format('create policy staff_edit on public.%I for update to authenticated using ((select private.staff_with_mfa())) with check ((select private.staff_with_mfa()))', name);
    execute format('create policy owner_delete on public.%I for delete to authenticated using ((select private.owner_with_mfa()))', name);
  end loop;
  foreach name in array array['consent_records', 'newsletter_subscribers'] loop
    execute format('create policy staff_read on public.%I for select to authenticated using ((select private.staff_with_mfa()))', name);
    execute format('create policy owner_withdraw on public.%I for update to authenticated using ((select private.owner_with_mfa())) with check ((select private.owner_with_mfa()))', name);
    execute format('create policy owner_delete on public.%I for delete to authenticated using ((select private.owner_with_mfa()))', name);
  end loop;
end;
$$;

-- Conversations: staff see only those that became a lead; the owner sees and deletes all.
create policy staff_read_lead_conversations on public.ai_conversations for select to authenticated
  using ((select private.owner_with_mfa()) or ((select private.staff_with_mfa()) and exists (select 1 from public.leads l where l.ai_conversation_id = ai_conversations.id)));
create policy owner_delete_conversations on public.ai_conversations for delete to authenticated using ((select private.owner_with_mfa()));
create policy read_messages_of_visible_conversations on public.ai_messages for select to authenticated
  using ((select private.staff_with_mfa()) and exists (select 1 from public.ai_conversations c where c.id = conversation_id));

-- Each admin can read their own row. The owner manages everyone and reads the audit log.
create policy admins_read_themselves on public.admin_users for select to authenticated using (user_id = (select auth.uid()));
create policy owner_manage_admins on public.admin_users for all to authenticated
  using ((select private.owner_with_mfa())) with check ((select private.owner_with_mfa()));
create policy owner_reads_audit_log on public.audit_log for select to authenticated using ((select private.owner_with_mfa()));

-- No policies, and no grants, on: saved_properties, ai_pending_actions, notification_outbox, rate_limits.
-- Only trusted server code with the secret key reaches them.
