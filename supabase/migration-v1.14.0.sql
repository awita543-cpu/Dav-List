-- =====================================================================
-- DAV List v1.14.0
--   · Límite de vídeo otra vez en 50 MB
--   · Mensajes privados entre usuarios (con foto/vídeo), visibles para el owner
--   · Mensajes y regalos del owner (texto, foto, vídeo y puntos)
--   · Silenciar usuarios del chat (solo owner)
-- Es seguro ejecutarlo varias veces.
-- =====================================================================

-- ---------- 1) Límite de vídeo: 50 MB ----------
insert into storage.buckets (id,name,public,file_size_limit,allowed_mime_types)
values ('dav-media','dav-media',false,52428800,array['video/mp4','video/webm','video/quicktime','video/x-matroska','video/3gpp'])
on conflict (id) do update set public=false,file_size_limit=52428800,allowed_mime_types=excluded.allowed_mime_types;

insert into public.site_settings (key, value, updated_at) values ('max_video_mb', '50', now())
on conflict (key) do update set value = '50', updated_at = now();

-- ---------- 2) Mensajes ----------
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

-- ---------- 3) Funciones ----------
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

-- ---------- 4) Archivos del chat (privados) ----------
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

notify pgrst, 'reload schema';
