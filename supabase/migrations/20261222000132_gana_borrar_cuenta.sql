-- PlayPaga: borrar la cuenta (Google Play lo exige). No se puede con un cobro pendiente o aprobado sin pagar,
-- y los cobros hechos se archivan sin datos personales (contabilidad y antifraude) antes de borrarse en cascada.

create table if not exists public.gana_retiros_archivo (
  id bigint primary key,
  usuario_hash text not null,            -- huella del usuario (no reversible), para detectar abusos sin guardar quién era
  cent integer not null,
  metodo text not null,
  estado text not null,
  pago_ref text,
  created_at timestamptz not null,
  cerrado_at timestamptz,
  archivado_at timestamptz not null default now()
);
alter table public.gana_retiros_archivo enable row level security;
-- Sin políticas: solo el servidor.

create or replace function public._gana_archivar_retiro()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.gana_retiros_archivo (id, usuario_hash, cent, metodo, estado, pago_ref, created_at, cerrado_at)
  values (old.id, encode(sha256(convert_to(old.user_id::text || 'playpaga', 'UTF8')), 'hex'), old.cent, old.metodo, old.estado, old.pago_ref, old.created_at, old.cerrado_at)
  on conflict (id) do nothing;
  return old;
end $$;
drop trigger if exists gana_archivar_retiro on public.gana_retiros;
create trigger gana_archivar_retiro before delete on public.gana_retiros for each row execute function public._gana_archivar_retiro();

/** Lo llama la función de borrar cuenta antes de borrar: falla si hay un cobro en curso. */
create or replace function public.gana_puede_borrar(p_user uuid)
returns void
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  if exists (select 1 from public.gana_retiros where user_id = p_user and estado in ('pendiente', 'aprobado')) then
    raise exception 'retiro_pendiente';
  end if;
end $$;
revoke all on function public.gana_puede_borrar(uuid) from public, anon, authenticated;
