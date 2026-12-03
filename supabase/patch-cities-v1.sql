-- Cities (v1): every listing belongs to one covered city.
-- The city is derived on the server from the district (district names are unique across cities),
-- or from the location for a district the app doesn't know. Older app versions keep working:
-- they never send a city, and their Tashkent districts resolve to 'tashkent'.
-- District lists: lib/cities/cityDistricts.json (the DB tests check both stay the same).
-- Safe to re-run.

alter table public.listings add column if not exists city text not null default 'tashkent';

alter table public.listings drop constraint if exists listings_city_check;
alter table public.listings add constraint listings_city_check
  check (city in ('tashkent', 'samarkand', 'bukhara', 'namangan', 'andijan', 'fergana', 'qarshi', 'navoi', 'nukus', 'termez', 'urgench'));

create or replace function public.city_for_listing(p_district text, p_lat float8, p_lng float8)
returns text
language sql
immutable
as $$
  select case
    when p_district = any (array['Bektemir', 'Chilanzar', 'Mirobod', 'Mirzo Ulugbek', 'Olmazor', 'Sergeli', 'Shaykhontohur', 'Uchtepa', 'Yakkasaroy', 'Yashnobod', 'Yunusobod', 'Yangihayot', 'Yangi Toshkent', 'Angren', 'Bekobod', 'Boʻka', 'Chinoz', 'Qibray', 'Ohangaron', 'Oqqoʻrgʻon', 'Parkent', 'Piskent', 'Quyichirchiq', 'Toshkent tumani', 'Yangiyoʻl', 'Zangiota']) then 'tashkent'
    when p_district = any (array['Samarqand', 'Bulungʻur', 'Ishtixon', 'Jomboy', 'Kattaqoʻrgʻon', 'Narpay', 'Nurobod', 'Oqdaryo', 'Pastdargʻom', 'Paxtachi', 'Payariq', 'Qoʻshrabot', 'Kattaqoʻrgʻon tumani', 'Samarqand tumani', 'Toyloq', 'Urgut']) then 'samarkand'
    when p_district = any (array['Buxoro', 'Buxoro tumani', 'Gʻijduvon', 'Jondor', 'Kogon', 'Kogon shahri', 'Olot', 'Peshku', 'Qorakoʻl', 'Qorovulbozor', 'Romitan', 'Shofirkon', 'Vobkent']) then 'bukhara'
    when p_district = any (array['Namangan', 'Chortoq', 'Chust', 'Davlatobod tumani', 'Kosonsoy', 'Mingbuloq', 'Namangan tumani', 'Norin', 'Pop', 'Toʻraqoʻrgʻon', 'Uchqoʻrgʻon', 'Uychi', 'Yangi Namangan tumani', 'Yangiqoʻrgʻon']) then 'namangan'
    when p_district = any (array['Andijon', 'Andijon tumani', 'Asaka', 'Baliqchi', 'Boʻston tumani', 'Boʻz', 'Buloqboshi', 'Izboskan', 'Jalaquduq', 'Marhamat', 'Oltinkoʻl', 'Paxtaobod', 'Qoʻrgʻontepa', 'Shahrixon', 'Ulugʻnor', 'Xonobod shahri', 'Xoʻjaobod']) then 'andijan'
    when p_district = any (array['Fargʻona', 'Bagʻdod', 'Beshariq', 'Buvayda', 'Dangʻara', 'Fargʻona tumani', 'Furqat', 'Margʻilon', 'Oltiariq', 'Oʻzbekiston', 'Qoʻqon', 'Qoʻshtepa', 'Quva', 'Quvasoy shahri', 'Rishton', 'Shohimardon eksklavi', 'Soʻx', 'Toshloq', 'Uchkoʻprik', 'Yozyovon']) then 'fergana'
    when p_district = any (array['Qarshi', 'Beshkent', 'Chiroqchi', 'Dehqonobod', 'Gʻuzor', 'Kasbi', 'Kitob', 'Koʻkdala', 'Koson', 'Mirishkor', 'Muborak', 'Nishon', 'Qamashi', 'Qarshi tumani', 'Shahrisabz tumani', 'Yakkabogʻ']) then 'qarshi'
    when p_district = any (array['Navoiy', 'Karmana', 'Konimex', 'Navbahor', 'Nurota', 'Qiziltepa', 'Tomdi', 'Uchquduq', 'Xatirchi', 'Gʻozgʻon', 'Zarafshon']) then 'navoi'
    when p_district = any (array['Nukus', 'Amudaryo tumani', 'Beruniy', 'Boʻzatov', 'Chimboy', 'Ellikqala', 'Kegeyli', 'Qanliqoʻl', 'Qoraoʻzak', 'Qoʻngʻirot', 'Moʻynoq', 'Nukus tumani', 'Shumanay', 'Taxiatosh', 'Taxtakoʻpir', 'Toʻrtkoʻl', 'Xoʻjayli']) then 'nukus'
    when p_district = any (array['Termiz', 'Angor', 'Bandixon', 'Boysun', 'Denov', 'Jarqoʻrgʻon', 'Muzrabot', 'Oltinsoy', 'Qiziriq', 'Qumqoʻrgʻon', 'Sariosiyo', 'Sherobod', 'Shoʻrchi', 'Termiz tumani', 'Uzun']) then 'termez'
    when p_district = any (array['Urganch', 'Bogʻot', 'Gurlan', 'Qoʻshkoʻpir', 'Shovot', 'Urganch tumani', 'Xazorasp', 'Xiva', 'Xonqa', 'Yangiariq', 'Yangibozor', 'Tuproqqalʼa']) then 'urgench'
    else coalesce((
      select c.city
      from (values
      ('tashkent', 68.55, 40.65, 70.35, 41.8, 41.2995, 69.2401),
      ('samarkand', 65.6, 39.1, 67.9, 40.6, 39.6542, 66.9597),
      ('bukhara', 62.0, 38.9, 65.3, 41.1, 39.7747, 64.4286),
      ('namangan', 70.6, 40.75, 72.15, 41.6, 40.9983, 71.6726),
      ('andijan', 71.95, 40.4, 73.2, 41.05, 40.7821, 72.3442),
      ('fergana', 70.6, 39.9, 72.3, 40.7, 40.3864, 71.7864),
      ('qarshi', 65.0, 37.9, 67.8, 39.6, 38.8606, 65.7887),
      ('navoi', 63.0, 39.9, 67.3, 42.2, 40.103, 65.3686),
      ('nukus', 56.0, 40.0, 61.3, 45.6, 42.4602, 59.6103),
      ('termez', 66.8, 37.1, 68.4, 39.2, 37.2242, 67.2783),
      ('urgench', 59.8, 41.0, 61.6, 42.4, 41.55, 60.6333)
      ) as c(city, w, s, e, n, clat, clng)
      where p_lng between c.w and c.e and p_lat between c.s and c.n
      order by power(p_lat - c.clat, 2) + power((p_lng - c.clng) * cos(radians(p_lat)), 2)
      limit 1
    ), 'tashkent')
  end;
$$;

create or replace function public.set_listing_city()
returns trigger
language plpgsql
as $$
begin
  new.city := public.city_for_listing(new.district, new.lat, new.lng);
  return new;
end;
$$;

drop trigger if exists set_listing_city on public.listings;
create trigger set_listing_city
  before insert or update of district, lat, lng, city on public.listings
  for each row execute function public.set_listing_city();

update public.listings
set city = public.city_for_listing(district, lat, lng)
where city is distinct from public.city_for_listing(district, lat, lng);

create index if not exists listings_city_status_idx on public.listings (city, status);
