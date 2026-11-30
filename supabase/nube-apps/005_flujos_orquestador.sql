-- Automatizaciones de los creadores del Orquestador (30 nov): sus dueños son cuentas del Orquestador (otro proyecto),
-- asi que el flujo se identifica por el proyecto del Orquestador y el correo del creador, y lo gestiona solo el servidor
-- (funcion nube-flujos-admin con la clave interna). Cada flujo lleva sus propios creditos de IA y sus conexiones
-- (Telegram), que solo ve el servidor.
alter table public.nube_flujos alter column dueno drop not null;
alter table public.nube_flujos add column if not exists correo_dueno text;
alter table public.nube_flujos add column if not exists proyecto text unique;
alter table public.nube_flujos add column if not exists creditos_ia integer not null default 0 check (creditos_ia >= 0);
alter table public.nube_flujos add column if not exists conexiones jsonb not null default '{}'::jsonb;
revoke select on public.nube_flujos from authenticated;
grant select (id, dueno, app_id, nombre, definicion, activo, disparador, cron, zona, fallos_seguidos, ultima, creado) on public.nube_flujos to authenticated;

create or replace function public.nube_gastar_flujo_propio(p_flujo uuid, p_creditos integer)
returns integer language plpgsql security definer set search_path = public as $$
declare v integer;
begin
  update public.nube_flujos set creditos_ia = creditos_ia - p_creditos
   where id = p_flujo and creditos_ia >= p_creditos returning creditos_ia into v;
  if v is null then raise exception 'sin creditos de IA'; end if;
  return v;
end $$;
revoke execute on function public.nube_gastar_flujo_propio(uuid, integer) from public, anon, authenticated;
