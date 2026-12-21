\set ON_ERROR_STOP 1
-- PlayPaga eventos de temporada: niveles y minutos con extra mientras dura el evento.
do $$
declare u uuid; r jsonb; ses bigint;
begin
  -- La Navidad viene cargada y apagada fuera de fechas
  assert exists (select 1 from public.gana_eventos where id = 'navidad-2026' and pct_niveles = 100 and pct_minutos = 50), 'navidad';
  update public.gana_eventos set activo = false;
  insert into public.gana_eventos (id, nombre, texto, desde, hasta, pct_minutos, pct_niveles)
  values ('prueba', 'Prueba', 'x2', now() - interval '1 hour', now() + interval '1 day', 50, 100);
  insert into auth.users (email, email_confirmed_at, created_at) values ('ev.uno@example.com', now(), now() - interval '10 days') returning id into u;
  perform set_config('request.jwt.claim.sub', u::text, true);
  -- Minutos: +50 %
  assert public.gana_multiplicador(u) = 150, 'multiplicador evento ' || public.gana_multiplicador(u);
  -- Niveles: x2 (3 → 6, el 10 → 66) y tope diario x2 (300)
  ses := (public.gana_jugar_empezar('pp-gemas') ->> 'sesion')::bigint;
  update public.gana_sesiones set segundos = 100000 where id = ses;
  r := public.gana_logro('pp-gemas', 1); assert (r ->> 'monedas')::int = 6, r::text;
  r := public.gana_logro('pp-gemas', 10); assert (r ->> 'monedas')::int = 66, r::text;
  for n in 11..200 loop perform public.gana_logro('pp-gemas', n); end loop;
  assert (select sum(monedas) from public.gana_logros where user_id = u) = 300, 'tope x2';
  r := public.gana_jugar_info();
  assert (r ->> 'logros_dia')::int = 300 and r -> 'evento' ->> 'id' = 'prueba' and (r -> 'evento' ->> 'en_marcha')::boolean, r::text;
  -- Acabado el evento, todo vuelve a lo normal
  update public.gana_eventos set hasta = now() - interval '1 minute', desde = now() - interval '2 hours' where id = 'prueba';
  assert public.gana_multiplicador(u) = 100, 'fin evento';
  assert public.gana_evento() = 'null'::jsonb, 'sin evento';
  delete from public.gana_eventos where id = 'prueba';
  update public.gana_eventos set activo = true;
  raise notice 'PLAYPAGA EVENTOS OK';
end $$;
