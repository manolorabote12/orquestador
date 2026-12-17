\set ON_ERROR_STOP 1
-- App Gana: ofertas, retenciones, anulaciones, anuncios, racha, invitaciones, dispositivos y retiros.
do $$
declare
  ana uuid; beto uuid; caro uuid; r jsonb; v_id bigint; n integer; e text;
begin
  update public.settings set value = 0 where key = 'gana_bonus_primera_pct'; -- estas pruebas son de antes del +50 % de bienvenida
  insert into auth.users (email, email_confirmed_at, created_at) values ('ana.gana@example.com', now(), now() - interval '10 days') returning id into ana;
  insert into auth.users (email, email_confirmed_at, created_at) values ('beto.gana@example.com', now(), now() - interval '1 day') returning id into beto;
  insert into auth.users (email, email_confirmed_at, created_at) values ('caro.gana@example.com', now(), now() - interval '10 days') returning id into caro;

  -- 1 - Oferta pequeña: disponible al momento. Repetir el mismo aviso no suma dos veces.
  v_id := public.gana_acreditar(ana, 300, 'oferta', 'ayet', 'tx-1', 'Instala Juego X');
  assert v_id is not null, 'primera vez';
  assert public.gana_acreditar(ana, 300, 'oferta', 'ayet', 'tx-1', 'Instala Juego X') is null, 'idempotente';
  assert (select disponible from public.gana_saldos where user_id = ana) = 300, 'disponible 300';

  -- 2 - Oferta grande: retenida 3 días; liberar antes no hace nada; al cumplir pasa a disponible.
  perform public.gana_acreditar(ana, 2500, 'oferta', 'ayet', 'tx-2', 'Llega al nivel 20');
  assert (select retenido from public.gana_saldos where user_id = ana) = 2500, 'retenido';
  assert public.gana_liberar() = 0, 'aún no';
  update public.gana_movimientos set libera_en = now() - interval '1 minute' where ref_externa = 'tx-2';
  assert public.gana_liberar() = 1, 'liberada';
  assert (select disponible from public.gana_saldos where user_id = ana) = 2800 and (select retenido from public.gana_saldos where user_id = ana) = 0, 'tras liberar';

  -- 3 - Invitación: Beto usa el código de Ana; Ana se lleva el 10 % de las ofertas de Beto.
  perform set_config('request.jwt.claim.sub', beto::text, true);
  r := public.gana_estado();
  perform set_config('request.jwt.claim.sub', ana::text, true);
  r := public.gana_estado();
  perform set_config('request.jwt.claim.sub', beto::text, true);
  begin
    perform public.gana_usar_codigo((select codigo from public.gana_saldos where user_id = beto));
    raise exception 'debia fallar';
  exception when others then assert sqlerrm like '%own_code%', sqlerrm; end;
  r := public.gana_usar_codigo(lower((select codigo from public.gana_saldos where user_id = ana)));
  perform public.gana_acreditar(beto, 500, 'encuesta', 'bitlabs', 's-1', 'Encuesta de 10 min');
  assert (select disponible from public.gana_saldos where user_id = ana) = 2850, 'comisión 50 para Ana';
  -- Anular la encuesta de Beto anula también la comisión de Ana.
  assert public.gana_anular('bitlabs', 's-1'), 'anulada';
  assert (select disponible from public.gana_saldos where user_id = beto) = 0, 'Beto a 0';
  assert (select disponible from public.gana_saldos where user_id = ana) = 2800, 'comisión anulada';
  assert not public.gana_anular('bitlabs', 's-1'), 'anular dos veces no hace nada';

  -- 4 - Anulación de algo ya gastado: saldo a 0 y cuenta bloqueada para revisar.
  perform public.gana_acreditar(caro, 900, 'oferta', 'torox', 't-1', 'Oferta');
  update public.gana_saldos set disponible = 100 where user_id = caro;
  perform public.gana_anular('torox', 't-1');
  assert (select disponible from public.gana_saldos where user_id = caro) = 0 and (select bloqueado from public.gana_saldos where user_id = caro), 'bloqueada';
  begin
    perform public.gana_acreditar(caro, 10, 'oferta', 'torox', 't-2');
    raise exception 'debia fallar';
  exception when others then assert sqlerrm like '%blocked%', sqlerrm; end;

  -- 5 - Anuncios: monedas fijas, la misma transacción no cuenta dos veces y hay tope diario.
  assert public.gana_anuncio_visto(ana, 'ad-1') = 8, '8 monedas';
  assert public.gana_anuncio_visto(ana, 'ad-1') = 0, 'repetida';
  for n in 2..40 loop perform public.gana_anuncio_visto(ana, 'ad-' || n); end loop;
  assert (select count(*) from public.gana_movimientos where user_id = ana and tipo = 'anuncio') = 30, 'tope de 30';

  -- 6 - Racha diaria: hoy una vez; si ayer también, sube.
  perform set_config('request.jwt.claim.sub', ana::text, true);
  update public.gana_saldos set ultimo_diario = current_date - 1, racha = 3 where user_id = ana;
  r := public.gana_diario();
  assert (r ->> 'racha')::int = 4 and (r ->> 'monedas')::int = 40, r::text;
  begin
    perform public.gana_diario();
    raise exception 'debia fallar';
  exception when others then assert sqlerrm like '%already_claimed%', sqlerrm; end;

  -- 7 - Dispositivos: una cuenta por móvil.
  assert (public.gana_dispositivo('huella-movil-ana-0001') ->> 'ok')::boolean, 'primera cuenta';
  perform set_config('request.jwt.claim.sub', beto::text, true);
  r := public.gana_dispositivo('huella-movil-ana-0001');
  assert not (r ->> 'ok')::boolean and r ->> 'motivo' = 'otra_cuenta', r::text;

  -- 8 - Retiros: cerrados hasta que Daniel los abra; mínimo, antigüedad, datos y saldo.
  perform set_config('request.jwt.claim.sub', ana::text, true);
  begin
    perform public.gana_pedir_retiro(5000, 'paypal', 'ana@correo.es');
    raise exception 'debia fallar';
  exception when others then assert sqlerrm like '%withdrawals_closed%', sqlerrm; end;
  update public.settings set value = 1 where key = 'gana_retiros_activos';
  foreach e in array array['4000|paypal|ana@correo.es|below_minimum', '5000|paypal|ana-sin-arroba|bad_destination',
      '5000|banco|1234|bad_destination', '9000|paypal|ana@correo.es|insufficient'] loop
    begin
      perform public.gana_pedir_retiro(split_part(e, '|', 1)::bigint, split_part(e, '|', 2), split_part(e, '|', 3));
      raise exception 'debia fallar: %', e;
    exception when others then assert sqlerrm like '%' || split_part(e, '|', 4) || '%', sqlerrm || ' / ' || e; end;
  end loop;
  -- Ana tiene 2800 + 240 (anuncios) + 40 (racha) = 3080: le falta. Le llega otra oferta.
  perform public.gana_acreditar(ana, 999, 'oferta', 'ayet', 'tx-3', 'Oferta');
  perform public.gana_acreditar(ana, 999, 'oferta', 'ayet', 'tx-4', 'Oferta');
  perform public.gana_acreditar(ana, 999, 'oferta', 'ayet', 'tx-5', 'Oferta');
  assert (select disponible from public.gana_saldos where user_id = ana) = 6077, (select disponible from public.gana_saldos where user_id = ana)::text;
  r := public.gana_pedir_retiro(5000, 'banco', 'ES91 2100 0418 4502 0005 1332');
  assert (r ->> 'cent')::int = 500, r::text;
  assert (select disponible from public.gana_saldos where user_id = ana) = 1077, 'apartadas';
  begin
    perform public.gana_pedir_retiro(1000, 'paypal', 'ana@correo.es');
    raise exception 'debia fallar';
  exception when others then assert sqlerrm like '%below_minimum%' or sqlerrm like '%pending_exists%', sqlerrm; end;
  -- Beto: cuenta de 1 día, no puede retirar todavía.
  perform set_config('request.jwt.claim.sub', beto::text, true);
  update public.gana_saldos set disponible = 6000 where user_id = beto;
  begin
    perform public.gana_pedir_retiro(5000, 'paypal', 'beto@correo.es');
    raise exception 'debia fallar';
  exception when others then assert sqlerrm like '%account_too_new%', sqlerrm; end;
  -- Rechazar devuelve las monedas; cerrar dos veces falla.
  r := public.gana_cerrar_retiro((r ->> 'id')::bigint, 'rechazado', null, 'IBAN no coincide');
  assert (select disponible from public.gana_saldos where user_id = ana) = 6077, 'devuelto';
  begin
    perform public.gana_cerrar_retiro((select max(id) from public.gana_retiros), 'pagado');
    raise exception 'debia fallar';
  exception when others then assert sqlerrm like '%already_closed%', sqlerrm; end;

  -- 9 - El estado que ve la app no enseña secretos ni el IBAN.
  perform set_config('request.jwt.claim.sub', ana::text, true);
  update public.gana_proveedores set secreto = 'SECRETO-NO', activo = true where id = 'ayet';
  r := public.gana_estado();
  assert r::text not like '%SECRETO-NO%' and r::text not like '%ES91%', 'sin secretos';
  assert jsonb_array_length(r -> 'proveedores') = 1 and (r ->> 'monedas_por_euro')::int = 1000, r::text;
  update public.settings set value = 0 where key = 'gana_retiros_activos';
  raise notice 'GANA OK';
end;
$$;
update public.settings set value = 50 where key = 'gana_bonus_primera_pct';
