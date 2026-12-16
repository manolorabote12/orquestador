-- «Orquestador Gana» (16 dic): la app para ganar dinero (JustPlay + Freecash). Comparte cuentas con Orquestador.
-- Monedas con ratio fijo y visible (1.000 = 1 €). Solo el servidor escribe el libro; la app solo lee y pide.

insert into public.settings (key, value, note) values
  ('gana_monedas_por_euro', 1000, 'Ratio fijo y visible de la app Gana'),
  ('gana_retiro_minimo', 5000, 'Monedas minimas para retirar (5 €)'),
  ('gana_reparto_ofertas_pct', 60, 'Parte de lo que paga el proveedor de ofertas que va al usuario'),
  ('gana_anuncio_monedas', 8, 'Monedas por anuncio con premio visto entero'),
  ('gana_anuncios_dia', 30, 'Tope de anuncios con premio por usuario y dia'),
  ('gana_diario_base', 10, 'Monedas de la racha diaria (dia 1)'),
  ('gana_diario_max', 50, 'Tope de monedas de la racha diaria'),
  ('gana_referido_pct', 10, 'Parte de lo que gana el invitado en ofertas que se lleva quien invita'),
  ('gana_referido_dias', 30, 'Dias que dura la comision por invitado'),
  ('gana_retener_desde', 1000, 'Ofertas de este valor o mas quedan retenidas'),
  ('gana_retener_dias', 3, 'Dias de retencion de las ofertas grandes'),
  ('gana_cuenta_dias_retiro', 3, 'Antiguedad minima de la cuenta para el primer retiro'),
  ('gana_retiros_activos', 0, '1 cuando Daniel este dado de alta para pagar a terceros')
on conflict (key) do nothing;

-- ============ Tablas ============

create table if not exists public.gana_saldos (
  user_id uuid primary key references auth.users (id) on delete cascade,
  disponible bigint not null default 0 check (disponible >= 0),
  retenido bigint not null default 0 check (retenido >= 0),
  ganado bigint not null default 0,
  racha integer not null default 0,
  ultimo_diario date,
  codigo text unique,
  invitado_por uuid references auth.users (id) on delete set null,
  invitado_en timestamptz,
  bloqueado boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.gana_saldos enable row level security;
drop policy if exists gana_saldos_mio on public.gana_saldos;
create policy gana_saldos_mio on public.gana_saldos for select to authenticated using (user_id = auth.uid());
grant select (user_id, disponible, retenido, ganado, racha, ultimo_diario, codigo, bloqueado) on public.gana_saldos to authenticated;

create table if not exists public.gana_movimientos (
  id bigserial primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  monedas bigint not null,
  tipo text not null check (tipo in ('oferta', 'encuesta', 'anuncio', 'juego', 'diario', 'referido', 'retiro',
    'retiro_devuelto', 'anulada', 'ajuste')),
  estado text not null default 'hecho' check (estado in ('hecho', 'retenido', 'anulado')),
  libera_en timestamptz,
  proveedor text,
  ref_externa text,
  titulo text,
  usd_proveedor numeric,
  created_at timestamptz not null default now()
);
create unique index if not exists gana_mov_ref on public.gana_movimientos (proveedor, ref_externa) where ref_externa is not null;
create index if not exists gana_mov_user on public.gana_movimientos (user_id, created_at desc);
create index if not exists gana_mov_retenidos on public.gana_movimientos (libera_en) where estado = 'retenido';
alter table public.gana_movimientos enable row level security;
drop policy if exists gana_mov_mio on public.gana_movimientos;
create policy gana_mov_mio on public.gana_movimientos for select to authenticated using (user_id = auth.uid());
grant select (id, monedas, tipo, estado, libera_en, proveedor, titulo, created_at) on public.gana_movimientos to authenticated;

create table if not exists public.gana_retiros (
  id bigserial primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  monedas bigint not null check (monedas > 0),
  cent integer not null check (cent > 0),
  metodo text not null check (metodo in ('paypal', 'banco', 'tarjeta')),
  destino text not null,
  marca text,
  estado text not null default 'pendiente' check (estado in ('pendiente', 'aprobado', 'pagado', 'rechazado')),
  pago_ref text,
  nota text,
  created_at timestamptz not null default now(),
  cerrado_at timestamptz
);
create index if not exists gana_retiros_estado on public.gana_retiros (estado, created_at);
alter table public.gana_retiros enable row level security;
drop policy if exists gana_retiros_mio on public.gana_retiros;
create policy gana_retiros_mio on public.gana_retiros for select to authenticated using (user_id = auth.uid());
grant select (id, monedas, cent, metodo, marca, estado, nota, created_at, cerrado_at) on public.gana_retiros to authenticated;

-- Proveedores de ofertas: el secreto nunca sale a la app (sin políticas = nadie salvo el servidor).
create table if not exists public.gana_proveedores (
  id text primary key,
  nombre text not null,
  tipo text not null default 'ofertas' check (tipo in ('ofertas', 'encuestas')),
  esquema text not null,
  secreto text,
  url_muro text,
  reparto_pct integer,
  activo boolean not null default false,
  orden integer not null default 100,
  -- Cómo lee el aviso de cada proveedor: nombres de parámetros, importe en monedas o en dólares, valor de anulación.
  params jsonb not null default '{}'::jsonb,
  ips text[]
);
alter table public.gana_proveedores enable row level security;

create table if not exists public.gana_dispositivos (
  huella text primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  created_at timestamptz not null default now()
);
alter table public.gana_dispositivos enable row level security;

create table if not exists public.gana_anuncios (
  id bigserial primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  transaccion text not null unique,
  project_id uuid,
  created_at timestamptz not null default now()
);
create index if not exists gana_anuncios_dia on public.gana_anuncios (user_id, created_at desc);
alter table public.gana_anuncios enable row level security;

-- ============ Funciones internas (solo servidor) ============

create or replace function public.gana_saldo_de(p_user uuid)
returns public.gana_saldos
language plpgsql
security definer
set search_path = public
as $$
declare
  v public.gana_saldos;
begin
  select * into v from public.gana_saldos where user_id = p_user for update;
  if not found then
    insert into public.gana_saldos (user_id, codigo)
    values (p_user, upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 7)))
    on conflict (user_id) do nothing;
    select * into v from public.gana_saldos where user_id = p_user for update;
  end if;
  return v;
end;
$$;

-- Acreditar (idempotente por proveedor + referencia). Devuelve el id del movimiento, o null si ya estaba.
create or replace function public.gana_acreditar(p_user uuid, p_monedas bigint, p_tipo text, p_proveedor text default null,
  p_ref text default null, p_titulo text default null, p_usd numeric default null, p_retener boolean default null)
returns bigint
language plpgsql
security definer
set search_path = public
as $$
declare
  v_id bigint;
  v_saldo public.gana_saldos;
  v_retener boolean;
  v_com bigint;
begin
  if p_monedas is null or p_monedas <= 0 then raise exception 'bad_amount'; end if;
  if p_ref is not null and exists (select 1 from public.gana_movimientos where proveedor = p_proveedor and ref_externa = p_ref) then
    return null;
  end if;
  v_saldo := public.gana_saldo_de(p_user);
  if v_saldo.bloqueado then raise exception 'blocked'; end if;
  v_retener := coalesce(p_retener, p_tipo in ('oferta', 'encuesta') and p_monedas >= public.setting('gana_retener_desde'));
  insert into public.gana_movimientos (user_id, monedas, tipo, estado, libera_en, proveedor, ref_externa, titulo, usd_proveedor)
  values (p_user, p_monedas, p_tipo, case when v_retener then 'retenido' else 'hecho' end,
    case when v_retener then now() + make_interval(days => public.setting('gana_retener_dias')::int) end,
    p_proveedor, p_ref, left(p_titulo, 120), p_usd)
  returning id into v_id;
  update public.gana_saldos set
    disponible = disponible + case when v_retener then 0 else p_monedas end,
    retenido = retenido + case when v_retener then p_monedas else 0 end,
    ganado = ganado + p_monedas, updated_at = now()
  where user_id = p_user;
  -- Comisión de quien le invitó (solo ofertas y encuestas, durante los primeros días): sale de nuestro margen.
  if p_tipo in ('oferta', 'encuesta') and v_saldo.invitado_por is not null
     and v_saldo.invitado_en > now() - make_interval(days => public.setting('gana_referido_dias')::int) then
    v_com := (p_monedas * public.setting('gana_referido_pct') / 100)::bigint;
    if v_com > 0 then
      perform public.gana_acreditar(v_saldo.invitado_por, v_com, 'referido', 'referido', 'ref-' || v_id, 'Tu invitado completó una oferta', null, v_retener);
    end if;
  end if;
  return v_id;
end;
$$;

-- Anular (chargeback del proveedor). Si ya se gastó, el saldo puede quedarse corto: se bloquea la cuenta para revisarla.
create or replace function public.gana_anular(p_proveedor text, p_ref text)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  m public.gana_movimientos;
  v_disp bigint;
begin
  select * into m from public.gana_movimientos where proveedor = p_proveedor and ref_externa = p_ref for update;
  if not found or m.estado = 'anulado' then return false; end if;
  perform public.gana_saldo_de(m.user_id);
  if m.estado = 'retenido' then
    update public.gana_saldos set retenido = greatest(retenido - m.monedas, 0), ganado = ganado - m.monedas, updated_at = now()
     where user_id = m.user_id;
  else
    select disponible into v_disp from public.gana_saldos where user_id = m.user_id;
    update public.gana_saldos set disponible = greatest(disponible - m.monedas, 0), ganado = ganado - m.monedas,
      bloqueado = bloqueado or v_disp < m.monedas, updated_at = now()
     where user_id = m.user_id;
  end if;
  update public.gana_movimientos set estado = 'anulado' where id = m.id;
  insert into public.gana_movimientos (user_id, monedas, tipo, proveedor, titulo)
  values (m.user_id, -m.monedas, 'anulada', p_proveedor, 'El proveedor anuló: ' || coalesce(m.titulo, 'oferta'));
  -- La comisión del invitador asociada también se anula.
  perform public.gana_anular('referido', 'ref-' || m.id);
  return true;
end;
$$;

-- Pasar a disponible lo retenido que ya cumplió (lo llama el reloj cada hora).
create or replace function public.gana_liberar()
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  r record;
  n integer := 0;
begin
  for r in select * from public.gana_movimientos where estado = 'retenido' and libera_en <= now() for update skip locked loop
    update public.gana_movimientos set estado = 'hecho' where id = r.id;
    update public.gana_saldos set retenido = greatest(retenido - r.monedas, 0), disponible = disponible + r.monedas, updated_at = now()
     where user_id = r.user_id;
    n := n + 1;
  end loop;
  return n;
end;
$$;

-- Anuncio con premio verificado por AdMob (SSV): monedas fijas con tope diario. Idempotente por transacción.
create or replace function public.gana_anuncio_visto(p_user uuid, p_transaccion text, p_project uuid default null)
returns bigint
language plpgsql
security definer
set search_path = public
as $$
declare
  v_hoy integer;
begin
  if exists (select 1 from public.gana_anuncios where transaccion = p_transaccion) then return 0; end if;
  select count(*) into v_hoy from public.gana_anuncios where user_id = p_user and created_at > now() - interval '1 day';
  insert into public.gana_anuncios (user_id, transaccion, project_id) values (p_user, p_transaccion, p_project);
  if v_hoy >= public.setting('gana_anuncios_dia') then return 0; end if;
  perform public.gana_acreditar(p_user, public.setting('gana_anuncio_monedas')::bigint, 'anuncio', 'admob', p_transaccion, 'Anuncio visto');
  return public.setting('gana_anuncio_monedas')::bigint;
end;
$$;

-- Cerrar un retiro (Daniel, desde GitHub Actions o el panel): pagado o rechazado (devuelve las monedas).
create or replace function public.gana_cerrar_retiro(p_id bigint, p_estado text, p_ref text default null, p_nota text default null)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  r public.gana_retiros;
begin
  if p_estado not in ('aprobado', 'pagado', 'rechazado') then raise exception 'bad_state'; end if;
  select * into r from public.gana_retiros where id = p_id for update;
  if not found then raise exception 'not_found'; end if;
  if r.estado in ('pagado', 'rechazado') then raise exception 'already_closed'; end if;
  update public.gana_retiros set estado = p_estado, pago_ref = coalesce(p_ref, pago_ref), nota = coalesce(p_nota, nota),
    cerrado_at = case when p_estado in ('pagado', 'rechazado') then now() end
   where id = p_id;
  if p_estado = 'rechazado' then
    perform public.gana_saldo_de(r.user_id);
    update public.gana_saldos set disponible = disponible + r.monedas, updated_at = now() where user_id = r.user_id;
    insert into public.gana_movimientos (user_id, monedas, tipo, titulo)
    values (r.user_id, r.monedas, 'retiro_devuelto', 'Retiro rechazado: ' || coalesce(p_nota, 'revisa tus datos'));
  end if;
  return jsonb_build_object('id', p_id, 'estado', p_estado);
end;
$$;

revoke all on function public.gana_saldo_de(uuid) from public, anon, authenticated;
revoke all on function public.gana_acreditar(uuid, bigint, text, text, text, text, numeric, boolean) from public, anon, authenticated;
revoke all on function public.gana_anular(text, text) from public, anon, authenticated;
revoke all on function public.gana_liberar() from public, anon, authenticated;
revoke all on function public.gana_anuncio_visto(uuid, text, uuid) from public, anon, authenticated;
revoke all on function public.gana_cerrar_retiro(bigint, text, text, text) from public, anon, authenticated;
grant execute on function public.gana_acreditar(uuid, bigint, text, text, text, text, numeric, boolean) to service_role;
grant execute on function public.gana_anular(text, text) to service_role;
grant execute on function public.gana_liberar() to service_role;
grant execute on function public.gana_anuncio_visto(uuid, text, uuid) to service_role;
grant execute on function public.gana_cerrar_retiro(bigint, text, text, text) to service_role;

-- ============ Lo que llama la app ============

-- Estado completo de la pantalla de inicio.
create or replace function public.gana_estado()
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_yo uuid := auth.uid();
  v public.gana_saldos;
begin
  if v_yo is null then raise exception 'not_authenticated'; end if;
  v := public.gana_saldo_de(v_yo);
  return jsonb_build_object(
    'disponible', v.disponible, 'retenido', v.retenido, 'ganado', v.ganado,
    'racha', case when v.ultimo_diario >= current_date - 1 then v.racha else 0 end,
    'diario_hecho', v.ultimo_diario = current_date,
    'diario_hoy', least(public.setting('gana_diario_base') * (case when v.ultimo_diario = current_date - 1 then v.racha + 1 else 1 end),
                        public.setting('gana_diario_max')),
    'codigo', v.codigo, 'invitado', v.invitado_por is not null,
    'invitados', (select count(*) from public.gana_saldos where invitado_por = v_yo),
    'anuncios_hoy', (select count(*) from public.gana_anuncios where user_id = v_yo and created_at > now() - interval '1 day'),
    'anuncios_dia', public.setting('gana_anuncios_dia'),
    'anuncio_monedas', public.setting('gana_anuncio_monedas'),
    'monedas_por_euro', public.setting('gana_monedas_por_euro'),
    'retiro_minimo', public.setting('gana_retiro_minimo'),
    'retiros_activos', public.setting('gana_retiros_activos') = 1,
    'bloqueado', v.bloqueado,
    'proveedores', coalesce((select jsonb_agg(jsonb_build_object('id', id, 'nombre', nombre, 'tipo', tipo) order by orden)
        from public.gana_proveedores where activo), '[]'::jsonb),
    'movimientos', coalesce((select jsonb_agg(m) from (
        select monedas, tipo, estado, libera_en, titulo, created_at from public.gana_movimientos
         where user_id = v_yo order by created_at desc limit 30) m), '[]'::jsonb),
    'retiros', coalesce((select jsonb_agg(r) from (
        select id, monedas, cent, metodo, marca, estado, nota, created_at from public.gana_retiros
         where user_id = v_yo order by created_at desc limit 10) r), '[]'::jsonb));
end;
$$;

-- Racha diaria: una vez al día, sube con los días seguidos (sin azar: importe fijo y conocido).
create or replace function public.gana_diario()
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_yo uuid := auth.uid();
  v public.gana_saldos;
  v_racha integer;
  v_monedas bigint;
begin
  if v_yo is null then raise exception 'not_authenticated'; end if;
  v := public.gana_saldo_de(v_yo);
  if v.ultimo_diario = current_date then raise exception 'already_claimed'; end if;
  v_racha := case when v.ultimo_diario = current_date - 1 then v.racha + 1 else 1 end;
  v_monedas := least(public.setting('gana_diario_base') * v_racha, public.setting('gana_diario_max'))::bigint;
  update public.gana_saldos set racha = v_racha, ultimo_diario = current_date where user_id = v_yo;
  perform public.gana_acreditar(v_yo, v_monedas, 'diario', 'diario', v_yo || '-' || current_date, 'Racha de ' || v_racha || ' días');
  return jsonb_build_object('racha', v_racha, 'monedas', v_monedas);
end;
$$;

-- Una cuenta por móvil: la app manda una huella del dispositivo (hash) al entrar.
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
  return jsonb_build_object('ok', v_otro = v_yo, 'motivo', case when v_otro <> v_yo then 'otra_cuenta' end);
end;
$$;

-- Usar un código de invitación (solo una vez y en los primeros días de la cuenta).
create or replace function public.gana_usar_codigo(p_codigo text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_yo uuid := auth.uid();
  v public.gana_saldos;
  v_de uuid;
begin
  if v_yo is null then raise exception 'not_authenticated'; end if;
  v := public.gana_saldo_de(v_yo);
  if v.invitado_por is not null then raise exception 'already_invited'; end if;
  if v.created_at < now() - interval '7 days' then raise exception 'too_late'; end if;
  select user_id into v_de from public.gana_saldos where codigo = upper(trim(p_codigo));
  if v_de is null then raise exception 'bad_code'; end if;
  if v_de = v_yo then raise exception 'own_code'; end if;
  -- Dos cuentas del mismo móvil no se invitan entre sí.
  if exists (select 1 from public.gana_dispositivos a join public.gana_dispositivos b on a.huella = b.huella
             where a.user_id = v_yo and b.user_id = v_de) then raise exception 'same_device'; end if;
  update public.gana_saldos set invitado_por = v_de, invitado_en = now() where user_id = v_yo;
  return jsonb_build_object('ok', true);
end;
$$;

-- Pedir un retiro: valida mínimo, saldo, antigüedad y que no haya otro pendiente. Las monedas se apartan ya.
create or replace function public.gana_pedir_retiro(p_monedas bigint, p_metodo text, p_destino text, p_marca text default null)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_yo uuid := auth.uid();
  v public.gana_saldos;
  v_id bigint;
  v_cent integer;
  v_creada timestamptz;
begin
  if v_yo is null then raise exception 'not_authenticated'; end if;
  if public.setting('gana_retiros_activos') <> 1 then raise exception 'withdrawals_closed'; end if;
  if p_metodo not in ('paypal', 'banco', 'tarjeta') then raise exception 'bad_method'; end if;
  if p_monedas is null or p_monedas < public.setting('gana_retiro_minimo') then raise exception 'below_minimum'; end if;
  if coalesce(length(trim(p_destino)), 0) < 5 then raise exception 'bad_destination'; end if;
  if p_metodo = 'paypal' and p_destino !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then raise exception 'bad_destination'; end if;
  if p_metodo = 'banco' and upper(replace(p_destino, ' ', '')) !~ '^[A-Z]{2}[0-9]{2}[A-Z0-9]{10,30}$' then raise exception 'bad_destination'; end if;
  v := public.gana_saldo_de(v_yo);
  if v.bloqueado then raise exception 'blocked'; end if;
  select created_at into v_creada from auth.users where id = v_yo;
  if v_creada > now() - make_interval(days => public.setting('gana_cuenta_dias_retiro')::int) then raise exception 'account_too_new'; end if;
  if exists (select 1 from public.gana_retiros where user_id = v_yo and estado in ('pendiente', 'aprobado')) then raise exception 'pending_exists'; end if;
  if v.disponible < p_monedas then raise exception 'insufficient'; end if;
  v_cent := (p_monedas * 100 / public.setting('gana_monedas_por_euro'))::integer;
  update public.gana_saldos set disponible = disponible - p_monedas, updated_at = now() where user_id = v_yo;
  insert into public.gana_retiros (user_id, monedas, cent, metodo, destino, marca)
  values (v_yo, p_monedas, v_cent, p_metodo, trim(p_destino), p_marca) returning id into v_id;
  insert into public.gana_movimientos (user_id, monedas, tipo, titulo)
  values (v_yo, -p_monedas, 'retiro', 'Retiro de ' || to_char(v_cent / 100.0, 'FM999990.00') || ' € por ' || p_metodo);
  return jsonb_build_object('id', v_id, 'cent', v_cent);
end;
$$;

-- El enlace al muro de ofertas de un proveedor con el usuario dentro ({uid}).
create or replace function public.gana_muro(p_proveedor text)
returns text
language sql
stable
security definer
set search_path = public
as $$
  select replace(url_muro, '{uid}', auth.uid()::text) from public.gana_proveedores
   where id = p_proveedor and activo and url_muro is not null and auth.uid() is not null
$$;
revoke all on function public.gana_muro(text) from public, anon;
grant execute on function public.gana_muro(text) to authenticated;

revoke all on function public.gana_estado() from public, anon;
revoke all on function public.gana_diario() from public, anon;
revoke all on function public.gana_dispositivo(text) from public, anon;
revoke all on function public.gana_usar_codigo(text) from public, anon;
revoke all on function public.gana_pedir_retiro(bigint, text, text, text) from public, anon;
grant execute on function public.gana_estado() to authenticated;
grant execute on function public.gana_diario() to authenticated;
grant execute on function public.gana_dispositivo(text) to authenticated;
grant execute on function public.gana_usar_codigo(text) to authenticated;
grant execute on function public.gana_pedir_retiro(bigint, text, text, text) to authenticated;

-- Auditoría (16 dic): estas tres se podían llamar sin sesión (dentro comprueban auth.uid(), pero se cierran igual).
revoke execute on function public.queue_completar_juego(uuid) from public, anon;
revoke execute on function public.queue_completar_creacion(uuid) from public, anon;
revoke execute on function public.queue_cambio_creacion(uuid, text, boolean) from public, anon;
grant execute on function public.queue_completar_juego(uuid) to authenticated;
grant execute on function public.queue_completar_creacion(uuid) to authenticated;
grant execute on function public.queue_cambio_creacion(uuid, text, boolean) to authenticated;

-- Cada hora: las ofertas retenidas que ya cumplieron pasan a disponibles.
do $$
begin
  create extension if not exists pg_cron;
  perform cron.unschedule(jobid) from cron.job where jobname = 'orq-gana-liberar';
  perform cron.schedule('orq-gana-liberar', '23 * * * *', 'select public.gana_liberar()');
exception when others then
  raise notice 'sin pg_cron: gana_liberar solo a mano (%).', sqlerrm;
end;
$$;
