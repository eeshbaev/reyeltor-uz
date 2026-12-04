-- =============================================================================
-- Trust (Phase B): self-declared account types (owner, realtor, investor).
-- Run AFTER the other -v1 patches. Safe to re-run.
-- =============================================================================

-- 1. Account type on the user (self-declared, not verified) and copied onto each listing
--    so the map can filter by it without extra queries.
alter table public.users add column if not exists account_type text not null default 'owner';
alter table public.listings add column if not exists seller_type text not null default 'owner';

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'users_account_type_valid') then
    alter table public.users add constraint users_account_type_valid
      check (account_type in ('owner', 'realtor', 'agency'));
  end if;
  if not exists (select 1 from pg_constraint where conname = 'listings_seller_type_valid') then
    alter table public.listings add constraint listings_seller_type_valid
      check (seller_type in ('owner', 'realtor', 'agency'));
  end if;
end $$;

-- A listing always carries its seller's current account type (clients cannot set it).
create or replace function public.set_listing_seller_type()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  new.seller_type := coalesce((select u.account_type from public.users u where u.id = new.user_id), 'owner');
  return new;
end;
$$;

drop trigger if exists set_listing_seller_type on public.listings;
create trigger set_listing_seller_type
  before insert or update on public.listings
  for each row execute function public.set_listing_seller_type();

-- Changing the account type updates that user's listings.
create or replace function public.sync_seller_type_to_listings()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  update public.listings set seller_type = new.account_type where user_id = new.id;
  return new;
end;
$$;

drop trigger if exists sync_seller_type_to_listings on public.users;
create trigger sync_seller_type_to_listings
  after update of account_type on public.users
  for each row
  when (old.account_type is distinct from new.account_type)
  execute function public.sync_seller_type_to_listings();

-- Existing listings pick up their sellers' type.
update public.listings l set seller_type = u.account_type
from public.users u
where u.id = l.user_id and l.seller_type is distinct from u.account_type;

-- 2. Public profile shows the account type.
drop view if exists public.public_profiles;
create view public.public_profiles
with (security_barrier = true)
as
select
  u.id,
  u.full_name,
  u.avatar_url,
  u.bio,
  u.telegram_username,
  case when u.email_visible then u.email else null end as email,
  case when u.phone_visible then u.phone else null end as phone,
  u.phone_visible,
  u.total_posted,
  u.total_rented,
  u.total_sold,
  u.total_expired,
  u.avg_days_on_market,
  u.close_rate,
  u.created_at,
  u.last_active_at,
  u.email_visible,
  u.account_type
from public.users u
where exists (select 1 from public.listings l where l.user_id = u.id);

revoke all on public.public_profiles from public;
grant select on public.public_profiles to anon, authenticated;

-- 3. Saved-search alerts respect the "Posted by" filter.
create or replace function public.listing_matches_saved_search(
  f jsonb,
  l public.listings,
  p_usd_rate numeric
)
returns boolean
language plpgsql
stable
as $$
declare
  v_category text := f ->> 'category';
  v_listing_category text := coalesce(
    l.category::text,
    case when l.type = 'lease' then 'commercial' else 'residential' end
  );
  v_transaction text;
  v_multiplier numeric := case when f ->> 'priceCurrency' = 'USD' then coalesce(p_usd_rate, 12017) else 1 end;
  v_number numeric;
  v_wanted_type text;
  v_listing_type text;
  v_haystack text;
  v_word text;
begin
  -- A search belongs to one city (searches saved before cities existed are Tashkent).
  if coalesce(nullif(f ->> 'city', ''), 'tashkent') is distinct from coalesce(to_jsonb(l) ->> 'city', 'tashkent') then
    return false;
  end if;

  -- Drawn-area searches are not matched in V1.
  if jsonb_typeof(f -> 'mapArea') = 'object' then
    return false;
  end if;

  if v_category is distinct from v_listing_category then
    return false;
  end if;

  -- Posted by: the seller's self-declared account type (owner, realtor, investor).
  if coalesce(nullif(f ->> 'sellerType', ''), 'all') <> 'all'
     and coalesce(to_jsonb(l) ->> 'seller_type', 'owner') is distinct from f ->> 'sellerType' then
    return false;
  end if;

  if v_category = 'residential' then
    v_transaction := nullif(f ->> 'residentialTransaction', '');
    if v_transaction = 'rent' and l.type <> 'rent' then return false; end if;
    if v_transaction = 'sale' and l.type <> 'buy' then return false; end if;
  else
    v_transaction := nullif(f ->> 'commercialTransaction', '');
    if v_transaction = 'lease' and l.type <> 'lease' then return false; end if;
    if v_transaction = 'sale' and l.type <> 'buy' then return false; end if;
  end if;

  v_number := public.filter_number(f ->> 'priceMin');
  if v_number > 0 and l.price < v_number * v_multiplier then return false; end if;
  v_number := public.filter_number(f ->> 'priceMax');
  if v_number > 0 and l.price > v_number * v_multiplier then return false; end if;

  if v_category = 'residential' then
    v_number := public.filter_number(f ->> 'roomsMin');
    if v_number is not null and l.rooms < v_number then return false; end if;

    v_number := public.filter_number(f ->> 'bathroomsMin');
    if v_number is not null and coalesce(l.bathrooms, 0) < v_number then return false; end if;

    if jsonb_typeof(f -> 'views') = 'array' and jsonb_array_length(f -> 'views') > 0 then
      if not (
        coalesce(l.property_views, '{}'::text[])
        && array(select jsonb_array_elements_text(f -> 'views'))
      ) then
        return false;
      end if;
    end if;

    if nullif(f ->> 'level', '') is not null and l.level is distinct from f ->> 'level' then
      return false;
    end if;
  end if;

  v_number := public.filter_number(f ->> 'areaMin');
  if v_number is not null and l.area_m2 < v_number then return false; end if;
  v_number := public.filter_number(f ->> 'areaMax');
  if v_number is not null and l.area_m2 > v_number then return false; end if;

  v_listing_type := public.normalize_property_type(coalesce(
    l.property_type,
    case when v_listing_category = 'residential' then 'residential' else 'office' end
  ));

  v_wanted_type := nullif(nullif(f ->> 'propertyType', ''), 'any');
  if v_wanted_type is not null and not public.property_type_matches(v_wanted_type, v_listing_type) then
    return false;
  end if;

  v_number := public.filter_number(f ->> 'yearBuiltMin');
  if v_number is not null and coalesce(l.year_built, 0) < v_number then return false; end if;
  v_number := public.filter_number(f ->> 'yearBuiltMax');
  if v_number is not null and coalesce(l.year_built, 9999) > v_number then return false; end if;

  if btrim(coalesce(f ->> 'keywords', '')) <> '' then
    v_haystack := lower(coalesce(l.description, '') || ' ' || l.district || ' ' || coalesce(v_listing_type, ''));
    for v_word in
      select w from regexp_split_to_table(lower(btrim(f ->> 'keywords')), '\s+') as w where w <> ''
    loop
      if position(v_word in v_haystack) = 0 then
        return false;
      end if;
    end loop;
  end if;

  if jsonb_typeof(f -> 'districts') = 'array' and jsonb_array_length(f -> 'districts') > 0 then
    if not (l.district in (select jsonb_array_elements_text(f -> 'districts'))) then
      return false;
    end if;
  end if;

  -- listedSinceDays is irrelevant: only brand-new listings are matched.
  return true;
end;
$$;
