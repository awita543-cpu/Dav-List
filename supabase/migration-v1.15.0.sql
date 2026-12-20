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
