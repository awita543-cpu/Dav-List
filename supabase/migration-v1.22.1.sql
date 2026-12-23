begin;
alter table public.ad_ranks enable row level security;
alter table public.ad_codes enable row level security;
alter table public.ad_licenses enable row level security;
alter table public.ad_attempts enable row level security;
alter table public.ad_log enable row level security;

revoke all on public.ad_ranks, public.ad_codes, public.ad_licenses, public.ad_attempts, public.ad_log from public, anon, authenticated;
revoke all on sequence public.ad_log_id_seq from public, anon, authenticated;

grant usage on schema public to anon, authenticated;
grant select on public.ad_ranks, public.ad_codes, public.ad_licenses, public.ad_log to authenticated;
grant update (name, color, description, tick_limit) on public.ad_ranks to authenticated;
grant update (active) on public.ad_codes to authenticated;
grant update (rank_id, status, expires_at) on public.ad_licenses to authenticated;

drop policy if exists ad_ranks_read on public.ad_ranks;

revoke all on function public.ad_audit() from public, anon, authenticated;
revoke all on function public.ad_create_codes(text,int,text,bigint,int,timestamptz) from public, anon;
grant execute on function public.ad_create_codes(text,int,text,bigint,int,timestamptz) to authenticated;
grant execute on function public.is_owner() to authenticated;
grant execute on function public.ad_status(text), public.ad_redeem(text,text) to anon, authenticated;

notify pgrst, 'reload schema';
commit;

select t as tabla,
  has_table_privilege('authenticated', 'public.' || t, 'select') as owner_puede_leer,
  has_table_privilege('anon', 'public.' || t, 'select') as anonimo_puede_leer,
  (select relrowsecurity from pg_class where oid = ('public.' || t)::regclass) as rls
from unnest(array['ad_ranks','ad_codes','ad_licenses','ad_log','ad_attempts']) as t;
