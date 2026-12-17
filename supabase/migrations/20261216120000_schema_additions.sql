-- Completes the owner's database design (2026-12-12). Only adds: nothing is removed, renamed or rewritten.

-- ---------------------------------------------------------------- listings for sale or rent
-- Every page presents a price as a sale price, so a rental can be prepared but not published yet. When the website
-- can show rentals, a later migration drops rentals_not_shown_yet and adds the type to the public search.
alter table public.properties
  add column listing_type text not null default 'sale' check (listing_type in ('sale', 'rent')),
  add constraint rentals_not_shown_yet check (listing_type = 'sale' or not is_published),
  add constraint rentals_are_not_sold check (listing_type = 'sale' or status <> 'sold');
comment on column public.properties.list_price is 'Canadian dollars. The asking price for a sale, the rent per month for a rental.';

-- City and province belong to the place, not to each listing, so they cannot disagree between two homes.
alter table public.communities add column province text not null default 'ON' check (province ~ '^[A-Z]{2}$');

-- The same MLS number cannot be entered twice.
create unique index listing_reference_once on public.properties (lower(trim(listing_reference)))
  where listing_reference is not null and not is_demo;

-- ---------------------------------------------------------------- viewing date and time
-- Beside preferred_times, which keeps the visitor's own words ("weekday evenings").
alter table public.appointment_requests
  add column preferred_date date,
  add column preferred_time time,
  add constraint preferred_time_needs_a_date check (preferred_time is null or preferred_date is not null);

-- ---------------------------------------------------------------- when a record last changed
alter table public.property_images add column created_at timestamptz not null default now();
do $$
declare name text;
begin
  foreach name in array array['admin_users', 'leads', 'appointment_requests', 'property_images'] loop
    execute format('alter table public.%I add column updated_at timestamptz not null default now()', name);
    execute format('create trigger set_updated_at before update on public.%I for each row execute function private.set_updated_at()', name);
  end loop;
end;
$$;

-- ---------------------------------------------------------------- the design's table names
-- Six tables in the design already exist under other names. These read-only views give them the design's names, so no
-- personal information is stored twice. security_invoker: the reader's own access rules apply to every row.

-- The login email stays in Supabase's own login table. The owner sees every admin's; an admin sees their own.
create function private.login_email(login uuid) returns text
language sql stable security definer set search_path = ''
as $$
  select u.email::text from auth.users u
  where u.id = login and (private.owner_with_mfa() or (login = (select auth.uid()) and private.staff_with_mfa()));
$$;
revoke execute on function private.login_email(uuid) from public;
grant execute on function private.login_email(uuid) to authenticated;

create view public.profiles with (security_invoker = true) as
select a.user_id, a.display_name as full_name, private.login_email(a.user_id) as email, a.role, a.is_active, a.created_at, a.updated_at
from public.admin_users a;

create view public.viewing_requests with (security_invoker = true) as
select r.id, r.property_id, r.lead_id, r.preferred_date, r.preferred_time, r.preferred_times, l.message as additional_message,
  r.status, r.created_at, r.updated_at
from public.appointment_requests r join public.leads l on l.id = r.lead_id
where r.kind = 'viewing';

create view public.contact_messages with (security_invoker = true) as
select l.id, l.full_name as name, l.email, l.phone, l.message,
  exists (select 1 from public.consent_records c
    where c.lead_id = l.id and c.purpose = 'contact_request' and c.withdrawn_at is null) as consent,
  l.created_at as submitted_at
from public.leads l where l.source = 'website_form';

create view public.chatbot_conversations with (security_invoker = true) as
select c.id, c.visitor_hash as session_identifier, l.id as lead_id, l.ai_summary as summary, c.created_at
from public.ai_conversations c left join public.leads l on l.ai_conversation_id = c.id;

create view public.chatbot_messages with (security_invoker = true) as
select m.id, m.conversation_id, m.role as sender, m.display_text as content, m.created_at
from public.ai_messages m;

create view public.activity_logs with (security_invoker = true) as
select g.id, a.user_id, g.action, g.table_name as record_type, g.record_id, g.created_at
from public.audit_log g left join public.admin_users a on a.id = g.admin_user_id;

-- Supabase grants everything on new views by default. Take that away, then let signed-in admins read.
revoke all on public.profiles, public.viewing_requests, public.contact_messages, public.chatbot_conversations,
  public.chatbot_messages, public.activity_logs from public, anon, authenticated, service_role;
grant select on public.profiles, public.viewing_requests, public.contact_messages, public.chatbot_conversations,
  public.chatbot_messages, public.activity_logs to authenticated;
