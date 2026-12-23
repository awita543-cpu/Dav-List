create extension if not exists pgcrypto;

create table if not exists public.staff (
  user_id uuid primary key references auth.users(id) on delete cascade,
  role text not null default 'admin',
  created_at timestamptz not null default now()
);
alter table public.staff drop constraint if exists staff_role_check;
alter table public.staff add column if not exists is_owner boolean not null default false;
alter table public.staff add column if not exists email text;
alter table public.staff add column if not exists display_name text;
alter table public.staff add column if not exists role_label text not null default 'Administrador';
alter table public.staff add column if not exists role_color text;
alter table public.staff add column if not exists permissions jsonb not null default '{}'::jsonb;
alter table public.staff add column if not exists is_banned boolean not null default false;
alter table public.staff add column if not exists banned_until timestamptz;
alter table public.staff add column if not exists ban_reason text;
alter table public.staff add column if not exists banned_at timestamptz;
alter table public.staff add column if not exists created_by uuid;

create table if not exists public.players (
  id uuid primary key default gen_random_uuid(),
  username text not null unique,
  country text,
  avatar_url text,
  manual_points numeric(10,2) not null default 0,
  created_at timestamptz not null default now()
);
alter table public.players add column if not exists avatar_url text;
alter table public.players add column if not exists manual_points numeric(10,2) not null default 0;
alter table public.players add column if not exists country_code text;
alter table public.players add column if not exists is_banned boolean not null default false;
alter table public.players add column if not exists ban_until timestamptz;
alter table public.players add column if not exists ban_reason text;
alter table public.players add column if not exists created_by uuid;
alter table public.players add column if not exists name_color text;
alter table public.players add column if not exists description text;
alter table public.players add column if not exists lock_avatar boolean not null default false;
alter table public.players add column if not exists lock_name boolean not null default false;
alter table public.players add column if not exists banner_url text;
alter table public.players add column if not exists lock_banner boolean not null default false;

create table if not exists public.demons (
  id uuid primary key default gen_random_uuid(),
  position integer not null unique check (position > 0),
  name text not null unique,
  creator text,
  points numeric(10,2) not null default 0 check (points >= 0),
  image_url text,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);
alter table public.demons add column if not exists image_url text;
alter table public.demons add column if not exists name_color text;
alter table public.demons add column if not exists creator_color text;
alter table public.demons add column if not exists description text;
alter table public.demons add column if not exists created_by uuid;
alter table public.demons add column if not exists difficulty text not null default 'extreme';
alter table public.demons drop constraint if exists demons_difficulty_check;
alter table public.demons add constraint demons_difficulty_check check (difficulty in ('easy','medium','hard','insane','extreme'));
alter table public.demons drop constraint if exists demons_position_key;
update public.demons d set position = r.rn
from (select id, row_number() over (partition by difficulty order by position, created_at, id) as rn from public.demons) r
where d.id = r.id and d.position <> r.rn;
alter table public.demons add constraint demons_position_key unique (difficulty, position) deferrable initially immediate;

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

alter table public.completions add column if not exists progress_from numeric(5,2) not null default 0;
alter table public.completions add column if not exists played_from date;
alter table public.completions add column if not exists played_to date;
alter table public.completions drop constraint if exists completions_range_check;
alter table public.completions add constraint completions_range_check check (progress_from >= 0 and progress_from < progress);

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
alter table public.submissions add column if not exists user_id uuid references auth.users(id) on delete set null;
alter table public.submissions add column if not exists player_id uuid references public.players(id) on delete set null;
alter table public.submissions add column if not exists played_from date;
alter table public.submissions add column if not exists played_to date;
alter table public.submissions add column if not exists level_source text not null default 'list';
alter table public.submissions drop constraint if exists submissions_level_source_check;
alter table public.submissions add constraint submissions_level_source_check check (level_source in ('list','unrated','custom'));
alter table public.submissions drop constraint if exists submissions_played_range_check;
alter table public.submissions add constraint submissions_played_range_check check (played_from is null or played_to is null or played_to >= played_from);
alter table public.submissions add column if not exists progress_from numeric(5,2) not null default 0;
alter table public.submissions add column if not exists progress_to numeric(5,2) not null default 100;
alter table public.submissions drop constraint if exists submissions_progress_check;
alter table public.submissions add constraint submissions_progress_check check (progress_from >= 0 and progress_to <= 100 and progress_to > progress_from);
alter table public.submissions add column if not exists points_awarded numeric(10,2);
alter table public.submissions alter column description set default '';
alter table public.submissions drop constraint if exists submissions_description_check;
alter table public.submissions add constraint submissions_description_check check (char_length(description) <= 1500);

drop view if exists public.player_rankings;

do $$
begin
  if exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'players' and column_name = 'manual_points' and not (data_type = 'numeric' and numeric_scale = 2)) then
    alter table public.players alter column manual_points drop default;
    alter table public.players alter column manual_points type numeric(10,2) using round(manual_points::numeric, 2);
    alter table public.players alter column manual_points set default 0;
  end if;
  if exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'demons' and column_name = 'points' and not (data_type = 'numeric' and numeric_scale = 2)) then
    alter table public.demons alter column points drop default;
    alter table public.demons alter column points type numeric(10,2) using round(points::numeric, 2);
    alter table public.demons alter column points set default 0;
  end if;
  if exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'submissions' and column_name = 'points_awarded' and not (data_type = 'numeric' and numeric_scale = 2)) then
    alter table public.submissions alter column points_awarded type numeric(10,2) using round(points_awarded::numeric, 2);
  end if;
end $$;

create table if not exists public.profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  username text not null,
  email text,
  role_label text,
  role_color text,
  linked_player_id uuid unique references public.players(id) on delete set null,
  is_banned boolean not null default false,
  banned_until timestamptz,
  ban_reason text,
  created_at timestamptz not null default now()
);
create unique index if not exists profiles_username_lower_idx on public.profiles (lower(username));

create table if not exists public.site_settings (
  key text primary key,
  value text not null default '',
  updated_at timestamptz not null default now(),
  updated_by uuid
);

create or replace function public.dav_owner_email()
returns text language sql immutable as $$ select 'dmmcraftoficial@gmail.com'::text $$;

create or replace function public.default_admin_perms()
returns jsonb language sql immutable as $$
  select jsonb_build_object(
    'add_players', true,
    'edit_player_name', true,
    'edit_own_player_photo', true,
    'edit_any_player_photo', false,
    'manage_points', true,
    'move_rank', false,
    'ban_players', false,
    'delete_players', false,
    'edit_profiles', false,
    'edit_banners', false,
    'review_submissions', true,
    'manage_completions', true,
    'add_demons', false,
    'edit_demons', false,
    'delete_demons', false,
    'manage_site', false
  )
$$;

create or replace function public.is_staff()
returns boolean language sql stable security definer set search_path = public as $$
  select exists(
    select 1 from public.staff s
    where s.user_id = auth.uid()
      and (not s.is_banned or (s.banned_until is not null and s.banned_until <= now()))
  );
$$;

create or replace function public.is_owner()
returns boolean language sql stable security definer set search_path = public as $$
  select exists(
    select 1 from public.staff s
    where s.user_id = auth.uid() and s.is_owner
  );
$$;

create or replace function public.has_perm(k text)
returns boolean language sql stable security definer set search_path = public as $$
  select exists(
    select 1 from public.staff s
    where s.user_id = auth.uid()
      and (not s.is_banned or (s.banned_until is not null and s.banned_until <= now()))
      and (s.is_owner or coalesce((s.permissions ->> k)::boolean, false))
  );
$$;

update public.staff
set permissions = public.default_admin_perms()
where permissions = '{}'::jsonb and not is_owner;
update public.staff set role_label = 'Moderador' where role = 'moderator' and role_label = 'Administrador';

create or replace function public.unique_username(base text)
returns text language plpgsql security definer set search_path = public as $$
declare candidate text := left(coalesce(nullif(trim(base), ''), 'jugador'), 30);
begin
  if exists (select 1 from public.profiles where lower(username) = lower(candidate)) then
    candidate := left(candidate, 25) || '-' || substr(md5(random()::text), 1, 4);
  end if;
  return candidate;
end;
$$;

create or replace function public.create_player_for_profile(p_uid uuid, p_country text, p_code text)
returns uuid language plpgsql security definer set search_path = public as $$
declare v_name text; v_linked uuid; v_id uuid;
begin
  select username, linked_player_id into v_name, v_linked from public.profiles where user_id = p_uid;
  if v_name is null then raise exception 'La cuenta no existe'; end if;
  if v_linked is not null then return v_linked; end if;
  if exists (select 1 from public.players where lower(username) = lower(v_name)) then return null; end if;
  perform set_config('dav.bypass', '1', true);
  insert into public.players (username, country, country_code, created_by)
  values (v_name, nullif(trim(p_country), ''), upper(nullif(trim(p_code), '')), p_uid)
  returning id into v_id;
  update public.profiles set linked_player_id = v_id where user_id = p_uid;
  perform set_config('dav.bypass', '', true);
  return v_id;
end;
$$;

create or replace function public.claim_player(p_country text, p_code text)
returns uuid language plpgsql security definer set search_path = public as $$
declare v_id uuid;
begin
  if auth.uid() is null then raise exception 'Inicia sesión primero'; end if;
  if coalesce(trim(p_code), '') = '' then raise exception 'Debes elegir un país'; end if;
  if exists (select 1 from public.profiles where user_id = auth.uid() and is_banned
             and (banned_until is null or banned_until > now())) then
    raise exception 'Tu cuenta está baneada';
  end if;
  v_id := public.create_player_for_profile(auth.uid(), p_country, p_code);
  if v_id is null then
    raise exception 'Ese nombre ya existe en el ranking. Cámbialo o pide al owner que vincule tu cuenta.';
  end if;
  return v_id;
end;
$$;

create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (user_id, username, email)
  values (
    new.id,
    public.unique_username(coalesce(new.raw_user_meta_data ->> 'username', split_part(new.email, '@', 1))),
    new.email
  )
  on conflict (user_id) do nothing;

  if lower(new.email) = public.dav_owner_email() then
    insert into public.staff (user_id, role, is_owner, email, role_label, role_color)
    values (new.id, 'owner', true, new.email, 'Owner', '#ff3b3b')
    on conflict (user_id) do update set is_owner = true, role = 'owner', is_banned = false, banned_until = null;
  elsif coalesce(new.raw_user_meta_data ->> 'no_player', '') <> 'true'
        and coalesce(new.raw_user_meta_data ->> 'country_code', '') <> '' then
    perform public.create_player_for_profile(new.id, new.raw_user_meta_data ->> 'country', new.raw_user_meta_data ->> 'country_code');
  end if;
  return new;
end;
$$;

drop trigger if exists dav_on_auth_user_created on auth.users;
create trigger dav_on_auth_user_created after insert on auth.users
for each row execute function public.handle_new_user();

insert into public.profiles (user_id, username, email)
select u.id, public.unique_username(coalesce(u.raw_user_meta_data ->> 'username', split_part(u.email, '@', 1))), u.email
from auth.users u
where not exists (select 1 from public.profiles p where p.user_id = u.id);

update public.staff s set email = u.email from auth.users u where u.id = s.user_id and s.email is null;

insert into public.staff (user_id, role, is_owner, email, role_label, role_color)
select u.id, 'owner', true, u.email, 'Owner', '#ff3b3b'
from auth.users u
where lower(u.email) = public.dav_owner_email()
on conflict (user_id) do update set is_owner = true, role = 'owner', is_banned = false, banned_until = null;

alter table public.staff enable row level security;
alter table public.players enable row level security;
alter table public.demons enable row level security;
alter table public.completions enable row level security;
alter table public.submissions enable row level security;
alter table public.profiles enable row level security;
alter table public.site_settings enable row level security;

drop policy if exists "Staff can read staff" on public.staff;
drop policy if exists "Read own staff row or owner reads all" on public.staff;
create policy "Read own staff row or owner reads all" on public.staff for select to authenticated
  using (user_id = auth.uid() or public.is_owner());
drop policy if exists "Owner manages staff" on public.staff;
create policy "Owner manages staff" on public.staff for all to authenticated
  using (public.is_owner()) with check (public.is_owner());

drop policy if exists "Public can read players" on public.players;
create policy "Public can read players" on public.players for select to anon, authenticated
  using (not is_banned or (ban_until is not null and ban_until <= now()) or public.is_staff());
drop policy if exists "Staff manage players" on public.players;
create policy "Staff manage players" on public.players for all to authenticated
  using (public.is_staff()) with check (public.is_staff());

drop policy if exists "Public can read active demons" on public.demons;
create policy "Public can read active demons" on public.demons for select to anon, authenticated
  using (is_active or public.is_staff());
drop policy if exists "Staff manage demons" on public.demons;
create policy "Staff manage demons" on public.demons for all to authenticated
  using (public.is_staff()) with check (public.is_staff());

drop policy if exists "Public can read approved completions" on public.completions;
create policy "Public can read approved completions" on public.completions for select to anon, authenticated
  using (status = 'approved' or public.is_staff());
drop policy if exists "Staff manage completions" on public.completions;
create policy "Staff manage completions" on public.completions for all to authenticated
  using (public.has_perm('manage_completions') or public.has_perm('review_submissions') or public.has_perm('manage_points'))
  with check (public.has_perm('manage_completions') or public.has_perm('review_submissions') or public.has_perm('manage_points'));

drop policy if exists "Public can submit records" on public.submissions;
create policy "Public can submit records" on public.submissions for insert to anon, authenticated
  with check (status = 'pending' and reviewed_at is null and reviewed_by is null
    and coalesce((select value from public.site_settings where key = 'submissions_open'), 'yes') <> 'no');
drop policy if exists "Staff read submissions" on public.submissions;
create policy "Staff read submissions" on public.submissions for select to authenticated
  using (public.has_perm('review_submissions'));
drop policy if exists "Staff update submissions" on public.submissions;
create policy "Staff update submissions" on public.submissions for update to authenticated
  using (public.has_perm('review_submissions')) with check (public.has_perm('review_submissions'));

drop policy if exists "Read own profile or owner reads all" on public.profiles;
create policy "Read own profile or owner reads all" on public.profiles for select to authenticated
  using (user_id = auth.uid() or public.is_owner());
drop policy if exists "Update own profile or owner updates all" on public.profiles;
create policy "Update own profile or owner updates all" on public.profiles for update to authenticated
  using (user_id = auth.uid() or public.is_owner()) with check (user_id = auth.uid() or public.is_owner());

drop policy if exists "Public can read settings" on public.site_settings;
create policy "Public can read settings" on public.site_settings for select to anon, authenticated using (true);
drop policy if exists "Site editors write settings" on public.site_settings;
create policy "Site editors write settings" on public.site_settings for all to authenticated
  using (public.has_perm('manage_site')) with check (public.has_perm('manage_site'));

create table if not exists public.unrated_levels (
  id uuid primary key default gen_random_uuid(),
  name text not null unique check (char_length(name) between 1 and 100),
  creator text,
  position integer not null default 0,
  image_url text,
  description text,
  created_at timestamptz not null default now()
);

alter table public.unrated_levels add column if not exists points numeric(10,2) not null default 0;

alter table public.completions alter column demon_id drop not null;
alter table public.completions add column if not exists unrated_id uuid references public.unrated_levels(id) on delete cascade;
alter table public.completions add column if not exists gives_points boolean not null default true;
alter table public.completions add column if not exists points_override numeric(10,2);
alter table public.completions drop constraint if exists completions_level_check;
alter table public.completions add constraint completions_level_check check ((demon_id is not null and unrated_id is null) or (demon_id is null and unrated_id is not null));
alter table public.completions drop constraint if exists completions_player_unrated_key;
alter table public.completions add constraint completions_player_unrated_key unique (player_id, unrated_id);
alter table public.completions drop constraint if exists completions_points_override_check;
alter table public.completions add constraint completions_points_override_check check (points_override is null or points_override >= 0);
create index if not exists completions_unrated_status_idx on public.completions(unrated_id,status);

create or replace function public.banner_top_n()
returns integer language sql stable security definer set search_path = public as $$
  select coalesce((select nullif(value, '')::integer from public.site_settings where key = 'banner_top_n'), 3);
$$;

create or replace function public.player_rank_of(p_id uuid)
returns integer language plpgsql stable security definer set search_path = public as $$
declare v_rank integer;
begin
  select r.rn::integer into v_rank from (
    select id, row_number() over (order by points desc, completions desc, username asc) as rn
    from public.player_rankings
  ) r where r.id = p_id;
  return coalesce(v_rank, 2147483647);
end;
$$;

create or replace function public.players_guard()
returns trigger language plpgsql set search_path = public as $$
declare
  uid uuid := auth.uid();
  v_self boolean := false;
begin
  if uid is null or coalesce(current_setting('dav.bypass', true), '') = '1' then
    if tg_op = 'DELETE' then return old; else return new; end if;
  end if;

  if tg_op = 'INSERT' then
    if not (public.has_perm('add_players') or public.has_perm('review_submissions')) then
      raise exception 'No tienes permiso para añadir jugadores';
    end if;
    new.created_by := uid;
    if coalesce(new.manual_points, 0) <> 0 and not public.has_perm('manage_points') then
      raise exception 'No tienes permiso para dar puntos';
    end if;
    if (new.name_color is not null or new.description is not null) and not public.has_perm('edit_profiles') then
      raise exception 'No tienes permiso para editar color o descripción';
    end if;
    if new.is_banned and not public.has_perm('ban_players') then
      raise exception 'No tienes permiso para banear jugadores';
    end if;
    if (new.banner_url is not null or new.lock_banner) and not public.has_perm('edit_banners') then
      raise exception 'No tienes permiso para poner banners';
    end if;
    return new;
  elsif tg_op = 'DELETE' then
    if not public.has_perm('delete_players') then
      raise exception 'No tienes permiso para eliminar jugadores';
    end if;
    return old;
  end if;

  new.created_by := old.created_by;
  v_self := exists (
    select 1 from public.profiles p
    where p.user_id = uid and p.linked_player_id = old.id
      and not (p.is_banned and (p.banned_until is null or p.banned_until > now()))
  );
  if (new.lock_avatar is distinct from old.lock_avatar or new.lock_name is distinct from old.lock_name)
     and not public.has_perm('edit_profiles') then
    raise exception 'No tienes permiso para bloquear la foto o el nombre';
  end if;
  if new.lock_banner is distinct from old.lock_banner and not public.is_owner() then
    raise exception 'Solo el owner puede bloquear el banner';
  end if;
  if new.banner_url is distinct from old.banner_url then
    if not (public.has_perm('edit_banners')
            or (v_self and not old.lock_banner and public.player_rank_of(old.id) <= public.banner_top_n())) then
      raise exception 'No puedes cambiar el banner de este jugador';
    end if;
  end if;
  if (new.username is distinct from old.username or new.country is distinct from old.country
      or new.country_code is distinct from old.country_code) and not public.has_perm('edit_player_name') then
    raise exception 'No tienes permiso para editar el nombre o país de los jugadores';
  end if;
  if new.avatar_url is distinct from old.avatar_url then
    if not (public.has_perm('edit_any_player_photo')
            or (public.has_perm('edit_own_player_photo') and old.created_by = uid)
            or (v_self and not old.lock_avatar)) then
      raise exception 'No puedes cambiar la foto de este jugador';
    end if;
  end if;
  if new.manual_points is distinct from old.manual_points and not public.has_perm('manage_points') then
    raise exception 'No tienes permiso para dar o quitar puntos';
  end if;
  if (new.is_banned is distinct from old.is_banned or new.ban_until is distinct from old.ban_until
      or new.ban_reason is distinct from old.ban_reason) and not public.has_perm('ban_players') then
    raise exception 'No tienes permiso para banear jugadores';
  end if;
  if (new.name_color is distinct from old.name_color or new.description is distinct from old.description)
     and not public.has_perm('edit_profiles') then
    raise exception 'No tienes permiso para editar color o descripción';
  end if;
  return new;
end;
$$;
drop trigger if exists players_guard_trg on public.players;
create trigger players_guard_trg before insert or update or delete on public.players
for each row execute function public.players_guard();

create or replace function public.demons_guard()
returns trigger language plpgsql set search_path = public as $$
begin
  if auth.uid() is null or coalesce(current_setting('dav.bypass', true), '') = '1' then
    if tg_op = 'DELETE' then return old; else return new; end if;
  end if;
  if tg_op = 'INSERT' then
    if not public.has_perm('add_demons') then raise exception 'No tienes permiso para añadir niveles'; end if;
    new.created_by := auth.uid();
    return new;
  elsif tg_op = 'DELETE' then
    if not public.has_perm('delete_demons') then raise exception 'No tienes permiso para eliminar niveles'; end if;
    return old;
  end if;
  if not public.has_perm('edit_demons') then raise exception 'No tienes permiso para editar niveles'; end if;
  new.created_by := old.created_by;
  return new;
end;
$$;
drop trigger if exists demons_guard_trg on public.demons;
create trigger demons_guard_trg before insert or update or delete on public.demons
for each row execute function public.demons_guard();

create or replace function public.staff_guard()
returns trigger language plpgsql set search_path = public as $$
begin
  if auth.uid() is null then
    if tg_op = 'DELETE' then return old; else return new; end if;
  end if;
  if tg_op = 'INSERT' then
    new.is_owner := false;
    new.created_by := auth.uid();
    return new;
  end if;
  if old.is_owner then
    if tg_op = 'DELETE' then raise exception 'El owner no se puede eliminar'; end if;
    if not new.is_owner then raise exception 'El owner no puede perder su rango'; end if;
    if new.is_banned then raise exception 'El owner no se puede banear'; end if;
  elsif new.is_owner then
    raise exception 'Solo se puede crear un owner desde SQL';
  end if;
  if tg_op = 'DELETE' then return old; else return new; end if;
end;
$$;
drop trigger if exists staff_guard_trg on public.staff;
create trigger staff_guard_trg before insert or update or delete on public.staff
for each row execute function public.staff_guard();

create or replace function public.profiles_guard()
returns trigger language plpgsql set search_path = public as $$
begin
  if auth.uid() is null or public.is_owner() or coalesce(current_setting('dav.bypass', true), '') = '1' then return new; end if;
  if new.user_id is distinct from old.user_id or new.email is distinct from old.email
     or new.role_label is distinct from old.role_label or new.role_color is distinct from old.role_color
     or new.linked_player_id is distinct from old.linked_player_id or new.is_banned is distinct from old.is_banned
     or new.banned_until is distinct from old.banned_until or new.ban_reason is distinct from old.ban_reason then
    raise exception 'Solo puedes cambiar tu nombre de usuario';
  end if;
  if char_length(trim(new.username)) not between 2 and 30 then
    raise exception 'El nombre debe tener entre 2 y 30 caracteres';
  end if;
  return new;
end;
$$;
drop trigger if exists profiles_guard_trg on public.profiles;
create trigger profiles_guard_trg before update on public.profiles
for each row execute function public.profiles_guard();

create or replace function public.submissions_owner()
returns trigger language plpgsql security definer set search_path = public as $$
declare prof public.profiles;
begin
  new.user_id := auth.uid();
  new.player_id := null;
  if auth.uid() is not null then
    select * into prof from public.profiles where user_id = auth.uid();
    if found then
      if prof.is_banned and (prof.banned_until is null or prof.banned_until > now()) then
        raise exception 'Tu cuenta está baneada';
      end if;
      new.player_id := prof.linked_player_id;
    end if;
  end if;
  return new;
end;
$$;
drop trigger if exists submissions_owner_trg on public.submissions;
create trigger submissions_owner_trg before insert on public.submissions
for each row execute function public.submissions_owner();

drop policy if exists "Read own submissions" on public.submissions;
create policy "Read own submissions" on public.submissions for select to authenticated using (user_id = auth.uid());

drop policy if exists "Players update own player" on public.players;
create policy "Players update own player" on public.players for update to authenticated
  using (exists (select 1 from public.profiles p where p.user_id = auth.uid() and p.linked_player_id = players.id))
  with check (exists (select 1 from public.profiles p where p.user_id = auth.uid() and p.linked_player_id = players.id));

revoke execute on function public.claim_player(text, text) from public, anon;
grant execute on function public.claim_player(text, text) to authenticated;
revoke execute on function public.create_player_for_profile(uuid, text, text) from public, anon, authenticated;

drop view if exists public.player_rankings;
create view public.player_rankings as
select p.id, p.username, p.country, p.country_code, p.avatar_url,
  (coalesce(p.manual_points,0) + coalesce(sum(case when c.gives_points and (c.demon_id is null or d.is_active) then coalesce(c.points_override, d.points, u.points, 0) else 0 end),0))::numeric(12,2) as points,
  count(c.id)::integer as completions,
  p.name_color, p.description,
  pr.role_label, pr.role_color,
  (pr.user_id is not null) as verified,
  p.banner_url
from public.players p
left join public.completions c on c.player_id=p.id and c.status='approved' and c.progress=100
left join public.demons d on d.id=c.demon_id
left join public.unrated_levels u on u.id=c.unrated_id
left join public.profiles pr on pr.linked_player_id = p.id and not (pr.is_banned and (pr.banned_until is null or pr.banned_until > now()))
where (p.is_banned=false or (p.ban_until is not null and p.ban_until <= now()))
group by p.id,p.username,p.country,p.country_code,p.avatar_url,p.manual_points,p.name_color,p.description,pr.role_label,pr.role_color,pr.user_id,p.banner_url
order by points desc,completions desc,p.username asc;

grant select on public.player_rankings to anon, authenticated;

grant select on public.players,public.demons,public.completions to anon,authenticated;
grant insert,update,delete on public.players,public.demons,public.completions to authenticated;
grant select,insert,update,delete on public.staff to authenticated;
grant select,update on public.profiles to authenticated;
grant select on public.site_settings to anon, authenticated;

alter table public.unrated_levels enable row level security;
drop policy if exists "Public reads unrated" on public.unrated_levels;
create policy "Public reads unrated" on public.unrated_levels for select to anon, authenticated using (true);
drop policy if exists "Owner writes unrated" on public.unrated_levels;
create policy "Owner writes unrated" on public.unrated_levels for all to authenticated
  using (public.is_owner()) with check (public.is_owner());
grant select on public.unrated_levels to anon, authenticated;
grant insert, update, delete on public.unrated_levels to authenticated;
grant execute on function public.player_rank_of(uuid), public.banner_top_n() to anon, authenticated;
grant insert,update,delete on public.site_settings to authenticated;
grant insert (player_name,country,demon_name,description,video_path,video_url,level_source,played_from,played_to,progress_from,progress_to) on public.submissions to anon,authenticated;
grant select,update on public.submissions to authenticated;

insert into storage.buckets (id,name,public,file_size_limit,allowed_mime_types)
values ('dav-media','dav-media',false,52428800,array['video/mp4','video/webm','video/quicktime','video/x-matroska','video/3gpp'])
on conflict (id) do update set public=false,file_size_limit=52428800,allowed_mime_types=excluded.allowed_mime_types;
insert into storage.buckets (id,name,public,file_size_limit,allowed_mime_types)
values ('dav-images','dav-images',true,10485760,array['image/jpeg','image/png','image/webp'])
on conflict (id) do update set public=true,file_size_limit=10485760,allowed_mime_types=excluded.allowed_mime_types;
drop policy if exists "Anyone can upload DAV evidence" on storage.objects;
create policy "Anyone can upload DAV evidence" on storage.objects for insert to anon,authenticated with check (bucket_id='dav-media');
drop policy if exists "Staff can read DAV media" on storage.objects;
create policy "Staff can read DAV media" on storage.objects for select to authenticated using (bucket_id='dav-media' and public.has_perm('review_submissions'));
drop policy if exists "Staff can manage DAV media" on storage.objects;
create policy "Staff can manage DAV media" on storage.objects for all to authenticated using (bucket_id='dav-media' and public.has_perm('review_submissions')) with check (bucket_id='dav-media' and public.has_perm('review_submissions'));

drop policy if exists "Staff upload DAV images" on storage.objects;
create policy "Staff upload DAV images" on storage.objects for insert to authenticated with check (bucket_id='dav-images' and public.is_staff());
drop policy if exists "Players upload own avatar" on storage.objects;
create policy "Players upload own avatar" on storage.objects for insert to authenticated
  with check (bucket_id='dav-images' and (storage.foldername(name))[1]='avatars' and (storage.foldername(name))[2]=auth.uid()::text);
drop policy if exists "Staff manage DAV images" on storage.objects;
create policy "Staff manage DAV images" on storage.objects for all to authenticated using (bucket_id='dav-images' and public.is_staff()) with check (bucket_id='dav-images' and public.is_staff());

create index if not exists completions_player_status_idx on public.completions(player_id,status);
create index if not exists completions_demon_status_idx on public.completions(demon_id,status);
create index if not exists submissions_status_date_idx on public.submissions(status,submitted_at desc);

drop function if exists public.demon_insert(text, text, integer, integer, text, boolean);
drop function if exists public.demon_insert(text, text, integer, integer, text, boolean, text, text, text);
drop function if exists public.demon_insert(text, text, integer, integer, text, boolean, text, text, text, text);

create or replace function public.demon_insert(
  p_name text,
  p_creator text,
  p_position integer,
  p_points numeric,
  p_image_url text,
  p_active boolean default true,
  p_description text default null,
  p_name_color text default null,
  p_creator_color text default null,
  p_difficulty text default 'extreme'
) returns uuid
language plpgsql security definer set search_path = public as $$
declare
  last_position integer;
  target integer;
  new_id uuid;
  v_diff text;
begin
  if not public.has_perm('add_demons') then raise exception 'No tienes permiso para añadir niveles'; end if;
  perform set_config('dav.bypass', '1', true);
  set constraints public.demons_position_key deferred;
  v_diff := case when p_difficulty in ('easy','medium','hard','insane','extreme') then p_difficulty else 'extreme' end;
  select coalesce(max(position), 0) into last_position from public.demons where difficulty = v_diff;
  target := least(greatest(coalesce(p_position, last_position + 1), 1), last_position + 1);
  update public.demons set position = position + 1 where difficulty = v_diff and position >= target;
  insert into public.demons (name, creator, position, points, image_url, is_active, description, name_color, creator_color, difficulty, created_by)
  values (trim(p_name), nullif(trim(p_creator), ''), target, round(greatest(coalesce(p_points, 0), 0), 2), p_image_url, coalesce(p_active, true),
          nullif(trim(p_description), ''), nullif(trim(p_name_color), ''), nullif(trim(p_creator_color), ''),
          v_diff, auth.uid())
  returning id into new_id;
  perform set_config('dav.bypass', '', true);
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
  v_diff text;
begin
  if not public.has_perm('edit_demons') then raise exception 'No tienes permiso para mover niveles'; end if;
  perform set_config('dav.bypass', '1', true);
  set constraints public.demons_position_key deferred;
  select position, difficulty into current_position, v_diff from public.demons where id = p_id;
  if current_position is null then raise exception 'El nivel no existe'; end if;
  select max(position) into last_position from public.demons where difficulty = v_diff;
  target := least(greatest(p_position, 1), last_position);
  if target < current_position then
    update public.demons set position = position + 1 where difficulty = v_diff and position >= target and position < current_position;
  elsif target > current_position then
    update public.demons set position = position - 1 where difficulty = v_diff and position > current_position and position <= target;
  end if;
  update public.demons set position = target where id = p_id;
  perform set_config('dav.bypass', '', true);
end;
$$;

create or replace function public.demon_delete(p_id uuid)
returns void
language plpgsql security definer set search_path = public as $$
declare
  removed_position integer;
  v_diff text;
begin
  if not public.has_perm('delete_demons') then raise exception 'No tienes permiso para eliminar niveles'; end if;
  perform set_config('dav.bypass', '1', true);
  set constraints public.demons_position_key deferred;
  select position, difficulty into removed_position, v_diff from public.demons where id = p_id;
  if removed_position is null then return; end if;
  delete from public.demons where id = p_id;
  update public.demons set position = position - 1 where difficulty = v_diff and position > removed_position;
  perform set_config('dav.bypass', '', true);
end;
$$;

create or replace function public.player_set_rank(p_id uuid, p_rank integer)
returns void
language plpgsql security definer set search_path = public as $$
declare
  base_points numeric;
  others integer;
  wanted integer;
  above_points numeric;
  below_points numeric;
  target_points numeric;
begin
  if not (public.has_perm('move_rank') or public.has_perm('manage_points')) then
    raise exception 'No tienes permiso para mover jugadores en el ranking';
  end if;
  select coalesce(sum(case when c.gives_points and (c.demon_id is null or d.is_active) then coalesce(c.points_override, d.points, u.points, 0) else 0 end), 0) into base_points
  from public.completions c
  left join public.demons d on d.id = c.demon_id
  left join public.unrated_levels u on u.id = c.unrated_id
  where c.player_id = p_id and c.status = 'approved' and c.progress = 100;
  select count(*) into others from public.player_rankings where id <> p_id;
  wanted := least(greatest(p_rank, 1), others + 1);
  if wanted = 1 then
    select coalesce(max(points), 0) + 0.01 into target_points from public.player_rankings where id <> p_id;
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
      target_points := greatest(above_points - 0.01, 0);
    else
      target_points := least(below_points + 0.01, above_points);
    end if;
  end if;
  perform set_config('dav.bypass', '1', true);
  update public.players set manual_points = round(target_points - base_points, 2) where id = p_id;
  perform set_config('dav.bypass', '', true);
end;
$$;

revoke execute on function public.demon_insert(text, text, integer, numeric, text, boolean, text, text, text, text) from public, anon;
revoke execute on function public.demon_move(uuid, integer) from public, anon;
revoke execute on function public.demon_delete(uuid) from public, anon;
revoke execute on function public.player_set_rank(uuid, integer) from public, anon;
grant execute on function public.demon_insert(text, text, integer, numeric, text, boolean, text, text, text, text) to authenticated;
grant execute on function public.demon_move(uuid, integer) to authenticated;
grant execute on function public.demon_delete(uuid) to authenticated;
grant execute on function public.player_set_rank(uuid, integer) to authenticated;

create table if not exists public.signup_ips (
  id uuid primary key default gen_random_uuid(),
  ip_hash text not null,
  user_id uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);
create index if not exists signup_ips_hash_idx on public.signup_ips(ip_hash);
alter table public.signup_ips enable row level security;
revoke all on public.signup_ips from anon, authenticated;

alter table public.profiles add column if not exists last_seen_at timestamptz not null default now();
create index if not exists profiles_last_seen_idx on public.profiles(last_seen_at);

create or replace function public.touch_seen()
returns void language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then return; end if;
  perform set_config('dav.bypass', '1', true);
  update public.profiles set last_seen_at = now()
  where user_id = auth.uid() and last_seen_at < now() - interval '5 minutes';
  perform set_config('dav.bypass', '', true);
end;
$$;
revoke execute on function public.touch_seen() from public, anon;
grant execute on function public.touch_seen() to authenticated;

create table if not exists public.app_config (
  key text primary key,
  value text not null default ''
);
alter table public.app_config enable row level security;
drop policy if exists "Owner manages app config" on public.app_config;
create policy "Owner manages app config" on public.app_config for all to authenticated
  using (public.is_owner()) with check (public.is_owner());
revoke all on public.app_config from anon;
grant select, insert, update, delete on public.app_config to authenticated;

alter table public.completions drop constraint if exists completions_reviewed_by_fkey;
alter table public.completions add constraint completions_reviewed_by_fkey
  foreign key (reviewed_by) references auth.users(id) on delete set null;
alter table public.submissions drop constraint if exists submissions_reviewed_by_fkey;
alter table public.submissions add constraint submissions_reviewed_by_fkey
  foreign key (reviewed_by) references auth.users(id) on delete set null;

create or replace function public.rename_me(p_name text)
returns void language plpgsql security definer set search_path = public as $$
declare
  v_name text := trim(p_name);
  prof public.profiles;
  v_lock boolean;
begin
  if auth.uid() is null then raise exception 'Inicia sesión primero'; end if;
  select * into prof from public.profiles where user_id = auth.uid();
  if not found or prof.linked_player_id is null then raise exception 'Aún no tienes jugador en el ranking'; end if;
  if prof.is_banned and (prof.banned_until is null or prof.banned_until > now()) then
    raise exception 'Tu cuenta está baneada';
  end if;
  select lock_name into v_lock from public.players where id = prof.linked_player_id;
  if coalesce(v_lock, false) then raise exception 'El owner bloqueó el cambio de nombre de tu cuenta'; end if;
  if char_length(v_name) not between 2 and 30 then raise exception 'El nombre debe tener entre 2 y 30 caracteres'; end if;
  if exists (select 1 from public.players where lower(username) = lower(v_name) and id <> prof.linked_player_id)
     or exists (select 1 from public.profiles where lower(username) = lower(v_name) and user_id <> auth.uid()) then
    raise exception 'Ese nombre ya está en uso';
  end if;
  perform set_config('dav.bypass', '1', true);
  update public.players set username = v_name where id = prof.linked_player_id;
  update public.profiles set username = v_name where user_id = auth.uid();
  perform set_config('dav.bypass', '', true);
end;
$$;
revoke execute on function public.rename_me(text) from public, anon;
grant execute on function public.rename_me(text) to authenticated;

create or replace function public.demons_difficulty_change()
returns trigger language plpgsql set search_path = public as $$
begin
  if new.difficulty is distinct from old.difficulty then
    set constraints public.demons_position_key deferred;
    perform set_config('dav.bypass', '1', true);
    update public.demons set position = position - 1 where difficulty = old.difficulty and position > old.position and id <> old.id;
    select coalesce(max(position), 0) + 1 into new.position from public.demons where difficulty = new.difficulty and id <> old.id;
    perform set_config('dav.bypass', '', true);
  end if;
  return new;
end;
$$;
drop trigger if exists demons_difficulty_trg on public.demons;
create trigger demons_difficulty_trg before update of difficulty on public.demons
for each row execute function public.demons_difficulty_change();

create table if not exists public.audit_log (
  id uuid primary key default gen_random_uuid(),
  user_id uuid,
  email text,
  action text not null,
  created_at timestamptz not null default now()
);
alter table public.audit_log enable row level security;
drop policy if exists "Staff write audit" on public.audit_log;
create policy "Staff write audit" on public.audit_log for insert to authenticated
  with check (user_id = auth.uid() and exists (select 1 from public.staff s where s.user_id = auth.uid()));
drop policy if exists "Owner read audit" on public.audit_log;
create policy "Owner read audit" on public.audit_log for select to authenticated using (public.is_owner());
grant select, insert on public.audit_log to authenticated;
create index if not exists audit_log_date_idx on public.audit_log(created_at desc);

grant delete on public.submissions to authenticated;
drop policy if exists "Owner delete submissions" on public.submissions;
create policy "Owner delete submissions" on public.submissions for delete to authenticated using (public.is_owner());

drop policy if exists "Owner delete audit" on public.audit_log;
create policy "Owner delete audit" on public.audit_log for delete to authenticated using (public.is_owner());
grant delete on public.audit_log to authenticated;

with ranked as (
  select id, row_number() over (order by points desc, position asc, created_at asc) as rn
  from public.unrated_levels
)
update public.unrated_levels u set position = r.rn from ranked r where r.id = u.id and u.position <> r.rn;

insert into storage.buckets (id,name,public,file_size_limit,allowed_mime_types)
values ('dav-media','dav-media',false,52428800,array['video/mp4','video/webm','video/quicktime','video/x-matroska','video/3gpp'])
on conflict (id) do update set public=false,file_size_limit=52428800,allowed_mime_types=excluded.allowed_mime_types;

insert into public.site_settings (key, value, updated_at) values ('max_video_mb', '50', now())
on conflict (key) do update set value = '50', updated_at = now();

create table if not exists public.user_messages (
  id uuid primary key default gen_random_uuid(),
  from_user uuid not null references auth.users(id) on delete cascade,
  to_user uuid not null references auth.users(id) on delete cascade,
  body text not null default '',
  media_path text,
  media_kind text,
  gift_points numeric(10,2) not null default 0,
  gift_claimed_at timestamptz,
  from_owner boolean not null default false,
  read_at timestamptz,
  created_at timestamptz not null default now(),
  constraint user_messages_body_len check (char_length(body) <= 2000),
  constraint user_messages_kind_check check (media_kind is null or media_kind in ('image','video')),
  constraint user_messages_points_check check (gift_points >= 0),
  constraint user_messages_not_empty check (body <> '' or media_path is not null or gift_points > 0)
);
create index if not exists user_messages_to_idx on public.user_messages (to_user, created_at desc);
create index if not exists user_messages_from_idx on public.user_messages (from_user, created_at desc);

alter table public.user_messages enable row level security;
drop policy if exists "Read own messages or owner reads all" on public.user_messages;
create policy "Read own messages or owner reads all" on public.user_messages for select to authenticated
  using (from_user = auth.uid() or to_user = auth.uid() or public.is_owner());
drop policy if exists "Owner deletes messages" on public.user_messages;
create policy "Owner deletes messages" on public.user_messages for delete to authenticated
  using (public.is_owner());
revoke all on public.user_messages from anon, authenticated;
grant select, delete on public.user_messages to authenticated;

create table if not exists public.chat_mutes (
  user_id uuid primary key references auth.users(id) on delete cascade,
  reason text,
  created_at timestamptz not null default now()
);
alter table public.chat_mutes enable row level security;
drop policy if exists "Owner manages chat mutes" on public.chat_mutes;
create policy "Owner manages chat mutes" on public.chat_mutes for all to authenticated
  using (public.is_owner()) with check (public.is_owner());
revoke all on public.chat_mutes from anon, authenticated;
grant select, insert, update, delete on public.chat_mutes to authenticated;

create or replace function public.chat_setting_int(p_key text, p_default integer)
returns integer language sql stable security definer set search_path = public as $$
  select coalesce((select case when value ~ '^[0-9]{1,9}$' then value::integer end from public.site_settings where key = p_key), p_default)
$$;

create or replace function public.chat_find_users(p_query text)
returns table(user_id uuid, username text, avatar_url text)
language sql stable security definer set search_path = public as $$
  select p.user_id, p.username, pl.avatar_url
  from public.profiles p
  left join public.players pl on pl.id = p.linked_player_id
  where auth.uid() is not null
    and p.user_id <> auth.uid()
    and char_length(trim(p_query)) >= 2
    and p.username ilike '%' || replace(replace(trim(p_query), '%', '\%'), '_', '\_') || '%'
    and not (p.is_banned and (p.banned_until is null or p.banned_until > now()))
  order by (lower(p.username) = lower(trim(p_query))) desc, p.username
  limit 20;
$$;

create or replace function public.chat_names(p_ids uuid[])
returns table(user_id uuid, username text, avatar_url text, is_owner boolean)
language sql stable security definer set search_path = public as $$
  select p.user_id, p.username, pl.avatar_url,
         exists (select 1 from public.staff s where s.user_id = p.user_id and s.is_owner)
  from public.profiles p
  left join public.players pl on pl.id = p.linked_player_id
  where auth.uid() is not null and p.user_id = any(p_ids);
$$;

create or replace function public.chat_send(
  p_to uuid, p_body text, p_media_path text default null, p_media_kind text default null, p_points numeric default 0
) returns uuid language plpgsql security definer set search_path = public as $$
declare
  uid uuid := auth.uid();
  v_owner boolean := public.is_owner();
  v_body text := trim(coalesce(p_body, ''));
  v_points numeric(10,2) := round(coalesce(p_points, 0)::numeric, 2);
  v_kind text := case when p_media_path is null then null else p_media_kind end;
  prof public.profiles;
  v_id uuid;
begin
  if uid is null then raise exception 'Inicia sesión primero'; end if;
  select * into prof from public.profiles where user_id = uid;
  if not found and not v_owner then raise exception 'Necesitas una cuenta para enviar mensajes'; end if;
  if p_to is null or p_to = uid then raise exception 'Elige a quién enviar el mensaje'; end if;
  if not exists (select 1 from public.profiles where user_id = p_to) then raise exception 'Ese usuario no existe'; end if;
  if char_length(v_body) > 2000 then raise exception 'El mensaje es demasiado largo (máximo 2000 caracteres)'; end if;
  if p_media_path is not null then
    if v_kind is null or v_kind not in ('image','video') then raise exception 'Tipo de archivo no válido'; end if;
    if split_part(p_media_path, '/', 1) <> uid::text or position('..' in p_media_path) > 0 then raise exception 'Archivo no válido'; end if;
  end if;
  if v_points < 0 or v_points > 1000000 then raise exception 'Cantidad de puntos no válida'; end if;
  if v_points > 0 and not v_owner then raise exception 'Solo el owner puede enviar puntos'; end if;

  if not v_owner then
    if coalesce((select value from public.site_settings where key = 'dms_open'), 'yes') = 'no' then
      raise exception 'Los mensajes privados están desactivados por ahora';
    end if;
    if prof.is_banned and (prof.banned_until is null or prof.banned_until > now()) then raise exception 'Tu cuenta está baneada'; end if;
    if exists (select 1 from public.chat_mutes where user_id = uid) then raise exception 'El owner silenció tus mensajes'; end if;
    if (select count(*) from public.user_messages where from_user = uid and created_at > now() - interval '1 day')
         >= public.chat_setting_int('dm_daily_limit', 100) then
      raise exception 'Llegaste al límite diario de mensajes';
    end if;
    if (select count(*) from public.user_messages where from_user = uid and created_at > now() - interval '1 minute') >= 8 then
      raise exception 'Vas muy rápido, espera un momento';
    end if;
  end if;

  if v_body = '' and p_media_path is null and v_points = 0 then raise exception 'Escribe un mensaje o adjunta un archivo'; end if;

  insert into public.user_messages (from_user, to_user, body, media_path, media_kind, gift_points, from_owner)
  values (uid, p_to, v_body, p_media_path, v_kind, v_points, v_owner)
  returning id into v_id;
  return v_id;
end;
$$;

create or replace function public.chat_broadcast(
  p_body text, p_media_path text default null, p_media_kind text default null, p_points numeric default 0
) returns integer language plpgsql security definer set search_path = public as $$
declare
  uid uuid := auth.uid();
  v_body text := trim(coalesce(p_body, ''));
  v_points numeric(10,2) := round(coalesce(p_points, 0)::numeric, 2);
  v_kind text := case when p_media_path is null then null else p_media_kind end;
  v_count integer;
begin
  if not public.is_owner() then raise exception 'Solo el owner puede enviar a todos'; end if;
  if char_length(v_body) > 2000 then raise exception 'El mensaje es demasiado largo (máximo 2000 caracteres)'; end if;
  if p_media_path is not null then
    if v_kind is null or v_kind not in ('image','video') then raise exception 'Tipo de archivo no válido'; end if;
    if split_part(p_media_path, '/', 1) <> uid::text or position('..' in p_media_path) > 0 then raise exception 'Archivo no válido'; end if;
  end if;
  if v_points < 0 or v_points > 1000000 then raise exception 'Cantidad de puntos no válida'; end if;
  if v_body = '' and p_media_path is null and v_points = 0 then raise exception 'Escribe un mensaje o adjunta un archivo'; end if;
  insert into public.user_messages (from_user, to_user, body, media_path, media_kind, gift_points, from_owner)
  select uid, p.user_id, v_body, p_media_path, v_kind, v_points, true
  from public.profiles p where p.user_id <> uid;
  get diagnostics v_count = row_count;
  return v_count;
end;
$$;

create or replace function public.chat_claim_gift(p_id uuid)
returns numeric language plpgsql security definer set search_path = public as $$
declare
  uid uuid := auth.uid();
  msg public.user_messages;
  prof public.profiles;
begin
  if uid is null then raise exception 'Inicia sesión primero'; end if;
  select * into msg from public.user_messages where id = p_id and to_user = uid for update;
  if not found then raise exception 'Regalo no encontrado'; end if;
  if msg.gift_points <= 0 then raise exception 'Este mensaje no trae puntos'; end if;
  if msg.gift_claimed_at is not null then raise exception 'Ya reclamaste este regalo'; end if;
  select * into prof from public.profiles where user_id = uid;
  if not found then raise exception 'Cuenta no encontrada'; end if;
  if prof.is_banned and (prof.banned_until is null or prof.banned_until > now()) then raise exception 'Tu cuenta está baneada'; end if;
  if prof.linked_player_id is null then
    raise exception 'Primero crea tu jugador en Mi cuenta (nombre y país) para poder reclamar los puntos';
  end if;
  perform set_config('dav.bypass', '1', true);
  update public.players set manual_points = coalesce(manual_points, 0) + msg.gift_points where id = prof.linked_player_id;
  perform set_config('dav.bypass', '', true);
  update public.user_messages set gift_claimed_at = now(), read_at = coalesce(read_at, now()) where id = msg.id;
  return msg.gift_points;
end;
$$;

create or replace function public.chat_mark_read(p_other uuid)
returns void language sql security definer set search_path = public as $$
  update public.user_messages set read_at = now()
  where to_user = auth.uid() and from_user = p_other and read_at is null;
$$;

revoke execute on function public.chat_setting_int(text, integer) from public, anon, authenticated;
revoke execute on function public.chat_find_users(text) from public, anon;
revoke execute on function public.chat_names(uuid[]) from public, anon;
revoke execute on function public.chat_send(uuid, text, text, text, numeric) from public, anon;
revoke execute on function public.chat_broadcast(text, text, text, numeric) from public, anon;
revoke execute on function public.chat_claim_gift(uuid) from public, anon;
revoke execute on function public.chat_mark_read(uuid) from public, anon;
grant execute on function public.chat_find_users(text) to authenticated;
grant execute on function public.chat_names(uuid[]) to authenticated;
grant execute on function public.chat_send(uuid, text, text, text, numeric) to authenticated;
grant execute on function public.chat_broadcast(text, text, text, numeric) to authenticated;
grant execute on function public.chat_claim_gift(uuid) to authenticated;
grant execute on function public.chat_mark_read(uuid) to authenticated;

insert into storage.buckets (id,name,public,file_size_limit,allowed_mime_types)
values ('dav-chat','dav-chat',false,52428800,array['image/jpeg','image/png','image/webp','image/gif','video/mp4','video/webm','video/quicktime','video/3gpp'])
on conflict (id) do update set public=false,file_size_limit=52428800,allowed_mime_types=excluded.allowed_mime_types;

drop policy if exists "Chat upload own folder" on storage.objects;
create policy "Chat upload own folder" on storage.objects for insert to authenticated
  with check (bucket_id = 'dav-chat' and (storage.foldername(name))[1] = auth.uid()::text);
drop policy if exists "Chat read own or received" on storage.objects;
create policy "Chat read own or received" on storage.objects for select to authenticated
  using (bucket_id = 'dav-chat' and (
    public.is_owner()
    or (storage.foldername(name))[1] = auth.uid()::text
    or exists (select 1 from public.user_messages m where m.media_path = name and m.to_user = auth.uid())
  ));
drop policy if exists "Chat owner deletes files" on storage.objects;
create policy "Chat owner deletes files" on storage.objects for delete to authenticated
  using (bucket_id = 'dav-chat' and public.is_owner());

create table if not exists public.reply_templates (
  id uuid primary key default gen_random_uuid(),
  kind text not null default 'any' check (kind in ('any','approve','reject')),
  label text not null check (char_length(label) between 1 and 40),
  body text not null check (char_length(body) between 1 and 500),
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);
alter table public.reply_templates enable row level security;
grant select, insert, update, delete on public.reply_templates to authenticated;
drop policy if exists "Reviewers read templates" on public.reply_templates;
create policy "Reviewers read templates" on public.reply_templates for select to authenticated
  using (public.has_perm('review_submissions'));
drop policy if exists "Owner writes templates" on public.reply_templates;
create policy "Owner writes templates" on public.reply_templates for all to authenticated
  using (public.is_owner()) with check (public.is_owner());

insert into public.reply_templates (kind, label, body)
select v.kind, v.label, v.body
from (values
  ('approve', 'Aprobado', '¡Enhorabuena! Tu récord fue revisado y aceptado.'),
  ('reject', 'Vídeo incompleto', 'Tu vídeo no muestra el nivel completo de principio a fin. Súbelo sin cortes y vuelve a enviarlo.'),
  ('reject', 'Sin vídeo válido', 'No pudimos abrir tu vídeo o el enlace no funciona. Revisa que sea público y vuelve a enviarlo.'),
  ('reject', 'Mod no permitido', 'Se detectó un mod o ayuda no permitida por las reglas. Revisa las reglas antes de volver a enviar.'),
  ('reject', 'Duplicado', 'Este récord ya fue enviado o registrado anteriormente.'),
  ('any', 'Pedir más pruebas', 'Necesitamos pruebas adicionales para validar tu récord (clicks, grabación de pantalla o tiempo real).')
) as v(kind, label, body)
where not exists (select 1 from public.reply_templates);

create index if not exists submissions_status_date_idx on public.submissions (status, submitted_at desc);
create index if not exists submissions_player_lower_idx on public.submissions (lower(player_name));
create index if not exists submissions_video_url_idx on public.submissions (video_url) where video_url is not null;
create index if not exists completions_player_idx on public.completions (player_id);


notify pgrst, 'reload schema';

create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (user_id, username, email)
  values (new.id, public.unique_username(coalesce(new.raw_user_meta_data ->> 'username', split_part(new.email, '@', 1))), new.email)
  on conflict (user_id) do nothing;
  if coalesce(new.raw_user_meta_data ->> 'no_player', '') <> 'true'
     and coalesce(new.raw_user_meta_data ->> 'country_code', '') <> ''
     and lower(new.email) <> public.dav_owner_email() then
    perform public.create_player_for_profile(new.id, new.raw_user_meta_data ->> 'country', new.raw_user_meta_data ->> 'country_code');
  end if;
  return new;
end;
$$;

create or replace function public.profiles_guard()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null or public.is_owner() or coalesce(current_setting('dav.bypass', true), '') = '1' then return new; end if;
  if new.user_id is distinct from old.user_id or new.email is distinct from old.email
     or new.role_label is distinct from old.role_label or new.role_color is distinct from old.role_color
     or new.linked_player_id is distinct from old.linked_player_id or new.is_banned is distinct from old.is_banned
     or new.banned_until is distinct from old.banned_until or new.ban_reason is distinct from old.ban_reason
     or new.last_seen_at is distinct from old.last_seen_at then
    raise exception 'Solo puedes cambiar tu nombre de usuario';
  end if;
  if new.username is distinct from old.username then
    new.username := trim(new.username);
    if old.linked_player_id is not null then raise exception 'Cambia el nombre desde Mi cuenta'; end if;
    if char_length(new.username) not between 2 and 30 then raise exception 'El nombre debe tener entre 2 y 30 caracteres'; end if;
    if exists (select 1 from public.profiles where lower(username) = lower(new.username) and user_id <> old.user_id)
       or exists (select 1 from public.players where lower(username) = lower(new.username)) then
      raise exception 'Ese nombre ya está en uso';
    end if;
  end if;
  return new;
end;
$$;

alter table public.submissions drop constraint if exists submissions_video_url_check;
alter table public.submissions add constraint submissions_video_url_check
  check (video_url is null or (video_url ~* '^https?://' and char_length(video_url) <= 500)) not valid;
alter table public.submissions drop constraint if exists submissions_video_path_check;
alter table public.submissions add constraint submissions_video_path_check
  check (video_path is null or (video_path like 'submissions/%' and position('..' in video_path) = 0 and char_length(video_path) <= 400)) not valid;

create table if not exists public.submission_hits (
  ip_hash text not null,
  created_at timestamptz not null default now()
);
create index if not exists submission_hits_idx on public.submission_hits(ip_hash, created_at);
alter table public.submission_hits enable row level security;
revoke all on public.submission_hits from anon, authenticated;

create or replace function public.submissions_limit()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  headers json := nullif(current_setting('request.headers', true), '')::json;
  v_hash text;
begin
  if headers is null or public.is_staff() then return new; end if;
  v_hash := md5(coalesce(headers ->> 'cf-connecting-ip', split_part(headers ->> 'x-forwarded-for', ',', 1), 'desconocida'));
  delete from public.submission_hits where created_at < now() - interval '1 day';
  if (select count(*) from public.submission_hits where ip_hash = v_hash and created_at > now() - interval '10 minutes') >= 5
     or (select count(*) from public.submission_hits where created_at > now() - interval '1 hour') >= 120 then
    raise exception 'Demasiados envíos. Espera unos minutos.';
  end if;
  insert into public.submission_hits (ip_hash) values (v_hash);
  return new;
end;
$$;
drop trigger if exists submissions_limit_trg on public.submissions;
create trigger submissions_limit_trg before insert on public.submissions
for each row execute function public.submissions_limit();

drop policy if exists "Anyone can upload DAV evidence" on storage.objects;
create policy "Anyone can upload DAV evidence" on storage.objects for insert to anon, authenticated
  with check (bucket_id = 'dav-media' and (storage.foldername(name))[1] = 'submissions');
