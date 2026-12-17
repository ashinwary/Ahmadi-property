-- The public listing search. These functions are the only way the website and Ahmadi AI read listings.
-- They run with the caller's rights, so the visitor rules and column grants still apply, and they repeat the
-- visibility rule so an admin's session never shows a hidden home on the public site.
-- Results match src/features/properties/rules.ts. Both are checked by the same tests.

create view private.public_listings with (security_invoker = true) as
select
  p.id, p.slug, p.title, p.description, p.property_type, p.is_luxury, p.public_price as price,
  c.slug as community_slug, parent.slug as parent_slug, concat_ws(', ', c.name, parent.name) as place,
  case when p.public_street_address is not null
    then p.public_street_address || ', ' || concat_ws(', ', c.name, parent.name) || ' ' || p.public_postal_code end as address,
  p.bedrooms, p.bathrooms, p.square_feet, p.lot_size, p.parking_spaces, p.status, p.listing_reference,
  p.listing_brokerage, p.is_demo, p.is_featured, p.listed_at,
  coalesce(p.demo_drawing, case p.property_type
    when 'semi_detached' then 'semi' when 'townhouse' then 'townhouse' when 'condo' then 'condo'
    when 'commercial' then 'commercial' when 'vacant_land' then 'land' else 'detached' end) as drawing,
  coalesce(f.labels, '{}') as features,
  private.plain(concat_ws(' ', p.title, p.description, array_to_string(f.labels, ' '), concat_ws(', ', c.name, parent.name))) as search_text
from public.properties p
join public.communities c on c.id = p.community_id
left join public.communities parent on parent.id = c.parent_id
left join lateral (
  select array_agg(label order by position, id) as labels from public.property_features where property_id = p.id
) f on true
where p.is_published and p.is_verified and p.status <> 'unavailable'
  and now() >= p.advertise_from and now() < p.advertise_until;

grant select on private.public_listings to anon, authenticated, service_role;

create function private.card(l private.public_listings) returns jsonb
language sql stable set search_path = ''
as $$
  select jsonb_build_object(
    'slug', l.slug, 'title', l.title, 'type', l.property_type, 'price', l.price, 'place', l.place,
    'community', l.community_slug, 'bedrooms', l.bedrooms, 'bathrooms', l.bathrooms, 'squareFeet', l.square_feet,
    'status', l.status, 'listingBrokerage', l.listing_brokerage, 'drawing', l.drawing, 'isDemo', l.is_demo);
$$;

-- A whole number from text, or nothing. Anything else in the request is ignored, as on the website.
create function private.whole(value text, most integer) returns integer
language sql immutable set search_path = ''
as $$ select case when value ~ '^\d{1,9}$' and value::bigint between 1 and most then value::integer end; $$;

create function public.search_properties(criteria jsonb, result_offset integer default 0, result_limit integer default 12)
returns jsonb
language sql stable set search_path = ''
as $$
  with wanted as (
    select
      nullif(trim(criteria ->> 'q'), '') as q,
      criteria ->> 'location' as location,
      private.whole(criteria ->> 'minPrice', 100000000) as min_price,
      private.whole(criteria ->> 'maxPrice', 100000000) as max_price,
      criteria ->> 'type' as kind,
      private.whole(criteria ->> 'beds', 10) as beds,
      private.whole(criteria ->> 'baths', 10) as baths,
      case when criteria ->> 'status' in ('active', 'pending', 'sold', 'leased') then criteria ->> 'status' else 'active' end as status,
      case when criteria ->> 'sort' in ('newest', 'price_low', 'price_high', 'largest') then criteria ->> 'sort' else 'newest' end as sort
  ),
  found as (
    select l as listing, l.price, l.square_feet, l.listed_at, l.slug, w.sort
    from private.public_listings l, wanted w
    where l.status = w.status
      and (w.location is null or l.community_slug = w.location or l.parent_slug = w.location)
      and (w.min_price is null or l.price >= w.min_price)
      and (w.max_price is null or l.price <= w.max_price)
      and (w.kind is null or (w.kind = 'luxury' and l.is_luxury) or l.property_type = w.kind)
      and (w.beds is null or coalesce(l.bedrooms, 0) >= w.beds)
      and (w.baths is null or coalesce(l.bathrooms, 0) >= w.baths)
      and (w.q is null or not exists (
        select 1 from regexp_split_to_table(private.plain(w.q), '\s+') word
        where word <> '' and position(word in l.search_text) = 0))
  ),
  ordered as (
    select found.*, row_number() over (order by
      case when sort = 'price_low' then price end asc nulls last,
      case when sort = 'price_high' then price end desc nulls last,
      case when sort = 'largest' then square_feet end desc nulls last,
      listed_at desc, slug) as position
    from found
  )
  select jsonb_build_object(
    'total', (select count(*) from found),
    'homes', coalesce((
      select jsonb_agg(private.card(o.listing) order by o.position)
      from ordered o
      where o.position > greatest(result_offset, 0)
        and o.position <= greatest(result_offset, 0) + least(greatest(result_limit, 1), 200)
    ), '[]'));
$$;

create function public.featured_properties(result_limit integer default 3) returns jsonb
language sql stable set search_path = ''
as $$
  select coalesce(jsonb_agg(private.card(l) order by l.listed_at desc, l.slug), '[]')
  from (select * from private.public_listings
        where is_featured and status = 'active'
        order by listed_at desc, slug limit least(greatest(result_limit, 1), 24)) l;
$$;

create function public.properties_by_slugs(slugs text[]) returns jsonb
language sql stable set search_path = ''
as $$
  select coalesce(jsonb_agg(private.card(l) order by wanted.position), '[]')
  from unnest(slugs[1:50]) with ordinality as wanted(slug, position)
  join private.public_listings l on l.slug = wanted.slug;
$$;

create function public.property_details(listing_slug text) returns jsonb
language sql stable set search_path = ''
as $$
  select private.card(l) || jsonb_build_object(
    'description', l.description, 'features', to_jsonb(l.features), 'lotSize', l.lot_size,
    'parkingSpaces', l.parking_spaces, 'listingReference', l.listing_reference, 'address', l.address,
    'listedAt', to_char(l.listed_at at time zone 'America/Toronto', 'YYYY-MM-DD'))
  from private.public_listings l where l.slug = listing_slug;
$$;

revoke execute on function private.card(private.public_listings), private.whole(text, integer) from public;
grant execute on function private.card(private.public_listings), private.whole(text, integer) to anon, authenticated, service_role;
revoke execute on function public.search_properties(jsonb, integer, integer), public.featured_properties(integer),
  public.properties_by_slugs(text[]), public.property_details(text) from public;
grant execute on function public.search_properties(jsonb, integer, integer), public.featured_properties(integer),
  public.properties_by_slugs(text[]), public.property_details(text) to anon, authenticated, service_role;
