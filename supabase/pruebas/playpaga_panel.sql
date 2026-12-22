-- Pruebas del panel y el antifraude.
do $$
declare adm uuid; u uuid; v uuid; r jsonb; ok boolean; rid bigint;
begin
  update public.settings set value = 1 where key = 'gana_retiros_activos';
  insert into auth.users (email, email_confirmed_at, created_at) values ('jefe@example.com', now(), now()) returning id into adm;
  insert into auth.users (email, email_confirmed_at, created_at) values ('jugador@example.com', now(), now() - interval '20 days') returning id into u;
  insert into auth.users (email, email_confirmed_at, created_at) values ('otro@example.com', now(), now() - interval '20 days') returning id into v;
  -- Sin estar en gana_admins, el panel no responde
  perform set_config('request.jwt.claims', json_build_object('sub', u, 'email', 'jugador@example.com')::text, true);
  perform set_config('request.jwt.claim.sub', u::text, true);
  begin perform public.gana_admin_resumen(); ok := false; exception when others then ok := sqlerrm = 'not_admin'; end;
  assert ok, 'solo admin';
  -- Móvil compartido: señal para las dos cuentas
  perform public.gana_dispositivo('huella-de-prueba-123456');
  perform set_config('request.jwt.claim.sub', v::text, true);
  perform set_config('request.jwt.claims', json_build_object('sub', v, 'email', 'otro@example.com')::text, true);
  r := public.gana_dispositivo('huella-de-prueba-123456');
  assert not (r ->> 'ok')::boolean and public.gana_riesgo(u) = 2 and public.gana_riesgo(v) = 2, 'huella compartida';
  perform public.gana_senales_app('{"emulador": true, "modelo": "sdk_gphone"}');
  assert exists (select 1 from public.gana_senales where user_id = v and tipo = 'emulador'), 'emulador';
  -- Un cobro del jugador
  perform set_config('request.jwt.claim.sub', u::text, true);
  perform set_config('request.jwt.claims', json_build_object('sub', u, 'email', 'jugador@example.com')::text, true);
  perform public.gana_acreditar(u, 6000, 'ajuste', 'prueba', 'panel-1', 'Saldo');
  rid := (public.gana_pedir_retiro(2000, 'paypal', 'jugador@example.com') ->> 'id')::bigint;
  -- Ya como admin
  insert into public.gana_admins values ('Jefe@Example.com');
  perform set_config('request.jwt.claims', json_build_object('sub', adm, 'email', 'jefe@example.com')::text, true);
  perform set_config('request.jwt.claim.sub', adm::text, true);
  assert public.gana_es_admin(), 'es admin (sin mayúsculas)';
  r := public.gana_admin_resumen();
  assert (r ->> 'retiros_pendientes')::int = 1 and (r ->> 'sospechosos')::int >= 2, r::text;
  r := public.gana_admin_retiros();
  assert r -> 0 ->> 'email' = 'jugador@example.com' and (r -> 0 ->> 'riesgo')::int = 2, r::text;
  begin perform public.gana_admin_retiro(rid, 'pagado'); ok := false; exception when others then ok := sqlerrm = 'need_ref'; end;
  assert ok, 'pagar pide referencia';
  perform public.gana_admin_retiro(rid, 'fraude', null, 'Dos cuentas en el mismo móvil');
  assert (select bloqueado from public.gana_saldos where user_id = u) and (select disponible from public.gana_saldos where user_id = u) = 4000, 'fraude: bloquea y no devuelve';
  -- Reclamación aceptada con monedas
  perform set_config('request.jwt.claim.sub', v::text, true);
  insert into public.gana_reclamaciones (user_id, proveedor, oferta, paso) values (v, 'lootably', 'Juego X', 'Nivel 10') returning id into rid;
  perform set_config('request.jwt.claim.sub', adm::text, true);
  assert jsonb_array_length(public.gana_admin_reclamaciones()) >= 1, 'reclamaciones';
  perform public.gana_admin_reclamacion(rid, 'pagada', 700);
  assert (select disponible from public.gana_saldos where user_id = v) >= 700, 'reclamación pagada';
  assert jsonb_array_length(public.gana_admin_sospechosos()) >= 2, 'sospechosos';
  perform public.gana_admin_bloquear(u, false);
  assert not (select bloqueado from public.gana_saldos where user_id = u), 'desbloquear';
  update public.settings set value = 0 where key = 'gana_retiros_activos';
  raise notice 'PLAYPAGA PANEL OK';
end $$;
