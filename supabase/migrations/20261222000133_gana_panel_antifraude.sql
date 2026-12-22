-- PlayPaga: panel de Daniel (cobros, reclamaciones, tramposos, cuentas) y antifraude básico.
-- Administradores por correo (tabla gana_admins); todas las funciones del panel lo comprueban.

create table if not exists public.gana_admins (email text primary key);
alter table public.gana_admins enable row level security;
-- Sin políticas: se añade a mano o desde el panel de Supabase: insert into gana_admins values ('tu@correo.com');

create or replace function public.gana_es_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$ select exists (select 1 from public.gana_admins where lower(email) = lower(coalesce(auth.jwt() ->> 'email', ''))) $$;
grant execute on function public.gana_es_admin() to authenticated;

create or replace function public._gana_solo_admin()
returns void
language plpgsql
stable
security definer
set search_path = public
as $$ begin if not public.gana_es_admin() then raise exception 'not_admin'; end if; end $$;
revoke all on function public._gana_solo_admin() from public, anon, authenticated;

-- ============ Antifraude: señales ============
create table if not exists public.gana_senales (
  id bigserial primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  tipo text not null check (tipo in ('emulador', 'automatizado', 'huella_compartida', 'muchas_cuentas_red', 'ritmo', 'manual')),
  detalle jsonb,
  dia date not null default current_date,
  created_at timestamptz not null default now()
);
create unique index if not exists gana_senales_dia on public.gana_senales (user_id, tipo, dia);
alter table public.gana_senales enable row level security;

/** Apunta una señal (como mucho una por tipo y día). */
create or replace function public._gana_senal(p_user uuid, p_tipo text, p_detalle jsonb default null)
returns void
language sql
security definer
set search_path = public
as $$ insert into public.gana_senales (user_id, tipo, detalle) values (p_user, p_tipo, p_detalle) on conflict do nothing $$;
revoke all on function public._gana_senal(uuid, text, jsonb) from public, anon, authenticated;

/** La app manda lo que sabe del móvil al entrar: emulador, navegador automatizado, modelo y sistema. */
create or replace function public.gana_senales_app(p jsonb)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare v_yo uuid := auth.uid();
begin
  if v_yo is null then raise exception 'not_authenticated'; end if;
  if coalesce((p ->> 'emulador')::boolean, false) then perform public._gana_senal(v_yo, 'emulador', p); end if;
  if coalesce((p ->> 'automatizado')::boolean, false) then perform public._gana_senal(v_yo, 'automatizado', p); end if;
end $$;
grant execute on function public.gana_senales_app(jsonb) to authenticated;

-- Al registrar el móvil: si ya era de otra cuenta, señal para las dos.
create or replace function public.gana_dispositivo(p_huella text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_yo uuid := auth.uid();
  v_otro uuid;
begin
  if v_yo is null then raise exception 'not_authenticated'; end if;
  if p_huella is null or length(p_huella) < 16 then raise exception 'bad_device'; end if;
  select user_id into v_otro from public.gana_dispositivos where huella = p_huella;
  if v_otro is null then
    insert into public.gana_dispositivos (huella, user_id) values (p_huella, v_yo);
    return jsonb_build_object('ok', true);
  end if;
  if v_otro <> v_yo then
    perform public._gana_senal(v_yo, 'huella_compartida', jsonb_build_object('con', v_otro));
    perform public._gana_senal(v_otro, 'huella_compartida', jsonb_build_object('con', v_yo));
  end if;
  return jsonb_build_object('ok', v_otro = v_yo, 'motivo', case when v_otro <> v_yo then 'otra_cuenta' end);
end;
$$;

/** Nivel de riesgo de una cuenta (0 limpia, 1 a revisar, 2 grave). */
create or replace function public.gana_riesgo(p_user uuid)
returns integer
language sql
stable
security definer
set search_path = public
as $$
  select case
    when exists (select 1 from public.gana_senales where user_id = p_user and tipo in ('emulador', 'automatizado', 'huella_compartida')) then 2
    when exists (select 1 from public.gana_senales where user_id = p_user) then 1
    else 0 end
$$;
revoke all on function public.gana_riesgo(uuid) from public, anon, authenticated;

-- ============ Panel ============
create or replace function public.gana_admin_resumen()
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  perform public._gana_solo_admin();
  return jsonb_build_object(
    'retiros_pendientes', (select count(*) from public.gana_retiros where estado in ('pendiente', 'aprobado')),
    'retiros_pendientes_cent', (select coalesce(sum(cent), 0) from public.gana_retiros where estado in ('pendiente', 'aprobado')),
    'pagado_mes_cent', (select coalesce(sum(cent), 0) from public.gana_retiros where estado = 'pagado' and cerrado_at >= date_trunc('month', now())),
    'reclamaciones_abiertas', (select count(*) from public.gana_reclamaciones where estado in ('abierta', 'enviada')),
    'sospechosos', (select count(distinct user_id) from public.gana_senales where created_at > now() - interval '30 days'),
    'usuarios', (select count(*) from public.gana_saldos),
    'activos_hoy', (select count(distinct user_id) from public.gana_movimientos where created_at >= current_date),
    'monedas_hoy', (select coalesce(sum(monedas), 0) from public.gana_movimientos where monedas > 0 and created_at >= current_date),
    -- Lo que pagan los proveedores de ofertas este mes (USD) frente a lo que se reparte en ofertas
    'ofertas_usd_mes', (select coalesce(sum(usd_proveedor), 0) from public.gana_movimientos where tipo in ('oferta', 'encuesta') and estado <> 'anulado' and created_at >= date_trunc('month', now())),
    'ofertas_monedas_mes', (select coalesce(sum(monedas), 0) from public.gana_movimientos where tipo in ('oferta', 'encuesta') and estado <> 'anulado' and created_at >= date_trunc('month', now())),
    'saldo_vivo', (select coalesce(sum(disponible + retenido), 0) from public.gana_saldos));
end $$;
grant execute on function public.gana_admin_resumen() to authenticated;

create or replace function public.gana_admin_retiros(p_todos boolean default false)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  perform public._gana_solo_admin();
  return coalesce((select jsonb_agg(x order by (x ->> 'created_at')) from (
    select jsonb_build_object('id', r.id, 'email', u.email, 'user_id', r.user_id, 'cent', r.cent, 'monedas', r.monedas, 'metodo', r.metodo, 'destino', r.destino,
      'marca', r.marca, 'estado', r.estado, 'nota', r.nota, 'created_at', r.created_at,
      'cuenta_dias', extract(day from now() - u.created_at)::int, 'riesgo', public.gana_riesgo(r.user_id),
      'senales', (select coalesce(jsonb_agg(distinct s.tipo), '[]'::jsonb) from public.gana_senales s where s.user_id = r.user_id),
      'ganado', (select ganado from public.gana_saldos where user_id = r.user_id),
      'retiros_pagados', (select count(*) from public.gana_retiros where user_id = r.user_id and estado = 'pagado'),
      'de_ofertas', (select coalesce(sum(monedas), 0) from public.gana_movimientos where user_id = r.user_id and tipo in ('oferta', 'encuesta') and estado <> 'anulado'),
      'de_juego', (select coalesce(sum(monedas), 0) from public.gana_movimientos where user_id = r.user_id and tipo in ('juego', 'diario', 'anuncio') and estado <> 'anulado')) as x
    from public.gana_retiros r join auth.users u on u.id = r.user_id
    where p_todos or r.estado in ('pendiente', 'aprobado')
    order by r.created_at limit 200) t), '[]'::jsonb);
end $$;
grant execute on function public.gana_admin_retiros(boolean) to authenticated;

/** Cerrar un cobro: pagado (con referencia), rechazado (devuelve monedas) o fraude (no devuelve y bloquea). */
create or replace function public.gana_admin_retiro(p_id bigint, p_accion text, p_ref text default null, p_nota text default null)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare r public.gana_retiros;
begin
  perform public._gana_solo_admin();
  if p_accion = 'fraude' then
    select * into r from public.gana_retiros where id = p_id for update;
    if not found then raise exception 'not_found'; end if;
    if r.estado in ('pagado', 'rechazado') then raise exception 'already_closed'; end if;
    update public.gana_retiros set estado = 'rechazado', nota = coalesce(p_nota, 'Incumple las reglas'), cerrado_at = now() where id = p_id;
    update public.gana_saldos set bloqueado = true, updated_at = now() where user_id = r.user_id;
    perform public._gana_senal(r.user_id, 'manual', jsonb_build_object('retiro', p_id, 'nota', p_nota));
    return jsonb_build_object('id', p_id, 'estado', 'rechazado', 'bloqueado', true);
  end if;
  if p_accion not in ('aprobado', 'pagado', 'rechazado') then raise exception 'bad_action'; end if;
  if p_accion = 'pagado' and coalesce(trim(p_ref), '') = '' then raise exception 'need_ref'; end if;
  return public.gana_cerrar_retiro(p_id, p_accion, p_ref, p_nota);
end $$;
grant execute on function public.gana_admin_retiro(bigint, text, text, text) to authenticated;

create or replace function public.gana_admin_reclamaciones()
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  perform public._gana_solo_admin();
  return coalesce((select jsonb_agg(jsonb_build_object('id', c.id, 'email', u.email, 'proveedor', c.proveedor, 'oferta', c.oferta, 'paso', c.paso, 'nota', c.nota,
      'estado', c.estado, 'created_at', c.created_at, 'riesgo', public.gana_riesgo(c.user_id)) order by c.created_at)
    from public.gana_reclamaciones c join auth.users u on u.id = c.user_id where c.estado in ('abierta', 'enviada')), '[]'::jsonb);
end $$;
grant execute on function public.gana_admin_reclamaciones() to authenticated;

/** Resolver una reclamación: enviada (al proveedor), pagada (con las monedas) o rechazada. */
create or replace function public.gana_admin_reclamacion(p_id bigint, p_estado text, p_monedas bigint default 0)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare c public.gana_reclamaciones;
begin
  perform public._gana_solo_admin();
  if p_estado not in ('enviada', 'pagada', 'rechazada') then raise exception 'bad_state'; end if;
  select * into c from public.gana_reclamaciones where id = p_id for update;
  if not found then raise exception 'not_found'; end if;
  if c.estado in ('pagada', 'rechazada') then raise exception 'already_closed'; end if;
  update public.gana_reclamaciones set estado = p_estado where id = p_id;
  if p_estado = 'pagada' then
    if p_monedas <= 0 then raise exception 'need_coins'; end if;
    perform public.gana_acreditar(c.user_id, p_monedas, 'ajuste', c.proveedor, 'reclamacion-' || p_id, 'Reclamación aceptada: ' || c.oferta);
  end if;
  return jsonb_build_object('id', p_id, 'estado', p_estado);
end $$;
grant execute on function public.gana_admin_reclamacion(bigint, text, bigint) to authenticated;

create or replace function public.gana_admin_sospechosos()
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  perform public._gana_solo_admin();
  return coalesce((select jsonb_agg(x order by (x ->> 'riesgo') desc, (x ->> 'ultima') desc) from (
    select jsonb_build_object('user_id', s.user_id, 'email', u.email, 'riesgo', public.gana_riesgo(s.user_id), 'tipos', jsonb_agg(distinct s.tipo),
      'ultima', max(s.created_at), 'bloqueado', coalesce(g.bloqueado, false), 'disponible', coalesce(g.disponible, 0)) as x
    from public.gana_senales s join auth.users u on u.id = s.user_id left join public.gana_saldos g on g.user_id = s.user_id
    where s.created_at > now() - interval '60 days'
    group by s.user_id, u.email, g.bloqueado, g.disponible limit 200) t), '[]'::jsonb);
end $$;
grant execute on function public.gana_admin_sospechosos() to authenticated;

create or replace function public.gana_admin_bloquear(p_user uuid, p_bloquear boolean, p_nota text default null)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
begin
  perform public._gana_solo_admin();
  perform public.gana_saldo_de(p_user);
  update public.gana_saldos set bloqueado = p_bloquear, updated_at = now() where user_id = p_user;
  if p_bloquear then perform public._gana_senal(p_user, 'manual', jsonb_build_object('nota', p_nota)); end if;
  return jsonb_build_object('user_id', p_user, 'bloqueado', p_bloquear);
end $$;
grant execute on function public.gana_admin_bloquear(uuid, boolean, text) to authenticated;
