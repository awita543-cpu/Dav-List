alter table public.players add column if not exists banner_url text;
alter table public.players add column if not exists lock_banner boolean not null default false;

alter table public.submissions add column if not exists played_from date;
alter table public.submissions add column if not exists played_to date;
alter table public.submissions add column if not exists level_source text not null default 'list';
alter table public.submissions drop constraint if exists submissions_level_source_check;
alter table public.submissions add constraint submissions_level_source_check check (level_source in ('list','unrated','custom'));
alter table public.submissions drop constraint if exists submissions_played_range_check;
alter table public.submissions add constraint submissions_played_range_check check (played_from is null or played_to is null or played_to >= played_from);

create table if not exists public.unrated_levels (
  id uuid primary key default gen_random_uuid(),
  name text not null unique check (char_length(name) between 1 and 100),
  creator text,
  position integer not null default 0,
  image_url text,
  description text,
  created_at timestamptz not null default now()
);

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

drop view if exists public.player_rankings;
create view public.player_rankings as
select p.id, p.username, p.country, p.country_code, p.avatar_url,
  (coalesce(p.manual_points,0) + coalesce(sum(d.points),0))::bigint as points,
  count(c.id)::integer as completions,
  p.name_color, p.description,
  pr.role_label, pr.role_color,
  (pr.user_id is not null) as verified,
  p.banner_url
from public.players p
left join public.completions c on c.player_id=p.id and c.status='approved' and c.progress=100
left join public.demons d on d.id=c.demon_id and d.is_active=true
left join public.profiles pr on pr.linked_player_id = p.id and not (pr.is_banned and (pr.banned_until is null or pr.banned_until > now()))
where (p.is_banned=false or (p.ban_until is not null and p.ban_until <= now()))
group by p.id,p.username,p.country,p.country_code,p.avatar_url,p.manual_points,p.name_color,p.description,pr.role_label,pr.role_color,pr.user_id,p.banner_url
order by points desc,completions desc,p.username asc;

grant select on public.player_rankings to anon, authenticated;
alter table public.unrated_levels enable row level security;
drop policy if exists "Public reads unrated" on public.unrated_levels;
create policy "Public reads unrated" on public.unrated_levels for select to anon, authenticated using (true);
drop policy if exists "Owner writes unrated" on public.unrated_levels;
create policy "Owner writes unrated" on public.unrated_levels for all to authenticated
  using (public.is_owner()) with check (public.is_owner());
grant select on public.unrated_levels to anon, authenticated;
grant insert, update, delete on public.unrated_levels to authenticated;
grant execute on function public.player_rank_of(uuid), public.banner_top_n() to anon, authenticated;
