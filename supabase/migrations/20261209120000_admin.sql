-- The admin dashboard. Each screen and each change is one function, run with the admin's own rights (security
-- invoker), so every access rule in the core migration still applies: a function cannot show or change anything
-- the admin could not reach directly. The website checks input first; the tables' own constraints check it again.

-- ---------------------------------------------------------------- listing photographs
-- Photographs are stored privately. A visitor may read one only while its listing is advertised, so a sale or an
-- expired permission removes the photographs at the same moment as the listing, with no clean-up job.
-- Each photograph is stored twice: full size, and a smaller copy for listing cards.
create function private.card_photo_path(storage_path text) returns text
language sql immutable set search_path = ''
as $$ select regexp_replace(storage_path, '\.webp$', '-card.webp'); $$;
grant execute on function private.card_photo_path(text) to anon, authenticated, service_role;

update storage.buckets set public = false where id = 'property-images';

create policy visitors_read_advertised_photos on storage.objects for select to anon
  using (bucket_id = 'property-images' and exists (
    select 1 from public.property_images i join private.public_listings l on l.id = i.property_id
    where storage.objects.name in (i.storage_path, private.card_photo_path(i.storage_path))));

-- ---------------------------------------------------------------- safeguards
-- The business must always have an active owner, or nobody could manage admins again.
create function private.keep_an_owner() returns trigger
language plpgsql set search_path = ''
as $$
begin
  if (tg_op = 'DELETE' or new.role <> 'owner' or not new.is_active) and old.role = 'owner' and old.is_active
     and not exists (select 1 from public.admin_users where role = 'owner' and is_active and id <> old.id) then
    raise exception 'There must always be one active owner';
  end if;
  return case when tg_op = 'DELETE' then old else new end;
end;
$$;
create trigger keep_an_owner before update or delete on public.admin_users
  for each row execute function private.keep_an_owner();

-- Names of colleagues, for notes and the activity log. Staff cannot read the admin list itself.
create function private.admin_name(admin_id bigint) returns text
language sql stable security definer set search_path = ''
as $$ select display_name from public.admin_users where id = admin_id and (select private.is_staff()); $$;

create function private.is_public(p public.properties) returns boolean
language sql stable set search_path = ''
as $$ select coalesce(p.is_published and p.is_verified and p.status <> 'unavailable'
         and now() >= p.advertise_from and now() < p.advertise_until, false); $$;

grant execute on function private.admin_name(bigint), private.is_public(public.properties) to authenticated;

-- ---------------------------------------------------------------- the signed-in admin
create function public.admin_me() returns jsonb
language sql stable set search_path = ''
as $$
  select jsonb_build_object('id', a.id, 'displayName', a.display_name, 'role', a.role)
  from public.admin_users a where a.user_id = (select auth.uid()) and a.is_active;
$$;

create function public.admin_overview() returns jsonb
language sql stable set search_path = ''
as $$
  select jsonb_build_object(
    'newLeads', (select count(*) from public.leads where status = 'new'),
    'followUpsDue', (select count(*) from public.leads l where l.status not in ('converted', 'closed')
      and (select n.follow_up_at from public.lead_notes n where n.lead_id = l.id order by n.created_at desc, n.id desc limit 1) <= now()),
    'requestedAppointments', (select count(*) from public.appointment_requests where status = 'requested'),
    'publicListings', (select count(*) from public.properties p where private.is_public(p)),
    'endingSoon', (select count(*) from public.properties p
      where private.is_public(p) and p.advertise_until < now() + interval '14 days'),
    'unpublished', (select count(*) from public.properties where not is_published));
$$;

-- ---------------------------------------------------------------- listings
create function public.admin_communities() returns jsonb
language sql stable set search_path = ''
as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', c.id, 'name', concat_ws(', ', c.name, parent.name))
    order by c.region, coalesce(parent.name, c.name), parent.name nulls first, c.name), '[]')
  from public.communities c left join public.communities parent on parent.id = c.parent_id;
$$;

create function public.admin_properties(criteria jsonb default '{}') returns jsonb
language sql stable set search_path = ''
as $$
  select coalesce(jsonb_agg(jsonb_build_object(
      'id', p.id, 'slug', p.slug, 'title', p.title, 'status', p.status, 'type', p.property_type,
      'community', c.name, 'listPrice', p.list_price, 'isPublished', p.is_published, 'isVerified', p.is_verified,
      'isDemo', p.is_demo, 'isFeatured', p.is_featured, 'isPublic', private.is_public(p),
      'advertiseUntil', p.advertise_until, 'updatedAt', p.updated_at,
      'endingSoon', private.is_public(p) and p.advertise_until < now() + interval '14 days',
      'cover', (select i.storage_path from public.property_images i where i.property_id = p.id and i.is_cover))
    order by p.updated_at desc, p.id desc), '[]')
  from public.properties p join public.communities c on c.id = p.community_id
  where (coalesce(criteria ->> 'status', '') = '' or p.status = criteria ->> 'status')
    and (coalesce(trim(criteria ->> 'q'), '') = '' or strpos(
      private.plain(concat_ws(' ', p.title, p.slug, p.listing_reference, c.name)), private.plain(trim(criteria ->> 'q'))) > 0);
$$;

create function public.admin_property(property_id bigint) returns jsonb
language sql stable set search_path = ''
as $$
  select jsonb_build_object(
    'id', p.id, 'slug', p.slug, 'title', p.title, 'description', p.description, 'type', p.property_type,
    'isLuxury', p.is_luxury, 'listPrice', p.list_price, 'streetAddress', p.street_address, 'postalCode', p.postal_code,
    'showExactAddress', p.show_exact_address, 'communityId', p.community_id, 'latitude', p.latitude, 'longitude', p.longitude,
    'bedrooms', p.bedrooms, 'bedroomsExtra', p.bedrooms_extra, 'bathrooms', p.bathrooms, 'squareFeet', p.square_feet,
    'lotSize', p.lot_size, 'parkingSpaces', p.parking_spaces, 'status', p.status, 'listingReference', p.listing_reference,
    'listingBrokerage', p.listing_brokerage, 'isFeatured', p.is_featured, 'isPublished', p.is_published,
    'isVerified', p.is_verified, 'isDemo', p.is_demo, 'isPublic', private.is_public(p),
    'advertiseFrom', p.advertise_from, 'advertiseUntil', p.advertise_until, 'listedAt', p.listed_at, 'updatedAt', p.updated_at,
    'features', coalesce((select jsonb_agg(f.label order by f.position, f.id) from public.property_features f where f.property_id = p.id), '[]'),
    'images', coalesce((select jsonb_agg(jsonb_build_object('id', i.id, 'path', i.storage_path, 'alt', i.alt_text,
        'width', i.width, 'height', i.height, 'isCover', i.is_cover) order by i.position, i.id)
      from public.property_images i where i.property_id = p.id), '[]'),
    'consents', coalesce((select jsonb_agg(jsonb_build_object('id', k.id, 'kind', k.kind, 'party', k.party,
        'effectiveAt', k.effective_at, 'expiresAt', k.expires_at, 'documentReference', k.document_reference,
        'withdrawnAt', k.withdrawn_at) order by k.effective_at desc, k.id desc)
      from public.property_consents k where k.property_id = p.id), '[]'))
  from public.properties p where p.id = property_id;
$$;

-- Creates or updates a listing and replaces its features, in one transaction. Returns the listing's id.
create function public.admin_save_property(property_id bigint, fields jsonb) returns bigint
language plpgsql set search_path = ''
as $$
declare
  saved bigint := property_id;
begin
  if saved is null then
    insert into public.properties (slug, title, property_type, list_price, community_id)
    values (fields ->> 'slug', fields ->> 'title', fields ->> 'type', (fields ->> 'listPrice')::numeric, (fields ->> 'communityId')::bigint)
    returning id into saved;
  end if;

  update public.properties set
    slug = fields ->> 'slug',
    title = fields ->> 'title',
    description = coalesce(fields ->> 'description', ''),
    property_type = fields ->> 'type',
    is_luxury = coalesce((fields ->> 'isLuxury')::boolean, false),
    list_price = (fields ->> 'listPrice')::numeric,
    street_address = nullif(trim(fields ->> 'streetAddress'), ''),
    postal_code = nullif(trim(fields ->> 'postalCode'), ''),
    show_exact_address = coalesce((fields ->> 'showExactAddress')::boolean, false),
    community_id = (fields ->> 'communityId')::bigint,
    latitude = (fields ->> 'latitude')::numeric,
    longitude = (fields ->> 'longitude')::numeric,
    bedrooms = (fields ->> 'bedrooms')::smallint,
    bedrooms_extra = (fields ->> 'bedroomsExtra')::smallint,
    bathrooms = (fields ->> 'bathrooms')::numeric,
    square_feet = (fields ->> 'squareFeet')::integer,
    lot_size = nullif(trim(fields ->> 'lotSize'), ''),
    parking_spaces = (fields ->> 'parkingSpaces')::smallint,
    status = fields ->> 'status',
    listing_reference = nullif(trim(fields ->> 'listingReference'), ''),
    listing_brokerage = nullif(trim(fields ->> 'listingBrokerage'), ''),
    is_featured = coalesce((fields ->> 'isFeatured')::boolean, false),
    is_published = coalesce((fields ->> 'isPublished')::boolean, false),
    is_verified = coalesce((fields ->> 'isVerified')::boolean, false),
    advertise_from = (fields ->> 'advertiseFrom')::timestamptz,
    advertise_until = (fields ->> 'advertiseUntil')::timestamptz
  where id = saved;
  if not found then raise exception 'This listing was not found' using errcode = 'P0002'; end if;

  if fields ? 'features' then
    delete from public.property_features where property_features.property_id = saved;
    insert into public.property_features (property_id, label, position)
    select saved, trim(f.label), f.n - 1
    from jsonb_array_elements_text(fields -> 'features') with ordinality as f(label, n)
    where trim(f.label) <> '';
  end if;
  return saved;
end;
$$;

-- Removing a listing returns its photograph paths, so the website can delete the files too.
create function public.admin_delete_property(property_id bigint) returns jsonb
language plpgsql set search_path = ''
as $$
declare
  paths jsonb;
begin
  if not exists (select 1 from public.properties p where p.id = admin_delete_property.property_id) then
    raise exception 'This listing was not found' using errcode = 'P0002';
  end if;
  select coalesce(jsonb_agg(storage_path), '[]') into paths from public.property_images i where i.property_id = admin_delete_property.property_id;
  delete from public.properties p where p.id = admin_delete_property.property_id;
  if not found then raise exception 'Only the owner can delete a listing' using errcode = '42501'; end if;
  return paths;
end;
$$;

create function public.admin_add_consent(property_id bigint, fields jsonb) returns bigint
language sql set search_path = ''
as $$
  insert into public.property_consents (property_id, kind, party, effective_at, expires_at, document_reference)
  values (property_id, fields ->> 'kind', fields ->> 'party', (fields ->> 'effectiveAt')::timestamptz,
          (fields ->> 'expiresAt')::timestamptz, trim(fields ->> 'documentReference'))
  returning id;
$$;

-- ---------------------------------------------------------------- photographs
-- The first photograph becomes the cover.
create function public.admin_add_image(property_id bigint, storage_path text, alt_text text, width integer, height integer) returns bigint
language sql set search_path = ''
as $$
  insert into public.property_images (property_id, storage_path, alt_text, width, height, position, is_cover)
  values (property_id, storage_path, trim(alt_text), width, height,
    coalesce((select max(position) + 1 from public.property_images i where i.property_id = admin_add_image.property_id), 0),
    not exists (select 1 from public.property_images i where i.property_id = admin_add_image.property_id and i.is_cover))
  returning id;
$$;

create function public.admin_update_image(image_id bigint, alt_text text) returns void
language plpgsql set search_path = ''
as $$
begin
  update public.property_images set alt_text = trim(admin_update_image.alt_text) where id = image_id;
  if not found then raise exception 'This photograph was not found' using errcode = 'P0002'; end if;
end;
$$;

create function public.admin_set_cover(image_id bigint) returns void
language plpgsql set search_path = ''
as $$
declare
  listing bigint;
begin
  select property_id into listing from public.property_images where id = image_id;
  if listing is null then raise exception 'This photograph was not found' using errcode = 'P0002'; end if;
  update public.property_images set is_cover = false where property_id = listing and is_cover and id <> image_id;
  update public.property_images set is_cover = true where id = image_id;
end;
$$;

-- Moves a photograph one place earlier (-1) or later (1) in the gallery.
create function public.admin_move_image(image_id bigint, direction integer) returns void
language plpgsql set search_path = ''
as $$
declare
  listing bigint;
begin
  select property_id into listing from public.property_images where id = image_id;
  if listing is null then raise exception 'This photograph was not found' using errcode = 'P0002'; end if;
  with ordered as (
    select id, row_number() over (order by position, id) - 1 as place from public.property_images where property_id = listing
  ), target as (select place from ordered where id = image_id),
  moved as (
    select o.id, case
      when o.id = image_id then greatest(0, least((select max(place) from ordered), t.place + sign(direction)))
      when o.place = t.place + sign(direction) then t.place
      else o.place end as place
    from ordered o, target t
  )
  update public.property_images i set position = m.place from moved m where i.id = m.id;
end;
$$;

-- Returns the removed file's path. A published listing must keep a cover, so the next photograph takes its place.
create function public.admin_delete_image(image_id bigint) returns text
language plpgsql set search_path = ''
as $$
declare
  removed public.property_images;
  listing public.properties;
begin
  delete from public.property_images where id = image_id returning * into removed;
  if removed.id is null then raise exception 'This photograph was not found' using errcode = 'P0002'; end if;
  if removed.is_cover then
    update public.property_images set is_cover = true
    where id = (select id from public.property_images where property_id = removed.property_id order by position, id limit 1);
    if not found then
      select * into listing from public.properties where id = removed.property_id;
      if listing.is_published and not listing.is_demo then
        raise exception 'A published listing needs a cover photograph. Add another photograph first, or unpublish the listing';
      end if;
    end if;
  end if;
  return removed.storage_path;
end;
$$;

-- ---------------------------------------------------------------- leads
create function public.admin_leads(criteria jsonb default '{}') returns jsonb
language sql stable set search_path = ''
as $$
  select coalesce(jsonb_agg(jsonb_build_object(
      'id', l.id, 'type', l.lead_type, 'fullName', l.full_name, 'email', l.email, 'phone', l.phone,
      'source', l.source, 'status', l.status, 'createdAt', l.created_at, 'lastActivityAt', l.last_activity_at,
      'property', (select p.title from public.properties p where p.id = l.property_id),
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

create function public.admin_lead(lead_id bigint) returns jsonb
language sql stable set search_path = ''
as $$
  select jsonb_build_object(
    'id', l.id, 'type', l.lead_type, 'fullName', l.full_name, 'email', l.email, 'phone', l.phone,
    'preferredLocation', l.preferred_location, 'timeline', l.timeline, 'message', l.message,
    'budgetMin', l.budget_min, 'budgetMax', l.budget_max, 'source', l.source, 'status', l.status,
    'createdAt', l.created_at, 'lastActivityAt', l.last_activity_at,
    'property', (select jsonb_build_object('id', p.id, 'title', p.title, 'slug', p.slug) from public.properties p where p.id = l.property_id),
    'buyer', (select jsonb_build_object('propertyTypes', b.property_types, 'bedroomsMin', b.bedrooms_min,
        'bathroomsMin', b.bathrooms_min, 'neighbourhood', b.neighbourhood, 'preapproval', b.preapproval_status,
        'otherPreferences', b.other_preferences) from public.buyer_requirements b where b.lead_id = l.id),
    'seller', (select jsonb_build_object('propertyAddress', s.property_address, 'propertyType', s.property_type,
        'bedrooms', s.bedrooms, 'bathrooms', s.bathrooms, 'approximateSize', s.approximate_size,
        'alreadyListed', s.already_listed, 'otherInformation', s.other_information) from public.seller_details s where s.lead_id = l.id),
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

create function public.admin_set_lead_status(lead_id bigint, status text) returns void
language plpgsql set search_path = ''
as $$
begin
  update public.leads set status = admin_set_lead_status.status, last_activity_at = now() where id = lead_id;
  if not found then raise exception 'This lead was not found' using errcode = 'P0002'; end if;
end;
$$;

create function public.admin_add_note(lead_id bigint, body text, follow_up_at timestamptz) returns bigint
language plpgsql set search_path = ''
as $$
declare
  note bigint;
begin
  update public.leads set last_activity_at = now() where id = lead_id;
  if not found then raise exception 'This lead was not found' using errcode = 'P0002'; end if;
  insert into public.lead_notes (lead_id, admin_user_id, body, follow_up_at)
  values (lead_id, private.current_admin_id(), trim(body), follow_up_at) returning id into note;
  return note;
end;
$$;

create function public.admin_delete_lead(lead_id bigint) returns void
language plpgsql set search_path = ''
as $$
begin
  if not exists (select 1 from public.leads where id = lead_id) then raise exception 'This lead was not found' using errcode = 'P0002'; end if;
  delete from public.leads where id = lead_id;
  if not found then raise exception 'Only the owner can delete a lead' using errcode = '42501'; end if;
end;
$$;

-- ---------------------------------------------------------------- appointments
create function public.admin_appointments(criteria jsonb default '{}') returns jsonb
language sql stable set search_path = ''
as $$
  select coalesce(jsonb_agg(jsonb_build_object(
      'id', a.id, 'kind', a.kind, 'preferredTimes', a.preferred_times, 'status', a.status, 'createdAt', a.created_at,
      'leadId', l.id, 'fullName', l.full_name, 'property', p.title)
    order by (a.status = 'requested') desc, a.created_at desc, a.id desc), '[]')
  from public.appointment_requests a
  join public.leads l on l.id = a.lead_id
  left join public.properties p on p.id = a.property_id
  where coalesce(criteria ->> 'status', '') = '' or a.status = criteria ->> 'status';
$$;

-- Confirming a viewing also moves an early-stage lead to "Appointment scheduled".
create function public.admin_set_appointment_status(appointment_id bigint, status text) returns void
language plpgsql set search_path = ''
as $$
declare
  lead bigint;
begin
  update public.appointment_requests set status = admin_set_appointment_status.status where id = appointment_id
  returning lead_id into lead;
  if lead is null then raise exception 'This appointment was not found' using errcode = 'P0002'; end if;
  update public.leads set last_activity_at = now(),
    status = case when admin_set_appointment_status.status = 'confirmed' and leads.status in ('new', 'contacted', 'qualified')
      then 'appointment_scheduled' else leads.status end
  where id = lead;
end;
$$;

-- ---------------------------------------------------------------- testimonials
create function public.admin_testimonials() returns jsonb
language sql stable set search_path = ''
as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', t.id, 'clientDisplayName', t.client_display_name, 'quote', t.quote,
      'consentReference', t.consent_reference, 'consentExpiresAt', t.consent_expires_at, 'isPublished', t.is_published,
      'updatedAt', t.updated_at) order by t.created_at desc, t.id desc), '[]')
  from public.testimonials t;
$$;

create function public.admin_save_testimonial(testimonial_id bigint, fields jsonb) returns bigint
language plpgsql set search_path = ''
as $$
declare
  saved bigint := testimonial_id;
begin
  if saved is null then
    insert into public.testimonials (client_display_name, quote) values (trim(fields ->> 'clientDisplayName'), trim(fields ->> 'quote'))
    returning id into saved;
  end if;
  update public.testimonials set
    client_display_name = trim(fields ->> 'clientDisplayName'), quote = trim(fields ->> 'quote'),
    consent_reference = nullif(trim(fields ->> 'consentReference'), ''),
    consent_expires_at = (fields ->> 'consentExpiresAt')::timestamptz,
    is_published = coalesce((fields ->> 'isPublished')::boolean, false)
  where id = saved;
  if not found then raise exception 'This testimonial was not found' using errcode = 'P0002'; end if;
  return saved;
end;
$$;

create function public.admin_delete_testimonial(testimonial_id bigint) returns void
language plpgsql set search_path = ''
as $$
begin
  if not exists (select 1 from public.testimonials where id = testimonial_id) then raise exception 'This testimonial was not found' using errcode = 'P0002'; end if;
  delete from public.testimonials where id = testimonial_id;
  if not found then raise exception 'Only the owner can delete a testimonial' using errcode = '42501'; end if;
end;
$$;

-- Published testimonials whose consent has not expired, for the homepage.
create function public.published_testimonials() returns jsonb
language sql stable set search_path = ''
as $$
  select coalesce(jsonb_agg(jsonb_build_object('name', t.client_display_name, 'quote', t.quote) order by t.created_at desc, t.id desc), '[]')
  from public.testimonials t where t.is_published and (t.consent_expires_at is null or t.consent_expires_at > now());
$$;

-- ---------------------------------------------------------------- admins and the activity log
create function public.admin_admins() returns jsonb
language sql stable set search_path = ''
as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', a.id, 'userId', a.user_id, 'displayName', a.display_name,
      'role', a.role, 'isActive', a.is_active, 'createdAt', a.created_at) order by a.is_active desc, a.role, a.display_name), '[]')
  from public.admin_users a;
$$;

-- The owner adds an admin after the login has been invited. Returns the new admin's id.
create function public.admin_add_admin(user_id uuid, display_name text, role text) returns bigint
language sql set search_path = ''
as $$
  insert into public.admin_users (user_id, display_name, role) values (user_id, trim(display_name), role) returning id;
$$;

-- Changes an admin's role or access. Returns their login id, so the website can end their sessions too.
create function public.admin_update_admin(admin_id bigint, role text, is_active boolean) returns uuid
language plpgsql set search_path = ''
as $$
declare
  login uuid;
begin
  update public.admin_users set role = admin_update_admin.role, is_active = admin_update_admin.is_active
  where id = admin_id returning user_id into login;
  if login is null then raise exception 'Only the owner can change admins' using errcode = '42501'; end if;
  return login;
end;
$$;

create function public.admin_activity(result_offset integer default 0) returns jsonb
language sql stable set search_path = ''
as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', e.id, 'admin', private.admin_name(e.admin_user_id), 'action', e.action,
      'table', e.table_name, 'record', e.record_id, 'fields', e.changed_fields, 'at', e.created_at) order by e.id desc), '[]')
  from (select * from public.audit_log order by id desc offset greatest(result_offset, 0) limit 100) e;
$$;

-- ---------------------------------------------------------------- who may call what
do $$
declare
  fn regprocedure;
begin
  for fn in select p.oid::regprocedure from pg_proc p join pg_namespace n on n.oid = p.pronamespace
            where n.nspname = 'public' and p.proname like 'admin\_%' loop
    execute format('revoke execute on function %s from public, anon', fn);
    execute format('grant execute on function %s to authenticated', fn);
  end loop;
end;
$$;
revoke execute on function public.published_testimonials() from public;
grant execute on function public.published_testimonials() to anon, authenticated, service_role;

-- ---------------------------------------------------------------- photographs on the public site
-- A listing card carries its cover photograph, and a listing page all of its photographs, once they exist.
-- Demonstration homes have none, so their answers stay exactly as before.
create or replace function private.card(l private.public_listings) returns jsonb
language sql stable set search_path = ''
as $$
  select jsonb_build_object(
    'slug', l.slug, 'title', l.title, 'type', l.property_type, 'price', l.price, 'place', l.place,
    'community', l.community_slug, 'bedrooms', l.bedrooms, 'bathrooms', l.bathrooms, 'squareFeet', l.square_feet,
    'status', l.status, 'listingBrokerage', l.listing_brokerage, 'drawing', l.drawing, 'isDemo', l.is_demo)
  || coalesce((select jsonb_build_object('photo', jsonb_build_object('path', i.storage_path, 'alt', i.alt_text, 'width', i.width, 'height', i.height))
      from public.property_images i where i.property_id = l.id and i.is_cover), '{}');
$$;

create or replace function public.property_details(listing_slug text) returns jsonb
language sql stable set search_path = ''
as $$
  select private.card(l) || jsonb_build_object(
    'description', l.description, 'features', to_jsonb(l.features), 'lotSize', l.lot_size,
    'parkingSpaces', l.parking_spaces, 'listingReference', l.listing_reference, 'address', l.address,
    'listedAt', to_char(l.listed_at at time zone 'America/Toronto', 'YYYY-MM-DD'))
  || coalesce((select jsonb_build_object('photos', jsonb_agg(jsonb_build_object('path', i.storage_path, 'alt', i.alt_text,
        'width', i.width, 'height', i.height) order by i.position, i.id))
      from public.property_images i where i.property_id = l.id having count(*) > 0), '{}')
  from private.public_listings l where l.slug = listing_slug;
$$;

-- ---------------------------------------------------------------- listing safeguard, refined
-- Found while testing the dashboard: marking a published listing Sold cleared its dates and then failed the
-- publishing check, so the sale could not be saved. Now the sale saves and the listing hides. Dates entered in the
-- same save, from a new consent, are kept.
create or replace function private.guard_property() returns trigger
language plpgsql set search_path = ''
as $$
declare
  permission_ended boolean := false;
begin
  if new.is_demo and not private.allow_demo() then
    raise exception 'Demonstration listings are not allowed in this database';
  end if;

  -- A sale or lease ends the original permission to advertise. The listing hides until a new consent is recorded.
  if tg_op = 'UPDATE' and new.status is distinct from old.status and new.status in ('pending', 'sold', 'leased')
     and new.advertise_from is not distinct from old.advertise_from and new.advertise_until is not distinct from old.advertise_until then
    new.advertise_from := null;
    new.advertise_until := null;
    permission_ended := true;
  end if;

  if new.is_published and not new.is_demo then
    if nullif(trim(coalesce(new.listing_brokerage, '')), '') is null then
      raise exception 'A listing needs its listing brokerage before it is published';
    end if;
    if (new.advertise_from is null or new.advertise_until is null) and not permission_ended then
      raise exception 'A listing needs advertising dates from the owner''s consent before it is published';
    end if;
    if not exists (select 1 from public.property_images where property_id = new.id and is_cover) then
      raise exception 'A listing needs a cover photograph before it is published';
    end if;
  end if;
  return new;
end;
$$;
