-- Pruebas: VPN por país/zona y muchas cuentas en la misma red (señales a revisar, no bloqueo).
do $$
declare u uuid; i int;
begin
  insert into auth.users (email, email_confirmed_at, created_at) values ('vpn@example.com', now(), now()) returning id into u;
  perform set_config('request.jwt.claim.sub', u::text, true);
  -- Mismo país: nada
  perform set_config('request.headers', '{"cf-ipcountry":"ES","x-forwarded-for":"88.10.20.30, 10.0.0.1"}', true);
  perform public.gana_senales_app('{"emulador":false,"automatizado":false,"zona":"Europe/Madrid"}');
  assert not exists (select 1 from public.gana_senales where user_id = u), 'España desde España';
  assert public.gana_riesgo(u) = 0, 'riesgo 0';
  -- Zona desconocida: no compara
  perform set_config('request.headers', '{"cf-ipcountry":"US"}', true);
  perform public.gana_senales_app('{"zona":"Asia/Tokyo"}');
  assert not exists (select 1 from public.gana_senales where user_id = u), 'zona sin mapa';
  -- Móvil en Madrid saliendo por EE. UU.: VPN a revisar (riesgo 1, no 2)
  perform public.gana_senales_app('{"zona":"Europe/Madrid"}');
  assert exists (select 1 from public.gana_senales where user_id = u and tipo = 'vpn' and detalle ->> 'pais' = 'US'), 'vpn';
  assert public.gana_riesgo(u) = 1, 'riesgo 1';
  -- 8 cuentas en la misma /24: la octava queda a revisar; la IP no se guarda
  for i in 1..8 loop
    insert into auth.users (email, email_confirmed_at, created_at) values ('red' || i || '@example.com', now(), now()) returning id into u;
    perform set_config('request.jwt.claim.sub', u::text, true);
    perform set_config('request.headers', '{"cf-ipcountry":"ES","x-forwarded-for":"81.40.7.' || (10 + i) || '"}', true);
    perform public.gana_senales_app('{"zona":"Europe/Madrid"}');
  end loop;
  assert exists (select 1 from public.gana_senales where user_id = u and tipo = 'muchas_cuentas_red'), 'red compartida';
  assert (select count(*) from public.gana_senales where tipo = 'muchas_cuentas_red') = 1, 'solo desde el umbral';
  assert not exists (select 1 from public.gana_redes where red like '81.%'), 'sin IPs en claro';
  -- Sin cabeceras (p. ej. pruebas locales): no falla
  perform set_config('request.headers', '', true);
  perform public.gana_senales_app('{"zona":"Europe/Madrid"}');
  raise notice 'PLAYPAGA VPN OK';
end $$;
