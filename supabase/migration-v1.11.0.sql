alter table public.completions add column if not exists progress_from numeric(5,2) not null default 0;
alter table public.completions add column if not exists played_from date;
alter table public.completions add column if not exists played_to date;
alter table public.completions drop constraint if exists completions_range_check;
alter table public.completions add constraint completions_range_check check (progress_from >= 0 and progress_from < progress);

alter table public.submissions add column if not exists progress_from numeric(5,2) not null default 0;
alter table public.submissions add column if not exists progress_to numeric(5,2) not null default 100;
alter table public.submissions drop constraint if exists submissions_progress_check;
alter table public.submissions add constraint submissions_progress_check check (progress_from >= 0 and progress_to <= 100 and progress_to > progress_from);
alter table public.submissions add column if not exists points_awarded numeric(10,2);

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

drop view if exists public.player_rankings;
create view public.player_rankings as
select p.id, p.username, p.country, p.country_code, p.avatar_url,
  (coalesce(p.manual_points,0) + coalesce(sum(d.points),0))::numeric(12,2) as points,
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

grant insert (player_name,country,demon_name,description,video_path,video_url,level_source,played_from,played_to,progress_from,progress_to) on public.submissions to anon,authenticated;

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
  v_diff := case when p_difficulty in ('easy','medium','insane','extreme') then p_difficulty else 'extreme' end;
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
  select coalesce(sum(d.points), 0) into base_points
  from public.completions c
  join public.demons d on d.id = c.demon_id and d.is_active = true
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
revoke execute on function public.player_set_rank(uuid, integer) from public, anon;
grant execute on function public.demon_insert(text, text, integer, numeric, text, boolean, text, text, text, text) to authenticated;
grant execute on function public.player_set_rank(uuid, integer) to authenticated;

notify pgrst, 'reload schema';
