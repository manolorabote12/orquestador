\set ON_ERROR_STOP 1
-- PlayPaga premios: niveles en juegos propios (con antitrampas), monedas x2 por anuncio y racha de días.
do $$
declare
  u uuid; r jsonb; ses bigint; n integer; antes bigint;
begin
  insert into auth.users (email, email_confirmed_at, created_at) values ('pr.uno@example.com', now(), now() - interval '10 days') returning id into u;
  perform set_config('request.jwt.claim.sub', u::text, true);

  -- 1 - Sin haber jugado, los niveles no pagan (antitrampas).
  r := public.gana_logro('pp-gemas', 1);
  assert r ->> 'motivo' = 'poco_tiempo' and (r ->> 'monedas')::int = 0, r::text;
  -- Con 1 minuto real jugado en Gemas, caben 2 niveles (25 s cada uno), el tercero no.
  ses := (public.gana_jugar_empezar('pp-gemas') ->> 'sesion')::bigint;
  update public.gana_sesiones set segundos = 60 where id = ses;
  r := public.gana_logro('pp-gemas', 1);
  assert (r ->> 'monedas')::int = 3, r::text;
  r := public.gana_logro('pp-gemas', 1);
  assert r ->> 'motivo' = 'ya_cobrado', 'no se cobra dos veces';
  r := public.gana_logro('pp-gemas', 2);
  assert (r ->> 'monedas')::int = 3, r::text;
  r := public.gana_logro('pp-gemas', 3);
  assert r ->> 'motivo' = 'poco_tiempo', r::text;
  -- Cada 10 niveles, premio gordo.
  update public.gana_sesiones set segundos = 6000 where id = ses;
  r := public.gana_logro('pp-gemas', 10);
  assert (r ->> 'monedas')::int = 33, r::text;
  -- Tope diario de 150.
  for n in 11..80 loop perform public.gana_logro('pp-gemas', n); end loop;
  assert (select sum(monedas) from public.gana_logros where user_id = u) = 150, (select sum(monedas) from public.gana_logros where user_id = u)::text;
  assert (select sum(monedas) from public.gana_movimientos where user_id = u and tipo = 'logro') = 150, 'movimientos de logro';
  begin
    perform public.gana_logro('juego raro', 1);
    raise exception 'debia fallar';
  exception when others then assert sqlerrm like '%bad_input%', sqlerrm; end;

  -- 2 - Monedas x2: el anuncio verificado da 15 minutos y los minutos pagan el doble.
  assert public.gana_multiplicador(u) = 100, 'normal';
  assert public.gana_anuncio_doble(u, 'tx-doble-1') > now() + interval '14 minutes', 'x2 15 min';
  assert public.gana_multiplicador(u) = 200, 'x2';
  -- Repetir la misma transacción no suma más tiempo; otra sí.
  perform public.gana_anuncio_doble(u, 'tx-doble-1');
  assert (select hasta from public.gana_doble where user_id = u) < now() + interval '16 minutes', 'misma transaccion no suma';
  perform public.gana_anuncio_doble(u, 'tx-doble-2');
  assert (select hasta from public.gana_doble where user_id = u) > now() + interval '29 minutes', 'se acumula';
  ses := (public.gana_jugar_empezar('pp-horda') ->> 'sesion')::bigint;
  update public.gana_sesiones set ultimo = now() - interval '60 seconds', segundos = 0 where id = ses;
  r := public.gana_jugar_latido(ses, 20);
  assert (r ->> 'monedas')::int = 2 and (r ->> 'multiplicador')::int = 200, r::text;
  assert (r ->> 'hoy')::int > 0, 'lo ganado hoy';

  -- 3 - Racha: 3 días seguidos con minutos pagados → +10 %; 7 días → +25 % (con x2: 250).
  delete from public.gana_doble where user_id = u;
  for n in 1..2 loop
    insert into public.gana_sesiones (user_id, juego, empezo, ultimo, segundos, pagados, cerrada)
    values (u, 'pp-gemas', now() - make_interval(days => n), now() - make_interval(days => n), 120, 2, true);
  end loop;
  assert public.gana_racha(u) = 3, public.gana_racha(u)::text;
  assert public.gana_multiplicador(u) = 110, public.gana_multiplicador(u)::text;
  for n in 3..6 loop
    insert into public.gana_sesiones (user_id, juego, empezo, ultimo, segundos, pagados, cerrada)
    values (u, 'pp-gemas', now() - make_interval(days => n), now() - make_interval(days => n), 120, 2, true);
  end loop;
  assert public.gana_racha(u) = 7 and public.gana_multiplicador(u) = 125, 'racha 7';
  -- Los decimales no se pierden: 4 minutos a +25 % = 5 monedas (no 4 por redondear cada minuto).
  ses := (public.gana_jugar_empezar('pp-bolas') ->> 'sesion')::bigint;
  antes := 0;
  for n in 1..4 loop
    update public.gana_sesiones set ultimo = now() - interval '60 seconds' where id = ses;
    r := public.gana_jugar_latido(ses, 10);
    antes := antes + (r ->> 'monedas')::int;
  end loop;
  assert antes = 5, 'racha +25 %: ' || antes;
  -- Un día sin jugar en medio corta la racha.
  delete from public.gana_sesiones where user_id = u and empezo::date = current_date - 2;
  assert public.gana_racha(u) = 2, public.gana_racha(u)::text;
  r := public.gana_jugar_info();
  assert (r ->> 'racha')::int = 2 and (r ->> 'logros_dia')::int = 150, r::text;
  raise notice 'PLAYPAGA PREMIOS OK';
end $$;
