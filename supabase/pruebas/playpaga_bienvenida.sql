-- Pruebas: primeros pasos y bono de bienvenida (una sola vez y sólo con los tres pasos hechos).
do $$
declare u uuid; r jsonb; ok boolean; antes bigint;
begin
  insert into auth.users (email, email_confirmed_at, created_at) values ('nuevo.bienvenida@example.com', now(), now()) returning id into u;
  perform set_config('request.jwt.claim.sub', u::text, true);
  r := public.gana_bienvenida_estado();
  assert not (r ->> 'cofre')::boolean and not (r ->> 'nivel')::boolean and (r ->> 'minutos')::int = 0, 'estado inicial: ' || r::text;
  begin perform public.gana_bienvenida_reclamar(); ok := false; exception when others then ok := sqlerrm = 'not_completed'; end;
  assert ok, 'sin pasos no se cobra';
  -- Paso 1: cofre; paso 2: un nivel; paso 3: 3 minutos de juego
  perform public.gana_acreditar(u, 30, 'diario', 'diario', 'b-diario-' || u, 'Cofre');
  insert into public.gana_logros (user_id, juego, nivel, monedas) values (u, 'pp-gemas', 1, 3);
  insert into public.gana_sesiones (user_id, juego, segundos) values (u, 'pp-gemas', 100);
  begin perform public.gana_bienvenida_reclamar(); ok := false; exception when others then ok := sqlerrm = 'not_completed'; end;
  assert ok, 'con 1 minuto aún no';
  insert into public.gana_sesiones (user_id, juego, segundos) values (u, 'pp-sudoku', 90);
  select coalesce(sum(monedas), 0) into antes from public.gana_movimientos where user_id = u;
  r := public.gana_bienvenida_reclamar();
  assert (r ->> 'monedas')::int = 50, 'bono: ' || r::text;
  assert (select sum(monedas) from public.gana_movimientos where user_id = u) = antes + 50, 'acreditado';
  begin perform public.gana_bienvenida_reclamar(); ok := false; exception when others then ok := sqlerrm = 'already_claimed'; end;
  assert ok, 'sólo una vez';
  assert (public.gana_bienvenida_estado() ->> 'cobrada')::boolean, 'queda marcada';
  raise notice 'PLAYPAGA BIENVENIDA OK';
end $$;
