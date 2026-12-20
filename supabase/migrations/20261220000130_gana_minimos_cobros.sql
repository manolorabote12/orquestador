-- PlayPaga: cobro mínimo por método (tarjeta regalo 1 €, PayPal 2 €, banco 5 € por las comisiones)
-- y «cobros recientes» públicos (solo retiros pagados de verdad, con el nombre abreviado).

insert into public.settings (key, value, note) values
  ('gana_minimo_tarjeta', 1000, 'Mínimo para cobrar en tarjeta regalo (monedas)'),
  ('gana_minimo_paypal', 2000, 'Mínimo para cobrar por PayPal (monedas)'),
  ('gana_minimo_banco', 5000, 'Mínimo para cobrar por transferencia (monedas)')
on conflict (key) do nothing;
update public.settings set value = 1000, note = 'Mínimo más bajo de todos los métodos (para mostrar «cobra desde»)' where key = 'gana_retiro_minimo';

create or replace function public.gana_minimo_de(p_metodo text)
returns bigint
language sql
stable
set search_path = public
as $$
  select case p_metodo when 'tarjeta' then public.setting('gana_minimo_tarjeta') when 'paypal' then public.setting('gana_minimo_paypal')
    else public.setting('gana_minimo_banco') end::bigint;
$$;

create or replace function public.gana_minimos()
returns jsonb
language sql
stable
security definer
set search_path = public
as $$
  select jsonb_build_object('tarjeta', public.gana_minimo_de('tarjeta'), 'paypal', public.gana_minimo_de('paypal'), 'banco', public.gana_minimo_de('banco'));
$$;
grant execute on function public.gana_minimos() to anon, authenticated;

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
  if p_monedas is null or p_monedas < public.gana_minimo_de(p_metodo) then raise exception 'below_minimum'; end if;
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

-- Cobros recientes: los 20 últimos retiros pagados. Solo la inicial del correo, la cantidad, el método y cuándo.
create or replace function public.gana_cobros_recientes()
returns jsonb
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(jsonb_agg(x order by x ->> 'cuando' desc), '[]'::jsonb) from (
    select jsonb_build_object('quien', upper(left(u.email, 1)) || '***', 'cent', r.cent, 'metodo', r.metodo,
      'marca', case when r.metodo = 'tarjeta' then r.marca end, 'cuando', coalesce(r.cerrado_at, r.created_at)) as x
    from public.gana_retiros r join auth.users u on u.id = r.user_id
    where r.estado = 'pagado'
    order by coalesce(r.cerrado_at, r.created_at) desc limit 20
  ) t;
$$;
revoke all on function public.gana_cobros_recientes() from public;
grant execute on function public.gana_cobros_recientes() to anon, authenticated;
