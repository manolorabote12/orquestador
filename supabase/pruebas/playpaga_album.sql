-- Pruebas: álbum de cromos (cromo al nivel 5, premio fijo cada 10 cromos, una sola vez).
do $$
declare u uuid; r jsonb; ok boolean; i int;
begin
  insert into auth.users (email, email_confirmed_at, created_at) values ('album@example.com', now(), now() - interval '20 days') returning id into u;
  perform set_config('request.jwt.claim.sub', u::text, true);
  for i in 1..9 loop insert into public.gana_logros (user_id, juego, nivel, monedas) values (u, 'pp-j' || i, 5, 3); end loop;
  insert into public.gana_logros (user_id, juego, nivel, monedas) values (u, 'pp-j10', 4, 3), (u, 'otro-juego', 50, 0);
  r := public.gana_album();
  assert (r -> 'niveles' ->> 'pp-j1')::int = 5 and r -> 'niveles' -> 'otro-juego' is null, 'niveles: ' || r::text;
  begin perform public.gana_album_reclamar(1); ok := false; exception when others then ok := sqlerrm = 'not_completed'; end;
  assert ok, '9 cromos no bastan (el nivel 4 no cuenta)';
  insert into public.gana_logros (user_id, juego, nivel, monedas) values (u, 'pp-j10', 5, 3);
  r := public.gana_album_reclamar(1);
  assert (r ->> 'monedas')::int = 100, 'premio del tramo 1';
  begin perform public.gana_album_reclamar(1); ok := false; exception when others then ok := sqlerrm = 'already_claimed'; end;
  assert ok, 'tramo cobrado una vez';
  begin perform public.gana_album_reclamar(2); ok := false; exception when others then ok := sqlerrm = 'not_completed'; end;
  assert ok, 'tramo 2 sin 20 cromos';
  assert public.gana_album() -> 'cobrados' = '[1]'::jsonb, 'cobrados';
  raise notice 'PLAYPAGA ALBUM OK';
end $$;
