-- Pruebas: invitar por niveles (activos, premio fijo por tramo una vez, comisión que sube con el nivel).
do $$
declare a uuid; i int; inv uuid[] := '{}'; u uuid; r jsonb; ok boolean; antes bigint;
begin
  update public.settings set value = 0 where key = 'gana_bonus_primera_pct';
  insert into auth.users (email, email_confirmed_at, created_at) values ('ana.ref@example.com', now(), now() - interval '40 days') returning id into a;
  perform public.gana_acreditar(a, 10, 'ajuste', 'prueba', 'ref-a', 'Saldo');
  for i in 1..3 loop
    insert into auth.users (email, email_confirmed_at, created_at) values ('inv' || i || '.ref@example.com', now(), now() - interval '20 days') returning id into u;
    perform public.gana_acreditar(u, 5, 'ajuste', 'prueba', 'ref-i' || i, 'Saldo');
    update public.gana_saldos set invitado_por = a, invitado_en = now() where user_id = u;
    inv := inv || u;
  end loop;
  perform set_config('request.jwt.claim.sub', a::text, true);
  r := public.gana_referidos_estado();
  assert (r ->> 'invitados')::int = 3 and (r ->> 'activos')::int = 0 and (r ->> 'pct')::int = 10, 'nadie activo aún: ' || r::text;
  begin perform public.gana_referido_tramo_reclamar(1); ok := false; exception when others then ok := sqlerrm = 'not_completed'; end;
  assert ok, 'sin activos no hay premio';
  -- Un regalo (ajuste) no cuenta como actividad; jugar sí
  perform public.gana_acreditar(inv[1], 5000, 'ajuste', 'prueba', 'ref-regalo', 'Regalo');
  assert (public.gana_referidos_estado() ->> 'activos')::int = 0, 'los regalos no cuentan';
  perform public.gana_acreditar(inv[1], 1000, 'juego', 'juego', 'ref-j1', 'Jugando');
  select disponible into antes from public.gana_saldos where user_id = a;
  r := public.gana_referido_tramo_reclamar(1);
  assert (r ->> 'monedas')::int = 200 and (select disponible from public.gana_saldos where user_id = a) = antes + 200, 'tramo 1';
  begin perform public.gana_referido_tramo_reclamar(1); ok := false; exception when others then ok := sqlerrm = 'already_claimed'; end;
  assert ok, 'tramo 1 una vez';
  -- Con 3 activos: tramo 2 y la comisión pasa al 12 %
  perform public.gana_acreditar(inv[2], 1000, 'anuncio', 'admob', 'ref-j2', 'Anuncios');
  perform public.gana_acreditar(inv[3], 1000, 'logro', 'juego', 'ref-j3', 'Niveles');
  assert (public.gana_referidos_estado() ->> 'pct')::int = 12, 'comisión al 12 %';
  perform public.gana_referido_tramo_reclamar(2);
  select disponible + retenido into antes from public.gana_saldos where user_id = a;
  perform public.gana_acreditar(inv[2], 1000, 'oferta', 'ayet', 'ref-of', 'Oferta');
  assert (select disponible + retenido from public.gana_saldos where user_id = a) = antes + 120, 'comisión 12 % de 1000';
  begin perform public.gana_referido_tramo_reclamar(3); ok := false; exception when others then ok := sqlerrm = 'not_completed'; end;
  assert ok, 'tramo 3 pide 10';
  raise notice 'PLAYPAGA REFERIDOS OK';
end $$;
