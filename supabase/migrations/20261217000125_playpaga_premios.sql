-- PlayPaga (17 dic): que el usuario note que gana más, sin perder dinero.
--  1) Premios por nivel en los juegos propios (fijos, sin azar). Solo se pagan si de verdad has jugado ese tiempo
--     en ese juego (minutos de las sesiones con latido), para que no se pueda hacer trampa desde el móvil.
--  2) «Monedas x2» durante 15 minutos por ver un anuncio con premio (lo verifica AdMob, SSV): el anuncio paga más
--     de lo que damos.
--  3) Racha: jugar días seguidos sube lo que paga cada minuto (+10 % desde el día 3, +25 % desde el día 7).

alter table public.gana_movimientos drop constraint if exists gana_movimientos_tipo_check;
alter table public.gana_movimientos add constraint gana_movimientos_tipo_check check (tipo in ('oferta', 'encuesta', 'anuncio',
  'juego', 'diario', 'referido', 'retiro', 'retiro_devuelto', 'anulada', 'ajuste', 'mision', 'propia', 'nivel', 'logro'));

insert into public.settings (key, value, note) values
  ('gana_logro_monedas', 3, 'Monedas por cada nivel superado en un juego propio'),
  ('gana_logro_diez', 30, 'Monedas extra cada 10 niveles'),
  ('gana_logros_dia', 150, 'Tope de monedas al día por niveles superados'),
  ('gana_logro_segundos', 25, 'Segundos de juego real que tiene que haber por cada nivel que se cobra'),
  ('gana_doble_minutos', 15, 'Minutos de monedas x2 por ver un anuncio'),
  ('gana_racha_3', 10, 'Extra % por minuto con 3 días seguidos jugando'),
  ('gana_racha_7', 25, 'Extra % por minuto con 7 días seguidos jugando')
on conflict (key) do nothing;

create table if not exists public.gana_logros (
  user_id uuid not null references auth.users (id) on delete cascade,
  juego text not null,
  nivel integer not null,
  monedas integer not null,
  created_at timestamptz not null default now(),
  primary key (user_id, juego, nivel)
);
alter table public.gana_logros enable row level security;
create index if not exists gana_logros_dia on public.gana_logros (user_id, created_at);

-- Decimales que sobran al pagar con multiplicador (1,1 monedas por minuto → se acumulan y no se pierden)
alter table public.gana_sesiones add column if not exists resto numeric not null default 0;

create table if not exists public.gana_doble (
  user_id uuid primary key references auth.users (id) on delete cascade,
  hasta timestamptz not null
);
alter table public.gana_doble enable row level security;

-- ============ Racha ============

/** Días seguidos (hasta hoy o ayer) en los que se cobró algún minuto de juego. */
create or replace function public.gana_racha(p_user uuid)
returns integer
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_dia date;
  v_racha integer := 0;
  v_esperado date := current_date;
begin
  for v_dia in select distinct empezo::date from public.gana_sesiones
     where user_id = p_user and pagados > 0 and empezo > current_date - 60 order by 1 desc loop
    if v_racha = 0 and v_dia = current_date - 1 then v_esperado := current_date - 1; end if; -- aún no ha jugado hoy
    exit when v_dia <> v_esperado;
    v_racha := v_racha + 1;
    v_esperado := v_esperado - 1;
  end loop;
  return v_racha;
end;
$$;

/** Multiplicador de los minutos jugados: racha y x2 juntos (en %: 100 = normal). */
create or replace function public.gana_multiplicador(p_user uuid)
returns integer
language sql
stable
security definer
set search_path = public
as $$
  select ((100 + case when public.gana_racha(p_user) >= 7 then public.setting('gana_racha_7')
                      when public.gana_racha(p_user) >= 3 then public.setting('gana_racha_3') else 0 end)
          * case when exists (select 1 from public.gana_doble where user_id = p_user and hasta > now()) then 2 else 1 end)::int
$$;

-- ============ Latido (sustituye al de la migración 124: ahora aplica el multiplicador) ============

create or replace function public.gana_jugar_latido(p_sesion bigint, p_toques integer)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_yo uuid := auth.uid();
  s public.gana_sesiones;
  v_hueco numeric;
  v_suma integer := 0;
  v_min integer;
  v_hoy integer;
  v_tope integer := public.setting('gana_juego_minutos_dia')::int;
  v_pagar integer := 0;
  v_mult integer;
  v_monedas bigint := 0;
  v_total numeric;
begin
  if v_yo is null then raise exception 'not_authenticated'; end if;
  select * into s from public.gana_sesiones where id = p_sesion and user_id = v_yo for update;
  if not found or s.cerrada then raise exception 'no_session'; end if;
  v_hueco := extract(epoch from now() - s.ultimo);
  if v_hueco >= 20 and v_hueco <= 120 and coalesce(p_toques, 0) >= 3 then
    v_suma := least(v_hueco, 60)::int;
  end if;
  update public.gana_sesiones set ultimo = now(), segundos = segundos + v_suma where id = s.id returning * into s;
  v_min := s.segundos / 60 - s.pagados;
  v_hoy := public.gana_minutos_hoy(v_yo);
  v_mult := public.gana_multiplicador(v_yo);
  if v_min > 0 then
    v_pagar := greatest(0, least(v_min, v_tope - v_hoy));
    update public.gana_sesiones set pagados = pagados + v_min where id = s.id;
    if v_pagar > 0 then
      v_total := v_pagar * public.setting('gana_juego_monedas_minuto') * v_mult / 100.0 + s.resto;
      v_monedas := floor(v_total);
      update public.gana_sesiones set resto = v_total - v_monedas where id = s.id;
    end if;
    if v_monedas > 0 then
      perform public.gana_acreditar(v_yo, v_monedas, 'juego', 'juego',
        'ses-' || s.id || '-' || (s.pagados + v_min), 'Jugando a ' || left(s.juego, 60) || case when v_mult > 100 then ' (x' || (v_mult / 100.0)::text || ')' else '' end);
    end if;
  end if;
  return jsonb_build_object('contado', v_suma > 0, 'segundos', s.segundos, 'monedas', v_monedas,
    'minutos_hoy', public.gana_minutos_hoy(v_yo), 'minutos_dia', v_tope, 'multiplicador', v_mult,
    'racha', public.gana_racha(v_yo), 'doble_hasta', (select hasta from public.gana_doble where user_id = v_yo and hasta > now()),
    'hoy', (select coalesce(sum(monedas), 0) from public.gana_movimientos where user_id = v_yo and monedas > 0 and created_at >= current_date));
end;
$$;

-- ============ Premios por nivel ============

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
begin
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
  v_monedas := least(v_monedas, greatest(0, public.setting('gana_logros_dia')::int - v_hoy));
  insert into public.gana_logros (user_id, juego, nivel, monedas) values (v_yo, p_juego, p_nivel, v_monedas);
  if v_monedas > 0 then
    perform public.gana_acreditar(v_yo, v_monedas::bigint, 'logro', 'juego', 'logro-' || p_juego || '-' || p_nivel,
      'Nivel ' || p_nivel || ' en ' || initcap(replace(substr(p_juego, 4), '-', ' ')));
  end if;
  return jsonb_build_object('monedas', v_monedas, 'motivo', case when v_monedas = 0 then 'tope_dia' else 'ok' end);
end;
$$;

-- ============ Monedas x2 por anuncio (lo llama gana-anuncio con la verificación de AdMob) ============

create or replace function public.gana_anuncio_doble(p_user uuid, p_transaccion text)
returns timestamptz
language plpgsql
security definer
set search_path = public
as $$
declare
  v_hoy integer;
  v_hasta timestamptz;
begin
  if exists (select 1 from public.gana_anuncios where transaccion = p_transaccion) then
    return (select hasta from public.gana_doble where user_id = p_user);
  end if;
  select count(*) into v_hoy from public.gana_anuncios where user_id = p_user and created_at > now() - interval '1 day';
  insert into public.gana_anuncios (user_id, transaccion) values (p_user, p_transaccion);
  if v_hoy >= public.setting('gana_anuncios_dia') then return null; end if;
  -- Si ya tenía x2, se suma al tiempo que le quedaba
  insert into public.gana_doble (user_id, hasta) values (p_user, now() + make_interval(mins => public.setting('gana_doble_minutos')::int))
  on conflict (user_id) do update set hasta = greatest(gana_doble.hasta, now()) + make_interval(mins => public.setting('gana_doble_minutos')::int)
  returning hasta into v_hasta;
  return v_hasta;
end;
$$;

/** Lo que enseña el jugador: racha, x2, multiplicador y lo ganado hoy. */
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
    'logros_dia', public.setting('gana_logros_dia'))
$$;

revoke all on function public.gana_racha(uuid) from public, anon, authenticated;
revoke all on function public.gana_multiplicador(uuid) from public, anon, authenticated;
revoke all on function public.gana_anuncio_doble(uuid, text) from public, anon, authenticated;
grant execute on function public.gana_anuncio_doble(uuid, text) to service_role;
revoke all on function public.gana_logro(text, integer) from public, anon;
revoke all on function public.gana_jugar_info() from public, anon;
grant execute on function public.gana_logro(text, integer) to authenticated;
grant execute on function public.gana_jugar_info() to authenticated;
revoke all on function public.gana_jugar_latido(bigint, integer) from public, anon;
grant execute on function public.gana_jugar_latido(bigint, integer) to authenticated;
