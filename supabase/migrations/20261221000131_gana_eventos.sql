-- PlayPaga: eventos de temporada (Navidad: niveles x2 y +50 % por minuto del 24 al 31 de diciembre).
-- Fechas y porcentajes en una tabla: se cambian sin sacar versión de la app.

create table if not exists public.gana_eventos (
  id text primary key,
  nombre text not null,
  texto text not null,
  desde timestamptz not null,
  hasta timestamptz not null,
  pct_minutos integer not null default 0 check (pct_minutos between 0 and 200),
  pct_niveles integer not null default 0 check (pct_niveles between 0 and 200),
  activo boolean not null default true,
  check (hasta > desde)
);
alter table public.gana_eventos enable row level security;
-- Sin políticas: solo se lee con las funciones de abajo.

insert into public.gana_eventos (id, nombre, texto, desde, hasta, pct_minutos, pct_niveles) values
  ('navidad-2026', 'Navidad', 'Premios de nivel x2 y +50 % por minuto jugado', '2026-12-24 00:00 Europe/Madrid', '2027-01-01 00:00 Europe/Madrid', 50, 100)
on conflict (id) do nothing;

/** El evento en marcha ahora mismo (si hay varios, el que más da). */
create or replace function public.gana_evento_actual()
returns public.gana_eventos
language sql
stable
security definer
set search_path = public
as $$
  select * from public.gana_eventos where activo and now() >= desde and now() < hasta
  order by pct_minutos + pct_niveles desc limit 1;
$$;

/** Para la app (también sin cuenta): el evento en marcha o el próximo en 7 días. */
create or replace function public.gana_evento()
returns jsonb
language sql
stable
security definer
set search_path = public
as $$
  select coalesce((select jsonb_build_object('id', id, 'nombre', nombre, 'texto', texto, 'desde', desde, 'hasta', hasta,
      'pct_minutos', pct_minutos, 'pct_niveles', pct_niveles, 'en_marcha', now() >= desde)
    from public.gana_eventos where activo and now() < hasta and desde < now() + interval '7 days'
    order by desde limit 1), 'null'::jsonb);
$$;
grant execute on function public.gana_evento() to anon, authenticated;

/** Multiplicador de los minutos: racha, x2 y evento (en %: 100 = normal). */
create or replace function public.gana_multiplicador(p_user uuid)
returns integer
language sql
stable
security definer
set search_path = public
as $$
  select ((100 + case when public.gana_racha(p_user) >= 7 then public.setting('gana_racha_7')
                      when public.gana_racha(p_user) >= 3 then public.setting('gana_racha_3') else 0 end)
          * case when exists (select 1 from public.gana_doble where user_id = p_user and hasta > now()) then 2 else 1 end
          * (100 + coalesce((public.gana_evento_actual()).pct_minutos, 0)) / 100)::int
$$;

create or replace function public.gana_logro(p_juego text, p_nivel integer)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_yo uuid := auth.uid();
  v_jugado integer;
  v_hoy integer;
  v_monedas integer;
  v_ev public.gana_eventos;
begin
  v_ev := public.gana_evento_actual();
  if v_yo is null then raise exception 'not_authenticated'; end if;
  if p_juego !~ '^pp-[a-z0-9-]{2,30}$' or p_nivel is null or p_nivel not between 1 and 100000 then raise exception 'bad_input'; end if;
  if exists (select 1 from public.gana_logros where user_id = v_yo and juego = p_juego and nivel = p_nivel) then
    return jsonb_build_object('monedas', 0, 'motivo', 'ya_cobrado');
  end if;
  -- Antitrampas: tiene que haber jugado de verdad (latidos con toques) en ese juego lo suficiente para tantos niveles
  select coalesce(sum(segundos), 0) into v_jugado from public.gana_sesiones where user_id = v_yo and juego = p_juego;
  if v_jugado < (select count(*) + 1 from public.gana_logros where user_id = v_yo and juego = p_juego) * public.setting('gana_logro_segundos') then
    return jsonb_build_object('monedas', 0, 'motivo', 'poco_tiempo');
  end if;
  select coalesce(sum(monedas), 0) into v_hoy from public.gana_logros where user_id = v_yo and created_at >= current_date;
  v_monedas := public.setting('gana_logro_monedas')::int + case when p_nivel % 10 = 0 then public.setting('gana_logro_diez')::int else 0 end;
  -- Evento de temporada: premio de nivel y tope diario se multiplican igual
  v_monedas := v_monedas * (100 + coalesce(v_ev.pct_niveles, 0)) / 100;
  v_monedas := least(v_monedas, greatest(0, public.setting('gana_logros_dia')::int * (100 + coalesce(v_ev.pct_niveles, 0)) / 100 - v_hoy));
  insert into public.gana_logros (user_id, juego, nivel, monedas) values (v_yo, p_juego, p_nivel, v_monedas);
  if v_monedas > 0 then
    perform public.gana_acreditar(v_yo, v_monedas::bigint, 'logro', 'juego', 'logro-' || p_juego || '-' || p_nivel,
      'Nivel ' || p_nivel || ' en ' || initcap(replace(substr(p_juego, 4), '-', ' ')));
  end if;
  return jsonb_build_object('monedas', v_monedas, 'motivo', case when v_monedas = 0 then 'tope_dia' else 'ok' end);
end;
$$;

create or replace function public.gana_jugar_info()
returns jsonb
language sql
stable
security definer
set search_path = public
as $$
  select jsonb_build_object('racha', public.gana_racha(auth.uid()), 'multiplicador', public.gana_multiplicador(auth.uid()),
    'doble_hasta', (select hasta from public.gana_doble where user_id = auth.uid() and hasta > now()),
    'hoy', (select coalesce(sum(monedas), 0) from public.gana_movimientos where user_id = auth.uid() and monedas > 0 and created_at >= current_date),
    'logros_hoy', (select coalesce(sum(monedas), 0) from public.gana_logros where user_id = auth.uid() and created_at >= current_date),
    'logros_dia', (public.setting('gana_logros_dia') * (100 + coalesce((public.gana_evento_actual()).pct_niveles, 0)) / 100)::int,
    'evento', public.gana_evento())
$$;

revoke all on function public.gana_evento_actual() from public, anon, authenticated;
revoke all on function public.gana_multiplicador(uuid) from public, anon, authenticated;
revoke all on function public.gana_logro(text, integer) from public, anon;
revoke all on function public.gana_jugar_info() from public, anon;
