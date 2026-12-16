-- Safeguards from the backend audit (BACKEND_AUDIT.md §9, G2, G6 and G7), 2026-12-12.

-- ---------------------------------------------------------------- the second login step (G6)
-- Until now only people's information needed the second login factor in the database; listings, photographs,
-- testimonials and page content checked the role alone. The dashboard always asks for the code, so an admin loses
-- nothing. Every policy that uses these two functions, including photograph storage, becomes stricter at once.
create or replace function private.is_staff() returns boolean
language sql stable set search_path = '' as $$ select private.has_role(array['owner', 'staff']) and private.has_mfa(); $$;

create or replace function private.is_owner() returns boolean
language sql stable set search_path = '' as $$ select private.has_role(array['owner']) and private.has_mfa(); $$;

-- ---------------------------------------------------------------- consent behind every advertisement (G2)
-- True when one recorded consent, not withdrawn, covers the listing's whole advertising period:
--   for sale:         the seller's consent to advertise the property
--   sale pending:     the seller's consent to advertise the property, or to advertise it as sold
--   sold or leased:   a consent to advertise it as sold. The seller gives it before completion and the buyer after
--                     (SECURITY_AND_PRIVACY.md); the database does not know the completion date, so the admin chooses.
create function private.consent_covers(p public.properties) returns boolean
language sql stable set search_path = ''
as $$
  select exists (
    select 1 from public.property_consents k
    where k.property_id = p.id and k.withdrawn_at is null
      and k.effective_at <= p.advertise_from and (k.expires_at is null or k.expires_at >= p.advertise_until)
      and case
        when p.status in ('sold', 'leased') then k.kind = 'advertise_sold'
        when p.status = 'pending' then k.party = 'seller' and k.kind in ('advertise_property', 'advertise_sold')
        else k.party = 'seller' and k.kind = 'advertise_property'
      end);
$$;
revoke execute on function private.consent_covers(public.properties) from public, anon;
grant execute on function private.consent_covers(public.properties) to authenticated, service_role;

-- Replaces the Phase 10 version. New: the last check.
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
    if not permission_ended and not private.consent_covers(new) then
      if new.status in ('sold', 'leased') then
        raise exception 'Record a consent to advertise as sold, covering all the advertising dates, before this listing is published';
      end if;
      raise exception 'Record the seller''s consent to advertise, covering all the advertising dates, before this listing is published';
    end if;
  end if;
  return new;
end;
$$;

-- When a consent is withdrawn, changed or removed, a listing it no longer covers leaves the public site at once.
create function private.consent_changed() returns trigger
language plpgsql set search_path = ''
as $$
begin
  update public.properties p set is_published = false, advertise_from = null, advertise_until = null
  where p.id = old.property_id and p.is_published and not p.is_demo and p.advertise_from is not null
    and not private.consent_covers(p);
  return null;
end;
$$;
revoke execute on function private.consent_changed() from public, anon;
create trigger consent_changed after update or delete on public.property_consents
  for each row execute function private.consent_changed();

-- ---------------------------------------------------------------- withdrawing a consent (G7)
-- Any admin may do this, because a withdrawal must be acted on promptly and only ever takes a listing down.
-- Editing or deleting a consent stays with the owner. Returns true when the listing left the public site.
create function public.admin_withdraw_consent(consent_id bigint) returns boolean
language plpgsql security definer set search_path = ''
as $$
declare
  listing bigint;
  was_public boolean;
begin
  if not private.staff_with_mfa() then
    raise exception 'Only a signed-in admin can withdraw a consent' using errcode = '42501';
  end if;
  select k.property_id, private.is_public(p) into listing, was_public
  from public.property_consents k join public.properties p on p.id = k.property_id
  where k.id = consent_id and k.withdrawn_at is null;
  if not found then
    raise exception 'This consent was not found, or is already withdrawn' using errcode = 'P0002';
  end if;
  update public.property_consents set withdrawn_at = now() where id = consent_id;
  return was_public and not (select private.is_public(p) from public.properties p where p.id = listing);
end;
$$;
revoke execute on function public.admin_withdraw_consent(bigint) from public, anon;
grant execute on function public.admin_withdraw_consent(bigint) to authenticated;
