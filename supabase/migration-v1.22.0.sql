create table if not exists public.ad_ranks(
  id text primary key, name text not null, color text not null, description text not null default '',
  priority int not null unique, tick_limit int not null default 380 check (tick_limit between 0 and 480));
insert into public.ad_ranks values
  ('free','FREE','#7a7a7a','',0,380),('pro','PRO','#3b82f6','',1,420),
  ('premium','PREMIUM','#e7b416','',2,480),('ultra','ULTRA','#a855f7','',3,480)
on conflict do nothing;
create table if not exists public.ad_codes(
  id uuid primary key default gen_random_uuid(), code text not null, rank_id text not null references public.ad_ranks(id),
  duration interval, max_uses bigint check (max_uses > 0), uses bigint not null default 0,
  redeem_until timestamptz, active boolean not null default true, created_at timestamptz not null default now());
create unique index if not exists ad_codes_active on public.ad_codes(code) where active;
create table if not exists public.ad_licenses(
  id uuid primary key default gen_random_uuid(), device_hash text not null, rank_id text not null references public.ad_ranks(id),
  code_id uuid references public.ad_codes(id) on delete set null, starts_at timestamptz not null default now(),
  expires_at timestamptz, status text not null default 'active' check (status in ('active','suspended','revoked')),
  unique(device_hash, code_id));
create table if not exists public.ad_attempts(ip text not null, at timestamptz not null default now());
create index if not exists ad_attempts_ip on public.ad_attempts(ip, at);
create table if not exists public.ad_log(id bigserial primary key, actor uuid, action text not null, data jsonb, at timestamptz not null default now());

alter table public.ad_ranks enable row level security;
alter table public.ad_codes enable row level security;
alter table public.ad_licenses enable row level security;
alter table public.ad_attempts enable row level security;
alter table public.ad_log enable row level security;
drop policy if exists ad_ranks_read on public.ad_ranks;
create policy ad_ranks_read on public.ad_ranks for select using (true);
drop policy if exists ad_ranks_owner on public.ad_ranks;
create policy ad_ranks_owner on public.ad_ranks for all using (public.is_owner()) with check (public.is_owner());
drop policy if exists ad_codes_owner on public.ad_codes;
create policy ad_codes_owner on public.ad_codes for all using (public.is_owner()) with check (public.is_owner());
drop policy if exists ad_licenses_owner on public.ad_licenses;
create policy ad_licenses_owner on public.ad_licenses for all using (public.is_owner()) with check (public.is_owner());
drop policy if exists ad_log_owner on public.ad_log;
create policy ad_log_owner on public.ad_log for select using (public.is_owner());

create or replace function public.ad_audit() returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into ad_log(actor, action, data) values (auth.uid(), tg_table_name || ':' || tg_op, to_jsonb(coalesce(new, old)));
  return coalesce(new, old);
end $$;
drop trigger if exists ad_codes_audit on public.ad_codes;
create trigger ad_codes_audit after insert or update or delete on public.ad_codes for each row execute function public.ad_audit();
drop trigger if exists ad_licenses_audit on public.ad_licenses;
create trigger ad_licenses_audit after insert or update or delete on public.ad_licenses for each row execute function public.ad_audit();

create or replace function public.ad_create_codes(p_rank text, p_amount int, p_unit text, p_uses bigint, p_count int, p_until timestamptz)
returns setof text language plpgsql security definer set search_path = public as $$
declare c text; made int := 0; tries int := 0;
begin
  if not public.is_owner() then raise exception 'forbidden'; end if;
  if p_unit not in ('seconds','minutes','hours','days','weeks','months','years','forever') then raise exception 'unit'; end if;
  if p_unit <> 'forever' and coalesce(p_amount, 0) <= 0 then raise exception 'amount'; end if;
  while made < p_count loop
    tries := tries + 1;
    if tries > p_count * 20 + 100 then raise exception 'no free codes'; end if;
    c := lpad(((('x' || substr(replace(gen_random_uuid()::text, '-', ''), 1, 7))::bit(28)::int) % 1000000)::text, 6, '0');
    begin
      insert into ad_codes(code, rank_id, duration, max_uses, redeem_until)
      values (c, p_rank, case when p_unit = 'forever' then null else (p_amount || ' ' || p_unit)::interval end, p_uses, p_until);
      made := made + 1; return next c;
    exception when unique_violation then null;
    end;
  end loop;
end $$;

create or replace function public.ad_status(p_token text)
returns json language sql security definer set search_path = public as $$
  select json_build_object('rank', r.id, 'name', r.name, 'color', r.color, 'description', r.description,
    'tick_limit', r.tick_limit, 'starts_at', l.starts_at, 'expires_at', l.expires_at, 'server_time', now())
  from ad_ranks r
  left join ad_licenses l on l.rank_id = r.id and l.status = 'active'
    and l.device_hash = encode(sha256(convert_to(p_token, 'utf8')), 'hex')
    and (l.expires_at is null or l.expires_at > now())
  where r.id = 'free' or l.id is not null
  order by r.priority desc, l.expires_at desc nulls first limit 1
$$;

create or replace function public.ad_redeem(p_token text, p_code text)
returns json language plpgsql security definer set search_path = public as $$
declare k ad_codes; h text; who text;
begin
  if length(coalesce(p_token, '')) < 32 then return json_build_object('error', 'invalid'); end if;
  h := encode(sha256(convert_to(p_token, 'utf8')), 'hex');
  who := coalesce(current_setting('request.headers', true)::json ->> 'cf-connecting-ip',
    split_part(current_setting('request.headers', true)::json ->> 'x-forwarded-for', ',', 1), h);
  perform pg_advisory_xact_lock(hashtext(who));
  if (select count(*) from ad_attempts where ip = who and at > now() - interval '10 minutes') >= 8
    or (select count(*) from ad_attempts where at > now() - interval '1 minute') >= 120 then
    return json_build_object('error', 'rate_limited');
  end if;
  select * into k from ad_codes where code = p_code order by active desc, created_at desc limit 1 for update;
  if k.id is null or not k.active or k.redeem_until <= now() or k.uses >= k.max_uses then
    insert into ad_attempts(ip) values (who);
    return json_build_object('error', case when k.id is null then 'invalid' when not k.active then 'disabled'
      when k.redeem_until <= now() then 'expired' else 'exhausted' end);
  end if;
  if exists(select 1 from ad_licenses where device_hash = h and code_id = k.id) then
    return json_build_object('error', 'already_used');
  end if;
  insert into ad_licenses(device_hash, rank_id, code_id, expires_at) values (h, k.rank_id, k.id, now() + k.duration);
  update ad_codes set uses = uses + 1 where id = k.id;
  return public.ad_status(p_token);
end $$;

revoke all on function public.ad_create_codes(text,int,text,bigint,int,timestamptz) from public, anon;
grant execute on function public.ad_create_codes(text,int,text,bigint,int,timestamptz) to authenticated;
grant execute on function public.ad_status(text), public.ad_redeem(text,text) to anon, authenticated;
