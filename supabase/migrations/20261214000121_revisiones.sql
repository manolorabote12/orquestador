-- 121 (14 dic): capturas de revisión de una creación (flujo «Revisar creación»). Solo las escribe el flujo con la clave
-- de servicio y solo se leen desde el panel de Supabase / Claude: nunca se publican (el repositorio es público).
create table if not exists public.revisiones (
  id bigserial primary key,
  proyecto uuid not null,
  nombre text not null check (char_length(nombre) <= 80),
  jpg_b64 text not null check (char_length(jpg_b64) <= 2000000),
  notas text check (char_length(notas) <= 20000),
  creada timestamptz not null default now()
);
create index if not exists revisiones_proyecto on public.revisiones (proyecto, creada desc);
alter table public.revisiones enable row level security;
revoke all on public.revisiones from anon, authenticated;
