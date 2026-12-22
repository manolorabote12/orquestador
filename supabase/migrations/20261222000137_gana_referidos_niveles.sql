-- PlayPaga: invitar por niveles. Premio fijo al llegar a 1, 3, 10 y 25 invitados ACTIVOS (que han ganado de verdad
-- al menos gana_referido_activo monedas, sin contar regalos) y la comisión sobre sus ofertas sube con el nivel.
-- Las cuentas con riesgo alto no cuentan como activas. Todo sale de nuestro margen, nunca del invitado.

insert into public.settings (key, value, note) values
  ('gana_referido_activo', 1000, 'Monedas ganadas (ofertas, juego, anuncios...) para que un invitado cuente como activo')
on conflict (key) do nothing;

create table if not exists public.gana_referido_tramos (
  nivel integer primary key,
  invitados integer not null,
  premio integer not null,
  pct integer not null
);
alter table public.gana_referido_tramos enable row level security;
insert into public.gana_referido_tramos (nivel, invitados, premio, pct) values
  (1, 1, 200, 10), (2, 3, 500, 12), (3, 10, 1500, 15), (4, 25, 4000, 15)
on conflict (nivel) do nothing;

create table if not exists public.gana_referido_premios (
  user_id uuid not null references auth.users (id) on delete cascade,
  nivel integer not null references public.gana_referido_tramos (nivel),
  created_at timestamptz not null default now(),
  primary key (user_id, nivel)
);
alter table public.gana_referido_premios enable row level security;

create or replace function public.gana_referidos_activos(p_user uuid)
returns integer
language sql
stable
security definer
set search_path = public
as $$
  select count(*)::int from public.gana_saldos s
  where s.invitado_por = p_user and public.gana_riesgo(s.user_id) < 2
    and (select coalesce(sum(m.monedas), 0) from public.gana_movimientos m
         where m.user_id = s.user_id and m.monedas > 0 and m.estado <> 'anulado'
           and m.tipo not in ('referido', 'ajuste', 'retiro_devuelto')) >= public.setting('gana_referido_activo');
$$;

-- % de comisión según el nivel alcanzado (como mínimo el de siempre)
create or replace function public.gana_referido_pct(p_user uuid)
returns integer
language sql
stable
security definer
set search_path = public
as $$
  select greatest(public.setting('gana_referido_pct')::int,
    coalesce((select max(pct) from public.gana_referido_tramos where invitados <= public.gana_referidos_activos(p_user)), 0));
$$;

create or replace function public.gana_referidos_estado()
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare v_yo uuid := auth.uid(); v_act int;
begin
  if v_yo is null then raise exception 'not_authenticated'; end if;
  v_act := public.gana_referidos_activos(v_yo);
  return jsonb_build_object(
    'invitados', (select count(*) from public.gana_saldos where invitado_por = v_yo),
    'activos', v_act,
    'activo_desde', public.setting('gana_referido_activo')::int,
    'pct', public.gana_referido_pct(v_yo),
    'dias', public.setting('gana_referido_dias')::int,
    'tramos', (select jsonb_agg(jsonb_build_object('nivel', t.nivel, 'invitados', t.invitados, 'premio', t.premio, 'pct', t.pct,
        'cobrado', exists (select 1 from public.gana_referido_premios p where p.user_id = v_yo and p.nivel = t.nivel)) order by t.nivel)
      from public.gana_referido_tramos t));
end;
$$;

create or replace function public.gana_referido_tramo_reclamar(p_nivel integer)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare v_yo uuid := auth.uid(); t record;
begin
  if v_yo is null then raise exception 'not_authenticated'; end if;
  select * into t from public.gana_referido_tramos where nivel = p_nivel;
  if not found then raise exception 'bad_request'; end if;
  if public.gana_riesgo(v_yo) >= 2 then raise exception 'blocked'; end if;
  if public.gana_referidos_activos(v_yo) < t.invitados then raise exception 'not_completed'; end if;
  insert into public.gana_referido_premios (user_id, nivel) values (v_yo, p_nivel);
  perform public.gana_acreditar(v_yo, t.premio, 'referido', 'referido_tramo', 'reftramo-' || p_nivel || '-' || v_yo,
    'Invitar: ' || t.invitados || ' ' || case when t.invitados = 1 then 'amigo activo' else 'amigos activos' end);
  return jsonb_build_object('monedas', t.premio);
exception when unique_violation then
  raise exception 'already_claimed';
end;
$$;

-- gana_acreditar igual que en 128, salvo el % de comisión, que ahora depende del nivel de quien invita.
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
  v_retener := coalesce(p_retener, p_tipo in ('oferta', 'encuesta') and p_monedas >= public.setting('gana_retener_desde')
    -- Usuarios de confianza: sin los días de espera (salvo ofertas muy grandes)
    and not (public.gana_de_confianza(p_user) and p_monedas < public.setting('gana_confianza_hasta')));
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
    v_com := (p_monedas * public.gana_referido_pct(v_saldo.invitado_por) / 100)::bigint;
    if v_com > 0 then
      perform public.gana_acreditar(v_saldo.invitado_por, v_com, 'referido', 'referido', 'ref-' || v_id, 'Tu invitado completó una oferta', null, v_retener);
    end if;
  end if;
  return v_id;
end;
$$;

revoke all on function public.gana_referidos_activos(uuid) from public, anon, authenticated;
revoke all on function public.gana_referido_pct(uuid) from public, anon, authenticated;
revoke all on function public.gana_referidos_estado() from public, anon;
revoke all on function public.gana_referido_tramo_reclamar(integer) from public, anon;
grant execute on function public.gana_referidos_estado() to authenticated;
grant execute on function public.gana_referido_tramo_reclamar(integer) to authenticated;
