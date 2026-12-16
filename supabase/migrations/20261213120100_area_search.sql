-- Search by a whole area as well as by a town (2026-12-09). The location may now be an area such as
-- durham-region: it finds homes in every town of that area. Unchanged otherwise, and still matches
-- src/features/properties/rules.ts; both are checked by the same tests.

create or replace function public.search_properties(criteria jsonb, result_offset integer default 0, result_limit integer default 12)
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
      and (w.location is null or l.community_slug = w.location or l.parent_slug = w.location
        or exists (select 1 from public.communities c where c.slug = l.community_slug and c.region = w.location))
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
