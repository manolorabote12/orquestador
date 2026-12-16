-- PlayPaga (16 dic, 2.ª parte): jugar y ganar por tiempo (tipo JustPlay), ofertas propias, misiones, niveles y
-- los proveedores de ofertas preconfigurados (inactivos hasta que Daniel ponga su clave).

alter table public.gana_movimientos drop constraint if exists gana_movimientos_tipo_check;
alter table public.gana_movimientos add constraint gana_movimientos_tipo_check check (tipo in ('oferta', 'encuesta', 'anuncio',
  'juego', 'diario', 'referido', 'retiro', 'retiro_devuelto', 'anulada', 'ajuste', 'mision', 'propia', 'nivel'));

insert into public.settings (key, value, note) values
  ('gana_juego_monedas_minuto', 1, 'Monedas por minuto jugado de verdad (lo pagan los anuncios entre partidas)'),
  ('gana_juego_minutos_dia', 60, 'Minutos de juego que pagan al día'),
  ('gana_juego_anuncio_cada', 180, 'Segundos de juego entre dos anuncios'),
  ('gana_nivel_plata', 10000, 'Monedas ganadas en total para Plata'),
  ('gana_nivel_oro', 50000, 'Monedas ganadas en total para Oro'),
  ('gana_nivel_diamante', 200000, 'Monedas ganadas en total para Diamante'),
  ('gana_nivel_bonus_plata', 5, 'Extra % en ofertas y encuestas en Plata'),
  ('gana_nivel_bonus_oro', 10, 'Extra % en Oro'),
  ('gana_nivel_bonus_diamante', 15, 'Extra % en Diamante')
on conflict (key) do nothing;

-- ============ Niveles ============

create or replace function public.gana_nivel(p_ganado bigint)
returns jsonb
language sql
stable
security definer
set search_path = public
as $$
  select case
    when p_ganado >= public.setting('gana_nivel_diamante') then jsonb_build_object('nivel', 'diamante', 'bonus', public.setting('gana_nivel_bonus_diamante'), 'siguiente', null, 'falta', 0)
    when p_ganado >= public.setting('gana_nivel_oro') then jsonb_build_object('nivel', 'oro', 'bonus', public.setting('gana_nivel_bonus_oro'), 'siguiente', 'diamante', 'falta', public.setting('gana_nivel_diamante') - p_ganado)
    when p_ganado >= public.setting('gana_nivel_plata') then jsonb_build_object('nivel', 'plata', 'bonus', public.setting('gana_nivel_bonus_plata'), 'siguiente', 'oro', 'falta', public.setting('gana_nivel_oro') - p_ganado)
    else jsonb_build_object('nivel', 'bronce', 'bonus', 0, 'siguiente', 'plata', 'falta', public.setting('gana_nivel_plata') - p_ganado)
  end
$$;

-- El extra del nivel en ofertas y encuestas: un movimiento aparte (se ve claro y se anula con la oferta).
create or replace function public.gana_extra_nivel()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_ganado bigint;
  v_bonus numeric;
  v_extra bigint;
begin
  if new.tipo not in ('oferta', 'encuesta') or new.monedas <= 0 then return null; end if;
  -- El disparador va antes de que gana_acreditar sume al saldo: «ganado» es lo de antes de esta oferta.
  select ganado into v_ganado from public.gana_saldos where user_id = new.user_id;
  v_bonus := (public.gana_nivel(coalesce(v_ganado, 0)) ->> 'bonus')::numeric;
  v_extra := floor(new.monedas * v_bonus / 100);
  if v_extra > 0 then
    perform public.gana_acreditar(new.user_id, v_extra, 'nivel', 'nivel', 'nivel-' || new.id,
      'Extra de tu nivel (+' || v_bonus::int || ' %)', null, new.estado = 'retenido');
  end if;
  return null;
end;
$$;
drop trigger if exists gana_extra_nivel on public.gana_movimientos;
create trigger gana_extra_nivel after insert on public.gana_movimientos for each row execute function public.gana_extra_nivel();

-- Al anular una oferta, también su extra de nivel.
create or replace function public.gana_anular_extra()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.estado = 'anulado' and old.estado <> 'anulado' and new.tipo in ('oferta', 'encuesta') then
    perform public.gana_anular('nivel', 'nivel-' || new.id);
  end if;
  return null;
end;
$$;
drop trigger if exists gana_anular_extra on public.gana_movimientos;
create trigger gana_anular_extra after update of estado on public.gana_movimientos for each row execute function public.gana_anular_extra();

-- ============ Jugar y ganar por tiempo ============

create table if not exists public.gana_sesiones (
  id bigserial primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  juego text not null,
  empezo timestamptz not null default now(),
  ultimo timestamptz not null default now(),
  segundos integer not null default 0,
  pagados integer not null default 0,
  cerrada boolean not null default false
);
create index if not exists gana_sesiones_user on public.gana_sesiones (user_id, empezo desc);
alter table public.gana_sesiones enable row level security;

create or replace function public.gana_jugar_empezar(p_juego text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_yo uuid := auth.uid();
  v_id bigint;
begin
  if v_yo is null then raise exception 'not_authenticated'; end if;
  if coalesce(length(p_juego), 0) not between 1 and 80 then raise exception 'bad_game'; end if;
  perform public.gana_saldo_de(v_yo);
  update public.gana_sesiones set cerrada = true where user_id = v_yo and not cerrada;
  insert into public.gana_sesiones (user_id, juego) values (v_yo, p_juego) returning id into v_id;
  return jsonb_build_object('sesion', v_id, 'anuncio_cada', public.setting('gana_juego_anuncio_cada'),
    'minutos_hoy', public.gana_minutos_hoy(v_yo), 'minutos_dia', public.setting('gana_juego_minutos_dia'));
end;
$$;

create or replace function public.gana_minutos_hoy(p_user uuid)
returns integer
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(sum(pagados), 0)::int from public.gana_sesiones where user_id = p_user and empezo >= current_date
$$;

-- Latido cada ~30 s con los toques de ese rato. Solo cuenta si el intervalo es razonable y hubo toques de verdad
-- (una partida en pausa o un móvil olvidado no ganan). Cada minuto completo paga, hasta el tope del día.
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
  if v_min > 0 then
    v_pagar := greatest(0, least(v_min, v_tope - v_hoy));
    update public.gana_sesiones set pagados = pagados + v_min where id = s.id;
    if v_pagar > 0 then
      perform public.gana_acreditar(v_yo, (v_pagar * public.setting('gana_juego_monedas_minuto'))::bigint, 'juego', 'juego',
        'ses-' || s.id || '-' || (s.pagados + v_min), 'Jugando a ' || left(s.juego, 60));
    end if;
  end if;
  return jsonb_build_object('contado', v_suma > 0, 'segundos', s.segundos, 'monedas', v_pagar * public.setting('gana_juego_monedas_minuto'),
    'minutos_hoy', public.gana_minutos_hoy(v_yo), 'minutos_dia', v_tope);
end;
$$;

-- ============ Ofertas propias ============

create table if not exists public.gana_propias (
  id text primary key,
  titulo text not null,
  descripcion text not null,
  monedas integer not null check (monedas > 0),
  imagen text,
  url text,
  -- auto_orquestador: se comprueba sola (juego creado en Orquestador con la misma cuenta); codigo: el usuario mete
  -- un código que le dan al completarla; manual: manda una prueba y Daniel la aprueba.
  verificacion text not null check (verificacion in ('auto_orquestador', 'codigo', 'manual')),
  codigo text,
  activa boolean not null default true,
  orden integer not null default 100
);
alter table public.gana_propias enable row level security;

create table if not exists public.gana_propias_hechas (
  id bigserial primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  oferta text not null references public.gana_propias (id) on delete cascade,
  estado text not null default 'pendiente' check (estado in ('pendiente', 'aprobada', 'rechazada')),
  prueba text,
  created_at timestamptz not null default now(),
  unique (user_id, oferta)
);
alter table public.gana_propias_hechas enable row level security;

insert into public.gana_propias (id, titulo, descripcion, monedas, imagen, url, verificacion, orden) values
  ('orq_primer_juego', 'Crea tu primer juego con IA', 'Instala Orquestador, entra con este mismo correo y crea tu primer juego. Se comprueba solo.',
   500, 'arte/jugar.webp', 'https://play.google.com/store/apps/details?id=app.orquestador', 'auto_orquestador', 10)
on conflict (id) do nothing;

create or replace function public.gana_propias_lista()
returns jsonb
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', p.id, 'titulo', p.titulo, 'descripcion', p.descripcion, 'monedas', p.monedas,
      'imagen', p.imagen, 'url', p.url, 'verificacion', p.verificacion, 'estado', h.estado) order by p.orden), '[]'::jsonb)
    from public.gana_propias p
    left join public.gana_propias_hechas h on h.oferta = p.id and h.user_id = auth.uid()
   where p.activa and auth.uid() is not null
$$;

create or replace function public.gana_propia_reclamar(p_oferta text, p_dato text default null)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_yo uuid := auth.uid();
  o public.gana_propias;
  v_ok boolean := false;
begin
  if v_yo is null then raise exception 'not_authenticated'; end if;
  select * into o from public.gana_propias where id = p_oferta and activa;
  if not found then raise exception 'not_found'; end if;
  if exists (select 1 from public.gana_propias_hechas where user_id = v_yo and oferta = o.id and estado <> 'rechazada') then raise exception 'already_done'; end if;
  if o.verificacion = 'auto_orquestador' then
    v_ok := exists (select 1 from public.projects where user_id = v_yo);
    if not v_ok then raise exception 'not_completed'; end if;
  elsif o.verificacion = 'codigo' then
    v_ok := o.codigo is not null and upper(trim(coalesce(p_dato, ''))) = upper(o.codigo);
    if not v_ok then raise exception 'bad_code'; end if;
  elsif coalesce(length(trim(p_dato)), 0) < 3 then
    raise exception 'missing_proof';
  end if;
  delete from public.gana_propias_hechas where user_id = v_yo and oferta = o.id and estado = 'rechazada';
  insert into public.gana_propias_hechas (user_id, oferta, estado, prueba)
  values (v_yo, o.id, case when v_ok then 'aprobada' else 'pendiente' end, left(p_dato, 500));
  if v_ok then perform public.gana_acreditar(v_yo, o.monedas, 'propia', 'propia', o.id || '-' || v_yo, o.titulo); end if;
  return jsonb_build_object('estado', case when v_ok then 'aprobada' else 'pendiente' end, 'monedas', case when v_ok then o.monedas else 0 end);
end;
$$;

-- Daniel aprueba o rechaza las manuales (workflow «Gana: retiros», acciones de ofertas propias).
create or replace function public.gana_propia_resolver(p_id bigint, p_aprobar boolean)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  h public.gana_propias_hechas;
  o public.gana_propias;
begin
  select * into h from public.gana_propias_hechas where id = p_id for update;
  if not found or h.estado <> 'pendiente' then raise exception 'not_pending'; end if;
  select * into o from public.gana_propias where id = h.oferta;
  update public.gana_propias_hechas set estado = case when p_aprobar then 'aprobada' else 'rechazada' end where id = p_id;
  if p_aprobar then perform public.gana_acreditar(h.user_id, o.monedas, 'propia', 'propia', o.id || '-' || h.user_id, o.titulo); end if;
  return jsonb_build_object('id', p_id, 'aprobada', p_aprobar);
end;
$$;

-- ============ Misiones (premio fijo, se dice antes) ============

create table if not exists public.gana_misiones (
  id text primary key,
  periodo text not null check (periodo in ('dia', 'semana')),
  medida text not null check (medida in ('anuncios', 'minutos', 'ofertas', 'cofre', 'monedas')),
  objetivo integer not null check (objetivo > 0),
  premio integer not null check (premio > 0),
  titulo text not null,
  activa boolean not null default true,
  orden integer not null default 100
);
alter table public.gana_misiones enable row level security;

insert into public.gana_misiones (id, periodo, medida, objetivo, premio, titulo, orden) values
  ('d_cofre', 'dia', 'cofre', 1, 5, 'Abre tu cofre del día', 1),
  ('d_anuncios', 'dia', 'anuncios', 5, 15, 'Mira 5 anuncios', 2),
  ('d_minutos', 'dia', 'minutos', 15, 15, 'Juega 15 minutos', 3),
  ('s_ofertas', 'semana', 'ofertas', 3, 150, 'Completa 3 ofertas o encuestas', 10),
  ('s_minutos', 'semana', 'minutos', 120, 80, 'Juega 2 horas esta semana', 11),
  ('s_monedas', 'semana', 'monedas', 5000, 200, 'Gana 5.000 monedas esta semana', 12)
on conflict (id) do nothing;

create table if not exists public.gana_misiones_hechas (
  user_id uuid not null references auth.users (id) on delete cascade,
  mision text not null references public.gana_misiones (id) on delete cascade,
  periodo date not null,
  primary key (user_id, mision, periodo)
);
alter table public.gana_misiones_hechas enable row level security;

create or replace function public.gana_mision_progreso(p_user uuid, m public.gana_misiones)
returns integer
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_desde timestamptz := case when m.periodo = 'dia' then current_date::timestamptz else date_trunc('week', now()) end;
begin
  return case m.medida
    when 'anuncios' then (select count(*) from public.gana_anuncios where user_id = p_user and created_at >= v_desde)
    when 'minutos' then (select coalesce(sum(pagados), 0) from public.gana_sesiones where user_id = p_user and empezo >= v_desde)
    when 'ofertas' then (select count(*) from public.gana_movimientos where user_id = p_user and tipo in ('oferta', 'encuesta')
                          and estado <> 'anulado' and created_at >= v_desde)
    when 'cofre' then (select count(*) from public.gana_movimientos where user_id = p_user and tipo = 'diario' and created_at >= v_desde)
    when 'monedas' then (select coalesce(sum(monedas), 0) from public.gana_movimientos where user_id = p_user and monedas > 0
                          and tipo not in ('retiro_devuelto', 'mision') and estado <> 'anulado' and created_at >= v_desde)
  end;
end;
$$;

create or replace function public.gana_misiones_lista()
returns jsonb
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', m.id, 'periodo', m.periodo, 'titulo', m.titulo, 'objetivo', m.objetivo, 'premio', m.premio,
      'progreso', least(public.gana_mision_progreso(auth.uid(), m), m.objetivo),
      'reclamada', exists (select 1 from public.gana_misiones_hechas h where h.user_id = auth.uid() and h.mision = m.id
        and h.periodo = case when m.periodo = 'dia' then current_date else date_trunc('week', now())::date end)) order by m.orden), '[]'::jsonb)
    from public.gana_misiones m where m.activa and auth.uid() is not null
$$;

create or replace function public.gana_mision_reclamar(p_mision text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_yo uuid := auth.uid();
  m public.gana_misiones;
  v_per date;
begin
  if v_yo is null then raise exception 'not_authenticated'; end if;
  select * into m from public.gana_misiones where id = p_mision and activa;
  if not found then raise exception 'not_found'; end if;
  v_per := case when m.periodo = 'dia' then current_date else date_trunc('week', now())::date end;
  if public.gana_mision_progreso(v_yo, m) < m.objetivo then raise exception 'not_completed'; end if;
  insert into public.gana_misiones_hechas (user_id, mision, periodo) values (v_yo, m.id, v_per);
  perform public.gana_acreditar(v_yo, m.premio, 'mision', 'mision', m.id || '-' || v_yo || '-' || v_per, 'Misión: ' || m.titulo);
  return jsonb_build_object('monedas', m.premio);
exception when unique_violation then
  raise exception 'already_claimed';
end;
$$;

-- ============ Proveedores preconfigurados (inactivos; ver PLAYPAGA-PROVEEDORES en el proyecto) ============
-- Todos usan el esquema «token»: la URL del aviso la escribimos nosotros con las macros de cada panel.

insert into public.gana_proveedores (id, nombre, tipo, esquema, activo, orden, params) values
  ('torox', 'Torox', 'ofertas', 'token', false, 10, '{"importe": "usd", "unidad": "usd", "pago_usd": "usd", "titulo": "oferta", "estado": "cb", "anulada": ["1", "true", "chargeback", "reversed"]}'),
  ('revu', 'RevU', 'ofertas', 'token', false, 20, '{"importe": "usd", "unidad": "usd", "pago_usd": "usd", "titulo": "oferta", "estado": "cb", "anulada": ["1", "true", "chargeback", "reversed"]}'),
  ('ayet', 'ayeT', 'ofertas', 'token', false, 30, '{"importe": "usd", "unidad": "usd", "pago_usd": "usd", "titulo": "oferta", "estado": "cb", "anulada": ["1"], "prefijo_anulacion": "r-"}'),
  ('adgem', 'AdGem', 'ofertas', 'token', false, 40, '{"importe": "usd", "unidad": "usd", "pago_usd": "usd", "titulo": "oferta", "estado": "cb", "anulada": ["1", "true", "chargeback", "reversed"]}'),
  ('bitlabs', 'BitLabs', 'encuestas', 'token', false, 50, '{"importe": "usd", "unidad": "usd", "pago_usd": "usd", "titulo": "oferta", "estado": "cb", "anulada": ["1", "true", "RECONCILIATION", "reconciliation"]}'),
  ('cpx', 'CPX Research', 'encuestas', 'token', false, 60, '{"importe": "usd", "unidad": "usd", "pago_usd": "usd", "titulo": "oferta", "estado": "cb", "anulada": ["2"]}')
on conflict (id) do nothing;

-- Permisos
revoke all on function public.gana_nivel(bigint) from public, anon;
grant execute on function public.gana_nivel(bigint) to authenticated;
revoke all on function public.gana_minutos_hoy(uuid) from public, anon, authenticated;
revoke all on function public.gana_mision_progreso(uuid, public.gana_misiones) from public, anon, authenticated;
revoke all on function public.gana_propia_resolver(bigint, boolean) from public, anon, authenticated;
grant execute on function public.gana_propia_resolver(bigint, boolean) to service_role;
revoke all on function public.gana_extra_nivel() from public, anon, authenticated;
revoke all on function public.gana_anular_extra() from public, anon, authenticated;
do $$
declare f text;
begin
  foreach f in array array['gana_jugar_empezar(text)', 'gana_jugar_latido(bigint, integer)', 'gana_propias_lista()',
      'gana_propia_reclamar(text, text)', 'gana_misiones_lista()', 'gana_mision_reclamar(text)'] loop
    execute format('revoke all on function public.%s from public, anon', f);
    execute format('grant execute on function public.%s to authenticated', f);
  end loop;
end;
$$;

-- El estado incluye el nivel.
create or replace function public.gana_estado_extra()
returns jsonb
language sql
stable
security definer
set search_path = public
as $$
  select jsonb_build_object(
    'nivel', public.gana_nivel(coalesce((select ganado from public.gana_saldos where user_id = auth.uid()), 0)),
    'minutos_hoy', public.gana_minutos_hoy(auth.uid()),
    'minutos_dia', public.setting('gana_juego_minutos_dia'),
    'monedas_minuto', public.setting('gana_juego_monedas_minuto'))
  where auth.uid() is not null
$$;
revoke all on function public.gana_estado_extra() from public, anon;
grant execute on function public.gana_estado_extra() to authenticated;
