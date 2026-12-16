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
  created_at timestamptz not null default now()
);

create table if not exists public.demons (
  id uuid primary key default gen_random_uuid(),
  position integer not null unique check (position > 0),
  name text not null unique,
  creator text,
  points integer not null default 0 check (points >= 0),
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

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

create or replace function public.is_staff()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists(select 1 from public.staff where user_id = auth.uid());
$$;

alter table public.staff enable row level security;
alter table public.players enable row level security;
alter table public.demons enable row level security;
alter table public.completions enable row level security;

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

create or replace view public.player_rankings as
select
  p.id,
  p.username,
  p.country,
  coalesce(sum(d.points),0)::bigint as points,
  count(c.id)::integer as completions
from public.players p
left join public.completions c on c.player_id = p.id and c.status = 'approved' and c.progress = 100
left join public.demons d on d.id = c.demon_id and d.is_active = true
group by p.id,p.username,p.country
order by points desc, completions desc, p.username asc;

grant select on public.player_rankings to anon, authenticated;
grant select on public.players, public.demons, public.completions to anon, authenticated;
grant insert, update, delete on public.players, public.demons, public.completions to authenticated;
grant select on public.staff to authenticated;

create index if not exists completions_player_status_idx on public.completions(player_id,status);
create index if not exists completions_demon_status_idx on public.completions(demon_id,status);
