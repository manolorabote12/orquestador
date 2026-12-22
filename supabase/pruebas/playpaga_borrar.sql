-- Pruebas: no se borra con cobro pendiente; al borrar, el cobro pagado queda archivado sin datos personales.
do $$
declare u uuid; ok boolean;
begin
  update public.settings set value = 1 where key = 'gana_retiros_activos';
  insert into auth.users (email, email_confirmed_at, created_at) values ('borrar.me@example.com', now(), now() - interval '30 days') returning id into u;
  perform set_config('request.jwt.claim.sub', u::text, true);
  perform public.gana_acreditar(u, 5000, 'ajuste', 'prueba', 'borrar-1', 'Saldo');
  perform public.gana_pedir_retiro(2000, 'paypal', 'borrar@example.com');
  begin perform public.gana_puede_borrar(u); ok := false; exception when others then ok := sqlerrm = 'retiro_pendiente'; end;
  assert ok, 'con cobro pendiente no se puede borrar';
  update public.gana_retiros set estado = 'pagado', cerrado_at = now(), pago_ref = 'PP-123' where user_id = u;
  perform public.gana_puede_borrar(u);
  delete from auth.users where id = u;
  assert not exists (select 1 from public.gana_retiros where user_id = u), 'cobros borrados en cascada';
  assert exists (select 1 from public.gana_retiros_archivo where cent = 200 and pago_ref = 'PP-123' and usuario_hash <> u::text), 'cobro archivado sin el id';
  update public.settings set value = 0 where key = 'gana_retiros_activos';
  raise notice 'PLAYPAGA BORRAR OK';
end $$;
