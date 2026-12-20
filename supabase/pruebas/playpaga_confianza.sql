-- Pruebas: cobro rápido para usuarios de confianza.
do $$
declare u uuid; n int; e text;
begin
  insert into auth.users (email, email_confirmed_at, created_at) values ('confianza.gana@example.com', now(), now() - interval '40 days') returning id into u;
  -- Sin retiros: una oferta de 2000 se retiene
  perform public.gana_acreditar(u, 2000, 'oferta', 'torox', 'c-1', 'Juego A - nivel 5');
  select estado into e from public.gana_movimientos where ref_externa = 'c-1';
  assert e = 'retenido', 'sin confianza se retiene';
  -- Con 3 retiros pagados: la siguiente llega al momento
  insert into public.gana_retiros (user_id, monedas, cent, metodo, destino, estado)
    select u, 5000, 500, 'paypal', 'a@b.es', 'pagado' from generate_series(1, 3);
  assert public.gana_de_confianza(u), 'ya es de confianza';
  perform public.gana_acreditar(u, 2000, 'oferta', 'torox', 'c-2', 'Juego A - nivel 10');
  select estado into e from public.gana_movimientos where ref_externa = 'c-2';
  assert e = 'hecho', 'de confianza no espera';
  -- Las muy grandes siguen esperando
  perform public.gana_acreditar(u, 8000, 'oferta', 'torox', 'c-3', 'Juego B - nivel 50');
  select estado into e from public.gana_movimientos where ref_externa = 'c-3';
  assert e = 'retenido', 'grandes esperan';
  -- Una anulación le quita la confianza
  perform public.gana_anular('torox', 'c-3');
  assert not public.gana_de_confianza(u), 'anulada quita confianza';
  raise notice 'PLAYPAGA CONFIANZA OK';
end $$;
