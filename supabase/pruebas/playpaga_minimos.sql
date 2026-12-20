-- Pruebas: mínimo por método y cobros recientes.
do $$
declare u uuid; r jsonb; ok boolean;
begin
  update public.settings set value = 1 where key = 'gana_retiros_activos';
  insert into auth.users (email, email_confirmed_at, created_at) values ('maria.cobra@example.com', now(), now() - interval '30 days') returning id into u;
  perform set_config('request.jwt.claim.sub', u::text, true);
  perform public.gana_acreditar(u, 3000, 'ajuste', 'prueba', 'min-1', 'Saldo de prueba');
  -- 1 € en tarjeta sí; 1,50 € por PayPal no (mínimo 2 €)
  begin perform public.gana_pedir_retiro(1500, 'paypal', 'maria@example.com'); ok := false; exception when others then ok := sqlerrm = 'below_minimum'; end;
  assert ok, 'paypal por debajo de 2 €';
  r := public.gana_pedir_retiro(1000, 'tarjeta', 'maria@example.com', 'Amazon');
  assert (r ->> 'cent')::int = 100, 'tarjeta de 1 €';
  update public.gana_retiros set estado = 'pagado', cerrado_at = now() where user_id = u;
  r := public.gana_cobros_recientes();
  assert r -> 0 ->> 'quien' = 'M***' and (r -> 0 ->> 'cent')::int = 100 and r -> 0 ->> 'marca' = 'Amazon', 'cobros recientes: ' || r::text;
  assert (public.gana_minimos() ->> 'paypal')::int = 2000, 'mínimos';
  update public.settings set value = 0 where key = 'gana_retiros_activos';
  raise notice 'PLAYPAGA MINIMOS OK';
end $$;
