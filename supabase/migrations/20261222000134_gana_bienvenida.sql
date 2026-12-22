-- PlayPaga: «Primeros pasos». Tres pasos que ya dan monedas por sí mismos (abrir el primer cofre, superar un nivel
-- y jugar 3 minutos) y, al completarlos, un bono de bienvenida fijo que se cobra una sola vez por cuenta.
-- Todo se comprueba aquí con lo que ya registra el servidor: el móvil no puede adelantar ningún paso.

insert into public.settings (key, value, note) values
  ('gana_bienvenida', 50, 'Monedas del bono de bienvenida al completar los primeros pasos'),
  ('gana_bienvenida_minutos', 3, 'Minutos de juego real que pide el tercer paso de bienvenida')
on conflict (key) do nothing;

create table if not exists public.gana_bienvenida (
  user_id uuid primary key references auth.users (id) on delete cascade,
  cobrada_at timestamptz not null default now()
);
alter table public.gana_bienvenida enable row level security;

create or replace function public._gana_bienvenida_pasos(p_user uuid)
returns jsonb
language sql
stable
security definer
set search_path = public
as $$
  select jsonb_build_object(
    'cofre', exists (select 1 from public.gana_movimientos where user_id = p_user and tipo = 'diario' and estado <> 'anulado'),
    'nivel', exists (select 1 from public.gana_logros where user_id = p_user),
    'minutos', coalesce((select floor(sum(segundos) / 60.0) from public.gana_sesiones where user_id = p_user), 0)::int,
    'minutos_pide', public.setting('gana_bienvenida_minutos')::int,
    'premio', public.setting('gana_bienvenida')::int,
    'cobrada', exists (select 1 from public.gana_bienvenida where user_id = p_user));
$$;

create or replace function public.gana_bienvenida_estado()
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare v_yo uuid := auth.uid();
begin
  if v_yo is null then raise exception 'not_authenticated'; end if;
  return public._gana_bienvenida_pasos(v_yo);
end;
$$;

create or replace function public.gana_bienvenida_reclamar()
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_yo uuid := auth.uid();
  p jsonb;
  v_premio int;
begin
  if v_yo is null then raise exception 'not_authenticated'; end if;
  if public.gana_riesgo(v_yo) >= 2 then raise exception 'blocked'; end if;
  p := public._gana_bienvenida_pasos(v_yo);
  if (p ->> 'cobrada')::boolean then raise exception 'already_claimed'; end if;
  if not (p ->> 'cofre')::boolean or not (p ->> 'nivel')::boolean or (p ->> 'minutos')::int < (p ->> 'minutos_pide')::int then
    raise exception 'not_completed';
  end if;
  v_premio := (p ->> 'premio')::int;
  insert into public.gana_bienvenida (user_id) values (v_yo);
  perform public.gana_acreditar(v_yo, v_premio, 'mision', 'bienvenida', 'bienvenida-' || v_yo, 'Bono de bienvenida');
  return jsonb_build_object('monedas', v_premio);
exception when unique_violation then
  raise exception 'already_claimed';
end;
$$;

revoke all on function public._gana_bienvenida_pasos(uuid) from public, anon, authenticated;
revoke all on function public.gana_bienvenida_estado() from public, anon;
revoke all on function public.gana_bienvenida_reclamar() from public, anon;
grant execute on function public.gana_bienvenida_estado() to authenticated;
grant execute on function public.gana_bienvenida_reclamar() to authenticated;
