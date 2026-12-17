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
  description text not null check (char_length(description) between 5 and 1500),
  video_path text,
  video_url text,
  status text not null default 'pending' check (status in ('pending','approved','rejected')),
  submitted_at timestamptz not null default now(),
  reviewed_at timestamptz,
  reviewed_by uuid references auth.users(id),
  review_note text
);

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
create policy "Public can read players" on public.players for select to anon, authenticated using (true);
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
select p.id,p.username,p.country,p.avatar_url,
  (coalesce(p.manual_points,0) + coalesce(sum(d.points),0))::bigint as points,
  count(c.id)::integer as completions
from public.players p
left join public.completions c on c.player_id=p.id and c.status='approved' and c.progress=100
left join public.demons d on d.id=c.demon_id and d.is_active=true
group by p.id,p.username,p.country,p.avatar_url,p.manual_points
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
