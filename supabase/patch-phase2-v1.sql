-- =============================================================================
-- Phase 2 (December 2026): welcome bonus, USD prices, no price ceiling, photos before publish.
-- Run AFTER the other -v1 patches. Safe to re-run.
-- =============================================================================

-- 1. Welcome bonus: 50 coins for new accounts (existing balances are not changed)
alter table public.users alter column coin_balance set default 50;

create or replace function public.guard_user_protected_columns()
returns trigger
language plpgsql
as $$
begin
  -- Trusted server code (security definer functions, triggers, dashboard) passes through.
  if not reyeltor_private.is_app_user() or pg_trigger_depth() > 1 then
    return new;
  end if;

  if tg_op = 'INSERT' then
    new.coin_balance := 50; -- welcome bonus for new accounts
    new.total_posted := 0;
    new.total_rented := 0;
    new.total_sold := 0;
    new.total_expired := 0;
    new.avg_days_on_market := null;
    new.close_rate := null;
    new.referred_by := null;
  else
    -- Ignore (do not reject) client writes so old app builds keep working.
    new.coin_balance := old.coin_balance;
    new.total_posted := old.total_posted;
    new.total_rented := old.total_rented;
    new.total_sold := old.total_sold;
    new.total_expired := old.total_expired;
    new.avg_days_on_market := old.avg_days_on_market;
    new.close_rate := old.close_rate;
    new.referred_by := old.referred_by;
  end if;
  return new;
end;
$$;

-- 2. Prices: no upper limit (bigint). A listing keeps its UZS value in "price" (used by filters,
--    alerts and matching) and the amount the seller typed in "price_original" + "price_currency".
-- on_listing_edited watches the price column, so it is recreated around the type change.
drop trigger if exists on_listing_edited on public.listings;
alter table public.listings alter column price type bigint;
create trigger on_listing_edited
  before update on public.listings
  for each row
  when (old.description is distinct from new.description
    or old.price is distinct from new.price
    or old.rooms is distinct from new.rooms
    or old.area_m2 is distinct from new.area_m2
    or old.floor is distinct from new.floor
    or old.district is distinct from new.district)
  execute function public.reset_listing_expiry();
alter table public.price_history alter column old_price type bigint;
alter table public.price_history alter column new_price type bigint;
alter table public.listings add column if not exists price_currency text not null default 'UZS';
alter table public.listings add column if not exists price_original numeric;

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'listings_price_currency_valid') then
    alter table public.listings add constraint listings_price_currency_valid
      check (price_currency in ('UZS', 'USD'));
  end if;
  if not exists (select 1 from pg_constraint where conname = 'listings_price_original_present') then
    alter table public.listings add constraint listings_price_original_present
      check (price_currency = 'UZS' or price_original is not null) not valid;
  end if;
  if not exists (select 1 from pg_constraint where conname = 'listings_price_positive') then
    alter table public.listings add constraint listings_price_positive check (price > 0) not valid;
  end if;
  if not exists (select 1 from pg_constraint where conname = 'listings_area_positive') then
    alter table public.listings add constraint listings_area_positive check (area_m2 > 0) not valid;
  end if;
  if not exists (select 1 from pg_constraint where conname = 'listings_floor_within_total') then
    alter table public.listings add constraint listings_floor_within_total
      check (floor is null or total_floors is null or floor <= total_floors) not valid;
  end if;
end $$;

-- Similar-listing check now takes bigint prices.
drop function if exists public.find_similar_own_listings(listing_type, text, text, integer, integer, float8, float8, smallint);
create or replace function public.find_similar_own_listings(
  p_type listing_type,
  p_category text,
  p_property_type text,
  p_price bigint,
  p_area_m2 integer,
  p_lat float8,
  p_lng float8,
  p_rooms smallint default null
)
returns table (
  id uuid,
  price bigint,
  area_m2 integer,
  rooms smallint,
  district text,
  posted_at timestamptz,
  distance_m float8
)
language sql
stable
security invoker
set search_path = public
as $$
  with candidates as (
    select
      l.id, l.price, l.area_m2, l.rooms, l.district, l.posted_at,
      -- Haversine distance in metres.
      6371000 * 2 * asin(least(1, sqrt(
        power(sin(radians(l.lat - p_lat) / 2), 2)
        + cos(radians(p_lat)) * cos(radians(l.lat)) * power(sin(radians(l.lng - p_lng) / 2), 2)
      ))) as distance_m
    from public.listings l
    where l.user_id = auth.uid()
      and l.status = 'active'
      and l.type = p_type
      and coalesce(l.category::text, case when l.type = 'lease' then 'commercial' else 'residential' end) = p_category
      and (
        p_property_type is null
        or public.normalize_property_type(coalesce(l.property_type, p_property_type))
           = public.normalize_property_type(p_property_type)
      )
      and (p_rooms is null or p_rooms = 0 or l.rooms = p_rooms)
      -- Same size within 7% (min 3 m²) and price within 15%: owners re-post with small changes.
      and abs(l.area_m2 - p_area_m2) <= greatest(3, p_area_m2 * 0.07)
      and abs(l.price - p_price) <= p_price * 0.15
  )
  select c.id, c.price, c.area_m2, c.rooms, c.district, c.posted_at, c.distance_m
  from candidates c
  where c.distance_m <= 150
  order by c.distance_m, c.posted_at desc
  limit 3;
$$;
revoke all on function public.find_similar_own_listings(listing_type, text, text, bigint, integer, float8, float8, smallint) from public, anon;
grant execute on function public.find_similar_own_listings(listing_type, text, text, bigint, integer, float8, float8, smallint) to authenticated;


-- 3. Photos before publish: photos upload to "pending/<user id>/<batch>/" first, then the listing
--    and its photo rows are created together by create_listing_with_photos().
drop policy if exists "Owners upload pending listing photos" on storage.objects;
create policy "Owners upload pending listing photos" on storage.objects for insert with check (
  bucket_id = 'reyeltor-listings'
  and (storage.foldername(name))[1] = 'pending'
  and (storage.foldername(name))[2] = auth.uid()::text
);
drop policy if exists "Owners delete pending listing photos" on storage.objects;
create policy "Owners delete pending listing photos" on storage.objects for delete using (
  bucket_id = 'reyeltor-listings'
  and (storage.foldername(name))[1] = 'pending'
  and (storage.foldername(name))[2] = auth.uid()::text
);

create or replace function public.create_listing_with_photos(
  p_listing jsonb,
  p_photo_paths text[]
)
returns public.listings
language plpgsql
security invoker
set search_path = public
as $$
declare
  v_listing public.listings;
  v_path text;
  v_order integer := 0;
begin
  if auth.uid() is null then
    raise exception 'not_signed_in' using errcode = '42501';
  end if;
  if coalesce(array_length(p_photo_paths, 1), 0) < 1 then
    raise exception 'photo_required' using errcode = 'P0001';
  end if;

  -- Same insert as the app used before: the listing triggers still charge coins, enforce the
  -- rate limit and set the city. Running as the user keeps row-level security in force.
  insert into public.listings (
    user_id, type, category, property_type, bathrooms, year_built, property_views, level,
    price, price_currency, price_original, rooms, area_m2, floor, total_floors,
    district, lat, lng, description
  ) values (
    auth.uid(),
    (p_listing ->> 'type')::listing_type,
    (p_listing ->> 'category')::listing_category,
    p_listing ->> 'property_type',
    nullif(p_listing ->> 'bathrooms', '')::smallint,
    nullif(p_listing ->> 'year_built', '')::smallint,
    coalesce(array(select jsonb_array_elements_text(coalesce(p_listing -> 'property_views', '[]'::jsonb))), '{}'),
    p_listing ->> 'level',
    (p_listing ->> 'price')::bigint,
    coalesce(p_listing ->> 'price_currency', 'UZS'),
    nullif(p_listing ->> 'price_original', '')::numeric,
    (p_listing ->> 'rooms')::smallint,
    (p_listing ->> 'area_m2')::integer,
    nullif(p_listing ->> 'floor', '')::smallint,
    nullif(p_listing ->> 'total_floors', '')::smallint,
    p_listing ->> 'district',
    (p_listing ->> 'lat')::float8,
    (p_listing ->> 'lng')::float8,
    nullif(p_listing ->> 'description', '')
  )
  returning * into v_listing;

  foreach v_path in array p_photo_paths loop
    insert into public.listing_photos (listing_id, storage_path, order_index)
    values (v_listing.id, v_path, v_order);
    v_order := v_order + 1;
  end loop;

  return v_listing;
end;
$$;

revoke all on function public.create_listing_with_photos(jsonb, text[]) from public, anon;
grant execute on function public.create_listing_with_photos(jsonb, text[]) to authenticated;
