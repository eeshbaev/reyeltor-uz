-- Fix plan, phase 1 -------------------------------------------------------------
-- 1.1 A photo row may only point at the uploader's own pending folder or the listing's own folder,
--     and the daily purge only returns files that belong to the purged listing.
-- 1.5 At most 10 photos per publish; stale pending uploads can be listed for cleanup.

create or replace function public.check_listing_photo_path()
returns trigger
language plpgsql
security invoker
set search_path = public
as $$
begin
  -- Service role and admin tooling (demo seeding) run without a signed-in user.
  if auth.uid() is null then
    return new;
  end if;
  if new.storage_path ~ '\.\.' or new.storage_path like '/%' then
    raise exception 'bad_photo_path' using errcode = 'P0001';
  end if;
  if new.storage_path like ('pending/' || auth.uid()::text || '/%')
     or new.storage_path like (new.listing_id::text || '/%') then
    return new;
  end if;
  raise exception 'bad_photo_path' using errcode = 'P0001';
end;
$$;

drop trigger if exists listing_photo_path_check on public.listing_photos;
create trigger listing_photo_path_check
  before insert or update of storage_path on public.listing_photos
  for each row execute function public.check_listing_photo_path();

-- Purge: only files inside the purged listing's own folders are returned for deletion.
create or replace function public.purge_deleted_listings(p_limit integer default 500)
returns table (listing_id uuid, storage_path text)
language plpgsql
security definer
set search_path = public
as $$
begin
  return query
  with doomed as (
    select l.id, l.user_id from public.listings l
    where l.status = 'archived' and l.deletes_at is not null and l.deletes_at < now()
    order by l.deletes_at
    limit p_limit
  ),
  photos as (
    select p.listing_id, p.storage_path
    from public.listing_photos p
    join doomed d on d.id = p.listing_id
    where p.storage_path like (d.id::text || '/%')
       or p.storage_path like ('pending/' || d.user_id::text || '/%')
  ),
  gone as (
    delete from public.listings l using doomed d where l.id = d.id returning l.id
  )
  select ph.listing_id, ph.storage_path from photos ph;
end;
$$;

revoke all on function public.purge_deleted_listings(integer) from public, anon, authenticated;
grant execute on function public.purge_deleted_listings(integer) to service_role;

-- Pending uploads older than 24 hours that no listing uses.
create or replace function public.stale_pending_photos(p_limit integer default 500)
returns table (name text)
language sql
security definer
set search_path = public, storage
as $$
  select o.name
  from storage.objects o
  where o.bucket_id = 'reyeltor-listings'
    and o.name like 'pending/%'
    and o.created_at < now() - interval '24 hours'
    and not exists (select 1 from public.listing_photos p where p.storage_path = o.name)
  order by o.created_at
  limit p_limit;
$$;

revoke all on function public.stale_pending_photos(integer) from public, anon, authenticated;
grant execute on function public.stale_pending_photos(integer) to service_role;

-- create_listing_with_photos: 1 to 10 photos, each from the caller's own pending folder.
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
  if array_length(p_photo_paths, 1) > 10 then
    raise exception 'too_many_photos' using errcode = 'P0001';
  end if;
  foreach v_path in array p_photo_paths loop
    if v_path !~ ('^pending/' || auth.uid()::text || '/[^/]+/[^/]+$') then
      raise exception 'bad_photo_path' using errcode = 'P0001';
    end if;
  end loop;

  insert into public.listings (
    user_id, type, category, property_type, bathrooms, year_built, property_views, level,
    price, price_currency, price_original, rooms, area_m2, floor, total_floors,
    district, lat, lng, description, area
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
    nullif(p_listing ->> 'description', ''),
    nullif(left(p_listing ->> 'area', 80), '')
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


-- Fix plan, phase 2 -------------------------------------------------------------
-- 2.1 Price history is rate-neutral for dollar listings: when the seller changes a USD amount,
--     the old price is re-expressed at the new price's rate, so $100,000 -> $98,000 is a 2% drop
--     whatever the exchange rate did in between. Rate-only changes are not logged.
create or replace function public.log_price_change()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_old numeric := old.price;
begin
  if new.price is not distinct from old.price then
    return new;
  end if;
  if new.price_currency = 'USD'
     and coalesce(old.price_currency, 'UZS') = 'USD'
     and coalesce(old.price_original, 0) > 0
     and coalesce(new.price_original, 0) > 0 then
    if new.price_original = old.price_original then
      return new; -- only the exchange rate moved
    end if;
    v_old := round(new.price * old.price_original / new.price_original);
  end if;
  insert into public.price_history (listing_id, old_price, new_price)
  values (new.id, v_old, new.price);
  return new;
end;
$$;

-- 2.2 Reported listings: three reports from established accounts hide the listing from the map
--     for review instead of starting the 30-day deletion clock. The owner is told why and gets
--     the listing back for free once it is reviewed.
alter table public.listings add column if not exists reported_hidden boolean not null default false;
alter table public.listings add column if not exists reported_at timestamptz;
alter table public.listings add column if not exists reported_notified_at timestamptz;
create index if not exists listings_reported_idx on public.listings (reported_at) where reported_hidden;

create or replace function public.check_flag_count()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_owner uuid;
  v_reporters integer;
begin
  select user_id into v_owner from listings where id = new.listing_id;

  select count(distinct f.user_id) into v_reporters
  from flags f
  join users u on u.id = f.user_id
  where f.listing_id = new.listing_id
    and f.user_id is not null
    and f.user_id is distinct from v_owner
    and u.created_at < now() - interval '1 day';

  if v_reporters >= 3 then
    update listings set status = 'archived', archived_reason = 'manually_archived',
      archived_at = now(), deletes_at = null,
      reported_hidden = true, reported_at = now(), reported_notified_at = null
    where id = new.listing_id and status = 'active';
  end if;
  return new;
end;
$$;

-- Owners cannot lift a report hold themselves, and cannot edit the report columns.
create or replace function public.guard_listing_update()
returns trigger
language plpgsql
as $$
begin
  if not reyeltor_private.is_app_user() or pg_trigger_depth() > 1 then
    return new;
  end if;

  new.user_id := old.user_id;
  new.is_featured := old.is_featured;
  new.view_count := old.view_count;
  new.posted_at := old.posted_at;
  new.search_matched_at := old.search_matched_at;
  new.reported_hidden := old.reported_hidden;
  new.reported_at := old.reported_at;
  new.reported_notified_at := old.reported_notified_at;
  -- 2.5 A listing keeps the account type it was posted with.
  new.seller_type := old.seller_type;

  if new.status = 'active' and old.status is distinct from 'active' then
    if old.status = 'deleted' then
      raise exception 'listing_not_reactivatable' using errcode = 'P0001';
    end if;
    if old.reported_hidden then
      raise exception 'listing_under_review' using errcode = 'P0001';
    end if;
    perform reyeltor_private.charge_listing(old.user_id, old.id, 'reactivation');
    new.archived_reason := null;
    new.archived_at := null;
    new.deletes_at := null;
    new.last_edited_at := now();
    new.expires_at := now() + interval '90 days';
  else
    -- Content edits still renew expiry through on_listing_edited.
    new.expires_at := old.expires_at;
  end if;
  return new;
end;
$$;

-- Review tools for the admin (service role / SQL editor): list held listings, then restore or remove.
create or replace function public.reported_listings_for_review(p_limit integer default 100)
returns table (listing_id uuid, owner_id uuid, district text, price bigint, reported_at timestamptz, report_count bigint, reasons text)
language sql
security definer
set search_path = public
as $$
  select l.id, l.user_id, l.district, l.price, l.reported_at,
         count(f.id), string_agg(distinct f.reason::text, ', ')
  from public.listings l
  left join public.flags f on f.listing_id = l.id
  where l.reported_hidden
  group by l.id
  order by l.reported_at
  limit p_limit;
$$;
revoke all on function public.reported_listings_for_review(integer) from public, anon, authenticated;
grant execute on function public.reported_listings_for_review(integer) to service_role;

-- Restore after review: free, reports cleared. To remove instead: set status = 'deleted' on the listing.
create or replace function public.restore_reported_listing(p_listing uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  delete from public.flags where listing_id = p_listing;
  update public.listings
  set status = 'active', archived_reason = null, archived_at = null, deletes_at = null,
      reported_hidden = false, reported_at = null, reported_notified_at = null,
      last_edited_at = now(), expires_at = now() + interval '90 days'
  where id = p_listing and reported_hidden;
end;
$$;
revoke all on function public.restore_reported_listing(uuid) from public, anon, authenticated;
grant execute on function public.restore_reported_listing(uuid) to service_role;

-- 2.5 A listing keeps the account type it was posted with: stop copying later changes onto old listings.
drop trigger if exists sync_seller_type_to_listings on public.users;

create or replace function public.set_listing_seller_type()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if tg_op = 'INSERT' then
    new.seller_type := coalesce((select u.account_type from public.users u where u.id = new.user_id), 'owner');
  else
    new.seller_type := old.seller_type;
  end if;
  return new;
end;
$$;


-- Fix plan, phase 3: the area (mahalla / named neighbourhood) of a listing's pin, filled in by the app
-- from the city's OpenStreetMap areas. Kept next to the district so the city logic is untouched.
alter table public.listings add column if not exists area text;
do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'listings_area_length') then
    alter table public.listings add constraint listings_area_length check (area is null or char_length(area) <= 80);
  end if;
end $$;
create index if not exists listings_city_area_idx on public.listings (city, area) where area is not null;


-- Dollar listings follow today's exchange rate for filters and alerts -----------------
-- A rate-only change must not renew the listing's expiry or count as an edit.
create or replace function public.reset_listing_expiry()
returns trigger
language plpgsql
as $$
begin
  if new.price_currency = 'USD'
     and new.price_original is not distinct from old.price_original
     and new.description is not distinct from old.description
     and new.rooms is not distinct from old.rooms
     and new.area_m2 is not distinct from old.area_m2
     and new.floor is not distinct from old.floor
     and new.district is not distinct from old.district then
    return new; -- only the exchange rate moved
  end if;
  new.last_edited_at := now();
  new.expires_at := now() + interval '90 days';
  return new;
end;
$$;

-- Re-express every active dollar listing in so'm at the stored rate (fx_rates, filled from the Central Bank).
-- Favourites' reference price moves with it, so a rate change never looks like a price drop.
create or replace function public.reprice_usd_listings()
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  v_rate numeric;
  v_count integer := 0;
begin
  select uzs_per_unit into v_rate from public.fx_rates where currency = 'USD' and source <> 'fallback';
  if v_rate is null or v_rate <= 0 then
    return 0;
  end if;

  with changed as (
    select l.id, l.price as old_price, round(l.price_original * v_rate)::bigint as new_price
    from public.listings l
    where l.price_currency = 'USD' and coalesce(l.price_original, 0) > 0
      and l.status = 'active' and l.price > 0
      and l.price <> round(l.price_original * v_rate)::bigint
  ),
  moved as (
    update public.listings l set price = c.new_price
    from changed c where l.id = c.id
    returning l.id, c.old_price, c.new_price
  ),
  favs as (
    update public.favorites f
    set alert_price = round(f.alert_price * m.new_price / m.old_price)
    from moved m
    where f.listing_id = m.id and f.alert_price is not null
    returning 1
  )
  select count(*) into v_count from moved;
  return v_count;
end;
$$;

revoke all on function public.reprice_usd_listings() from public, anon, authenticated;
grant execute on function public.reprice_usd_listings() to service_role;

-- "Agency" seller type replaced by "Investor"; existing agencies become realtors.
alter table public.users drop constraint if exists users_account_type_valid;
alter table public.listings drop constraint if exists listings_seller_type_valid;
alter table public.users disable trigger user;
update public.users set account_type = 'realtor' where account_type = 'agency';
alter table public.users enable trigger user;
alter table public.listings disable trigger user;
update public.listings set seller_type = 'realtor' where seller_type = 'agency';
alter table public.listings enable trigger user;
alter table public.users add constraint users_account_type_valid
  check (account_type in ('owner', 'realtor', 'investor'));
alter table public.listings add constraint listings_seller_type_valid
  check (seller_type in ('owner', 'realtor', 'investor'));

-- Saved-search alerts understand the area filter.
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
    v_haystack := lower(coalesce(l.description, '') || ' ' || l.district || ' ' || coalesce(l.area, '') || ' ' || coalesce(v_listing_type, ''));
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

  if jsonb_typeof(f -> 'areas') = 'array' and jsonb_array_length(f -> 'areas') > 0 then
    if not (coalesce(l.area, '') in (select jsonb_array_elements_text(f -> 'areas'))) then
      return false;
    end if;
  end if;

  -- listedSinceDays is irrelevant: only brand-new listings are matched.
  return true;
end;
$$;;

-- Daily dollar rate history, filled by the saved-search-alerts job so every device (including browsers
-- that the Central Bank blocks) sees current rates.
create table if not exists public.fx_rate_history (
  rate_date date primary key,
  uzs_per_unit numeric not null check (uzs_per_unit > 0)
);
alter table public.fx_rate_history enable row level security;
drop policy if exists "FX history is publicly readable" on public.fx_rate_history;
create policy "FX history is publicly readable" on public.fx_rate_history for select using (true);
grant select on public.fx_rate_history to anon, authenticated;
