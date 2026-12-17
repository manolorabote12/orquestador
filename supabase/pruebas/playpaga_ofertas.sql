-- Pruebas: extra de primera oferta, racha, seguimiento y reclamaciones.
do $$
declare u uuid; v bigint; r jsonb; n int;
begin
  insert into auth.users (email, email_confirmed_at, created_at) values ('ofertas.gana@example.com', now(), now() - interval '10 days') returning id into u;
  perform set_config('request.jwt.claim.sub', u::text, true);
  -- Primera oferta: +50 % (tope 1000)
  v := public.gana_acreditar(u, 400, 'oferta', 'torox', 'tx-o1', 'Reino Mágico - Llega al nivel 5');
  select sum(monedas) into n from public.gana_movimientos where user_id = u and tipo = 'nivel';
  assert n = 200, 'primera oferta +50 %: ' || n;
  -- Segunda (mismo juego, otro paso): sin el +50 %
  v := public.gana_acreditar(u, 600, 'oferta', 'torox', 'tx-o2', 'Reino Mágico - Llega al nivel 10');
  select sum(monedas) into n from public.gana_movimientos where user_id = u and tipo = 'nivel';
  assert n = 200, 'segunda sin extra: ' || n;
  -- Seguimiento agrupado por juego
  r := public.gana_mis_ofertas();
  assert jsonb_array_length(r) = 1, 'un grupo';
  assert (r -> 0 ->> 'pasos')::int = 2 and (r -> 0 ->> 'monedas')::int = 1200, 'grupo: ' || (r -> 0)::text;
  -- Reclamación
  r := public.gana_reclamar('torox', 'Reino Mágico', 'Llega al nivel 20', 'Llegué ayer y no me lo han pagado');
  assert (public.gana_mis_reclamaciones() -> 0 ->> 'estado') = 'abierta', 'reclamación abierta';
  raise notice 'PLAYPAGA OFERTAS OK';
end $$;
