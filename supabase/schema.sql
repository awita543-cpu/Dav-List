create extension if not exists pgcrypto;

create table if not exists public.staff (
  user_id uuid primary key references auth.users(id) on delete cascade,
  role text not null default 'admin' check (role in ('admin','moderator')),
  created_at timestamptz not null default now()
);

create table if not exists public.players (
  id uuid primary key default gen_random_uuid(),
  username text not null unique,
  country text,
  avatar_url text,
  manual_points integer not null default 0,
  created_at timestamptz not null default now()
);
alter table public.players add column if not exists avatar_url text;
alter table public.players add column if not exists manual_points integer not null default 0;
alter table public.players add column if not exists country_code text;
alter table public.players add column if not exists is_banned boolean not null default false;

create table if not exists public.demons (
  id uuid primary key default gen_random_uuid(),
  position integer not null unique check (position > 0),
  name text not null unique,
  creator text,
  points integer not null default 0 check (points >= 0),
  image_url text,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);
alter table public.demons add column if not exists image_url text;
alter table public.demons drop constraint if exists demons_position_key;
alter table public.demons add constraint demons_position_key unique (position) deferrable initially immediate;

create table if not exists public.completions (
  id uuid primary key default gen_random_uuid(),
  player_id uuid not null references public.players(id) on delete cascade,
  demon_id uuid not null references public.demons(id) on delete cascade,
  progress numeric(5,2) not null default 100 check (progress > 0 and progress <= 100),
  video_url text,
  status text not null default 'pending' check (status in ('pending','approved','rejected')),
  submitted_at timestamptz not null default now(),
  reviewed_at timestamptz,
  reviewed_by uuid references auth.users(id),
  unique(player_id,demon_id)
);

create table if not exists public.submissions (
  id uuid primary key default gen_random_uuid(),
  player_name text not null check (char_length(player_name) between 1 and 40),
  country text,
  demon_name text not null check (char_length(demon_name) between 1 and 100),
  description text not null default '' check (char_length(description) <= 1500),
  video_path text,
  video_url text,
  status text not null default 'pending' check (status in ('pending','approved','rejected')),
  submitted_at timestamptz not null default now(),
  reviewed_at timestamptz,
  reviewed_by uuid references auth.users(id),
  review_note text
);

alter table public.submissions alter column description set default '';
alter table public.submissions drop constraint if exists submissions_description_check;
alter table public.submissions add constraint submissions_description_check check (char_length(description) <= 1500);

create or replace function public.is_staff()
returns boolean language sql stable security definer set search_path = public as $$
  select exists(select 1 from public.staff where user_id = auth.uid());
$$;

alter table public.staff enable row level security;
alter table public.players enable row level security;
alter table public.demons enable row level security;
alter table public.completions enable row level security;
alter table public.submissions enable row level security;

drop policy if exists "Staff can read staff" on public.staff;
create policy "Staff can read staff" on public.staff for select to authenticated using (public.is_staff());
drop policy if exists "Public can read players" on public.players;
create policy "Public can read players" on public.players for select to anon, authenticated using (not is_banned or public.is_staff());
drop policy if exists "Staff manage players" on public.players;
create policy "Staff manage players" on public.players for all to authenticated using (public.is_staff()) with check (public.is_staff());
drop policy if exists "Public can read active demons" on public.demons;
create policy "Public can read active demons" on public.demons for select to anon, authenticated using (is_active or public.is_staff());
drop policy if exists "Staff manage demons" on public.demons;
create policy "Staff manage demons" on public.demons for all to authenticated using (public.is_staff()) with check (public.is_staff());
drop policy if exists "Public can read approved completions" on public.completions;
create policy "Public can read approved completions" on public.completions for select to anon, authenticated using (status = 'approved' or public.is_staff());
drop policy if exists "Staff manage completions" on public.completions;
create policy "Staff manage completions" on public.completions for all to authenticated using (public.is_staff()) with check (public.is_staff());
drop policy if exists "Public can submit records" on public.submissions;
create policy "Public can submit records" on public.submissions for insert to anon, authenticated with check (status = 'pending' and reviewed_at is null and reviewed_by is null);
drop policy if exists "Staff read submissions" on public.submissions;
create policy "Staff read submissions" on public.submissions for select to authenticated using (public.is_staff());
drop policy if exists "Staff update submissions" on public.submissions;
create policy "Staff update submissions" on public.submissions for update to authenticated using (public.is_staff()) with check (public.is_staff());

drop view if exists public.player_rankings;
create view public.player_rankings as
select p.id,p.username,p.country,p.country_code,p.avatar_url,
  (coalesce(p.manual_points,0) + coalesce(sum(d.points),0))::bigint as points,
  count(c.id)::integer as completions
from public.players p
left join public.completions c on c.player_id=p.id and c.status='approved' and c.progress=100
left join public.demons d on d.id=c.demon_id and d.is_active=true
where p.is_banned=false
group by p.id,p.username,p.country,p.country_code,p.avatar_url,p.manual_points
order by points desc,completions desc,p.username asc;

grant select on public.player_rankings to anon, authenticated;
grant select on public.players,public.demons,public.completions to anon,authenticated;
grant insert,update,delete on public.players,public.demons,public.completions to authenticated;
grant select on public.staff to authenticated;
grant insert (player_name,country,demon_name,description,video_path,video_url) on public.submissions to anon,authenticated;
grant select,update on public.submissions to authenticated;

insert into storage.buckets (id,name,public,file_size_limit,allowed_mime_types)
values ('dav-media','dav-media',false,52428800,array['video/mp4','video/webm','video/quicktime'])
on conflict (id) do update set public=false,file_size_limit=52428800,allowed_mime_types=excluded.allowed_mime_types;
insert into storage.buckets (id,name,public,file_size_limit,allowed_mime_types)
values ('dav-images','dav-images',true,10485760,array['image/jpeg','image/png','image/webp'])
on conflict (id) do update set public=true,file_size_limit=10485760,allowed_mime_types=excluded.allowed_mime_types;
drop policy if exists "Anyone can upload DAV evidence" on storage.objects;
create policy "Anyone can upload DAV evidence" on storage.objects for insert to anon,authenticated with check (bucket_id='dav-media');
drop policy if exists "Staff can read DAV media" on storage.objects;
create policy "Staff can read DAV media" on storage.objects for select to authenticated using (bucket_id='dav-media' and public.is_staff());
drop policy if exists "Staff can manage DAV media" on storage.objects;
create policy "Staff can manage DAV media" on storage.objects for all to authenticated using (bucket_id='dav-media' and public.is_staff()) with check (bucket_id='dav-media' and public.is_staff());

drop policy if exists "Staff upload DAV images" on storage.objects;
create policy "Staff upload DAV images" on storage.objects for insert to authenticated with check (bucket_id='dav-images' and public.is_staff());
drop policy if exists "Staff manage DAV images" on storage.objects;
create policy "Staff manage DAV images" on storage.objects for all to authenticated using (bucket_id='dav-images' and public.is_staff()) with check (bucket_id='dav-images' and public.is_staff());

create index if not exists completions_player_status_idx on public.completions(player_id,status);
create index if not exists completions_demon_status_idx on public.completions(demon_id,status);
create index if not exists submissions_status_date_idx on public.submissions(status,submitted_at desc);

create or replace function public.demon_insert(
  p_name text,
  p_creator text,
  p_position integer,
  p_points integer,
  p_image_url text,
  p_active boolean default true
) returns uuid
language plpgsql security definer set search_path = public as $$
declare
  last_position integer;
  target integer;
  new_id uuid;
begin
  if not public.is_staff() then raise exception 'No autorizado'; end if;
  set constraints public.demons_position_key deferred;
  select coalesce(max(position), 0) into last_position from public.demons;
  target := least(greatest(coalesce(p_position, last_position + 1), 1), last_position + 1);
  update public.demons set position = position + 1 where position >= target;
  insert into public.demons (name, creator, position, points, image_url, is_active)
  values (trim(p_name), nullif(trim(p_creator), ''), target, greatest(p_points, 0), p_image_url, coalesce(p_active, true))
  returning id into new_id;
  return new_id;
end;
$$;

create or replace function public.demon_move(p_id uuid, p_position integer)
returns void
language plpgsql security definer set search_path = public as $$
declare
  last_position integer;
  current_position integer;
  target integer;
begin
  if not public.is_staff() then raise exception 'No autorizado'; end if;
  set constraints public.demons_position_key deferred;
  select position into current_position from public.demons where id = p_id;
  if current_position is null then raise exception 'El nivel no existe'; end if;
  select max(position) into last_position from public.demons;
  target := least(greatest(p_position, 1), last_position);
  if target < current_position then
    update public.demons set position = position + 1 where position >= target and position < current_position;
  elsif target > current_position then
    update public.demons set position = position - 1 where position > current_position and position <= target;
  end if;
  update public.demons set position = target where id = p_id;
end;
$$;

create or replace function public.demon_delete(p_id uuid)
returns void
language plpgsql security definer set search_path = public as $$
declare
  removed_position integer;
begin
  if not public.is_staff() then raise exception 'No autorizado'; end if;
  set constraints public.demons_position_key deferred;
  select position into removed_position from public.demons where id = p_id;
  if removed_position is null then return; end if;
  delete from public.demons where id = p_id;
  update public.demons set position = position - 1 where position > removed_position;
end;
$$;

create or replace function public.player_set_rank(p_id uuid, p_rank integer)
returns void
language plpgsql security definer set search_path = public as $$
declare
  base_points bigint;
  others integer;
  wanted integer;
  above_points bigint;
  below_points bigint;
  target_points bigint;
begin
  if not public.is_staff() then raise exception 'No autorizado'; end if;
  select coalesce(sum(d.points), 0) into base_points
  from public.completions c
  join public.demons d on d.id = c.demon_id and d.is_active = true
  where c.player_id = p_id and c.status = 'approved' and c.progress = 100;
  select count(*) into others from public.player_rankings where id <> p_id;
  wanted := least(greatest(p_rank, 1), others + 1);
  if wanted = 1 then
    select coalesce(max(points), 0) + 1 into target_points from public.player_rankings where id <> p_id;
  else
    select points into above_points from (
      select points, row_number() over (order by points desc, completions desc, username asc) as n
      from public.player_rankings where id <> p_id
    ) ranked where n = wanted - 1;
    select points into below_points from (
      select points, row_number() over (order by points desc, completions desc, username asc) as n
      from public.player_rankings where id <> p_id
    ) ranked where n = wanted;
    if below_points is null then
      target_points := greatest(above_points - 1, 0);
    else
      target_points := least(below_points + 1, above_points);
    end if;
  end if;
  update public.players set manual_points = (target_points - base_points)::integer where id = p_id;
end;
$$;

revoke execute on function public.demon_insert(text, text, integer, integer, text, boolean) from public, anon;
revoke execute on function public.demon_move(uuid, integer) from public, anon;
revoke execute on function public.demon_delete(uuid) from public, anon;
revoke execute on function public.player_set_rank(uuid, integer) from public, anon;
grant execute on function public.demon_insert(text, text, integer, integer, text, boolean) to authenticated;
grant execute on function public.demon_move(uuid, integer) to authenticated;
grant execute on function public.demon_delete(uuid) to authenticated;
grant execute on function public.player_set_rank(uuid, integer) to authenticated;
