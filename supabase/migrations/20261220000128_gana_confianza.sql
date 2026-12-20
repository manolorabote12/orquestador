-- PlayPaga: cobro rápido para usuarios de confianza. Quien ya tiene varios retiros pagados y ninguna oferta anulada
-- en los últimos 90 días recibe sus ofertas al momento, sin los días de espera (salvo las muy grandes).

insert into public.settings (key, value, note) values
  ('gana_confianza_retiros', 3, 'Retiros pagados para ser usuario de confianza (sin espera en ofertas)'),
  ('gana_confianza_hasta', 5000, 'Las ofertas de confianza por debajo de estas monedas no esperan')
on conflict (key) do nothing;

create or replace function public.gana_de_confianza(p_user uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select (select count(*) from public.gana_retiros r where r.user_id = p_user and r.estado = 'pagado') >= public.setting('gana_confianza_retiros')
    and not exists (select 1 from public.gana_movimientos m where m.user_id = p_user and m.estado = 'anulado'
      and m.tipo in ('oferta', 'encuesta') and m.created_at > now() - interval '90 days')
    and not coalesce((select bloqueado from public.gana_saldos where user_id = p_user), false);
$$;
revoke all on function public.gana_de_confianza(uuid) from public, anon, authenticated;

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
    v_com := (p_monedas * public.setting('gana_referido_pct') / 100)::bigint;
    if v_com > 0 then
      perform public.gana_acreditar(v_saldo.invitado_por, v_com, 'referido', 'referido', 'ref-' || v_id, 'Tu invitado completó una oferta', null, v_retener);
    end if;
  end if;
  return v_id;
end;
$$;

-- La app enseña si ya eres de confianza (y cuánto te falta).
create or replace function public.gana_confianza()
returns jsonb
language sql
stable
security definer
set search_path = public
as $$
  select jsonb_build_object(
    'confianza', public.gana_de_confianza(auth.uid()),
    'retiros_pagados', (select count(*) from public.gana_retiros where user_id = auth.uid() and estado = 'pagado'),
    'necesarios', public.setting('gana_confianza_retiros'));
$$;
revoke all on function public.gana_confianza() from public, anon;
grant execute on function public.gana_confianza() to authenticated;
