-- 107 los encargos que no salieron dejan de ensuciar «Mis creaciones» (7 dic 2026): la persona puede quitarlos de la
-- lista (ya estaban devueltos) y la app solo enseña los de los últimos 3 días. No se borran: siguen para las cuentas.
alter table public.jobs add column if not exists oculto boolean not null default false;

create or replace function public.ocultar_fallidos()
returns integer language plpgsql security definer set search_path = public as $$
declare n integer;
begin
  if auth.uid() is null then raise exception 'not_authenticated'; end if;
  update public.jobs set oculto = true where user_id = auth.uid() and status = 'failed' and not oculto;
  get diagnostics n = row_count;
  return n;
end;
$$;
revoke all on function public.ocultar_fallidos() from public, anon;
grant execute on function public.ocultar_fallidos() to authenticated;
