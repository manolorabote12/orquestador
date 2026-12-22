-- Pruebas: ranking semanal (orden, puesto propio, solo esta semana, sin monedas).
do $$
declare a uuid; b uuid; r jsonb; antes bigint;
begin
  insert into auth.users (email, email_confirmed_at, created_at) values ('ana.rank@example.com', now(), now() - interval '9 days') returning id into a;
  insert into auth.users (email, email_confirmed_at, created_at) values ('beto.rank@example.com', now(), now() - interval '9 days') returning id into b;
  insert into public.gana_logros (user_id, juego, nivel, monedas) values (a, 'pp-x', 1, 3), (a, 'pp-x', 2, 3), (b, 'pp-y', 1, 3);
  insert into public.gana_logros (user_id, juego, nivel, monedas, created_at) values (b, 'pp-y', 2, 3, now() - interval '8 days'), (b, 'pp-y', 3, 3, now() - interval '8 days');
  select coalesce(sum(monedas), 0) into antes from public.gana_movimientos where user_id = b;
  perform set_config('request.jwt.claim.sub', b::text, true);
  r := public.gana_ranking_semana();
  assert (r -> 'yo' ->> 'niveles')::int = 1, 'a Beto solo le cuenta esta semana: ' || r::text;
  assert (select (x ->> 'puesto')::int from jsonb_array_elements(r -> 'top') x where x ->> 'quien' = 'A*** #' || substr(md5(a::text), 1, 4))
    < (r -> 'yo' ->> 'puesto')::int, 'Ana por delante de Beto';
  assert (select count(*) from jsonb_array_elements(r -> 'top') x where (x ->> 'yo')::boolean) = 1, 'marca mi fila una vez';
  assert (select coalesce(sum(monedas), 0) from public.gana_movimientos where user_id = b) = antes, 'no da monedas';
  raise notice 'PLAYPAGA RANKING OK';
end $$;
