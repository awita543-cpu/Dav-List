-- DAV List v1.13.0 · migración (alternativa a ejecutar el schema.sql completo)
-- Ejecuta esto en Supabase > SQL Editor ANTES de subir el código.

-- 1) Vídeos más grandes: el bucket acepta hasta 2 GB y más formatos de móvil.
insert into storage.buckets (id,name,public,file_size_limit,allowed_mime_types)
values ('dav-media','dav-media',false,2147483648,array['video/mp4','video/webm','video/quicktime','video/x-matroska','video/3gpp'])
on conflict (id) do update set public=false,file_size_limit=2147483648,allowed_mime_types=excluded.allowed_mime_types;


-- v1.13.0: el owner puede borrar registros antiguos de actividad
drop policy if exists "Owner delete audit" on public.audit_log;
create policy "Owner delete audit" on public.audit_log for delete to authenticated using (public.is_owner());
grant delete on public.audit_log to authenticated;

-- v1.13.0: los puestos de la lista unrated se normalizan (1, 2, 3...) según los puntos
with ranked as (
  select id, row_number() over (order by points desc, position asc, created_at asc) as rn
  from public.unrated_levels
)
update public.unrated_levels u set position = r.rn from ranked r where r.id = u.id and u.position <> r.rn;

notify pgrst, 'reload schema';
