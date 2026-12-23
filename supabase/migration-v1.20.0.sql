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
