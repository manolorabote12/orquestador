\set ON_ERROR_STOP 1
-- PlayPaga: niveles, jugar por tiempo, ofertas propias, misiones y proveedores preconfigurados.
do $$
declare
  u uuid; v uuid; r jsonb; ses bigint; n integer; e text;
begin
  update public.settings set value = 0 where key = 'gana_bonus_primera_pct'; -- estas pruebas son de antes del +50 % de bienvenida
  insert into auth.users (email, email_confirmed_at, created_at) values ('pp.uno@example.com', now(), now() - interval '10 days') returning id into u;
  insert into auth.users (email, email_confirmed_at, created_at) values ('pp.dos@example.com', now(), now() - interval '10 days') returning id into v;

  -- 1 - Niveles: en Bronce no hay extra; al pasar a Plata, cada oferta lleva +5 % aparte (y se anula con ella).
  perform public.gana_acreditar(u, 900, 'oferta', 'torox', 'n-1');
  assert (select count(*) from public.gana_movimientos where user_id = u and tipo = 'nivel') = 0, 'bronce sin extra';
  update public.gana_saldos set ganado = 12000 where user_id = u;
  perform public.gana_acreditar(u, 600, 'oferta', 'torox', 'n-2');
  assert (select monedas from public.gana_movimientos where user_id = u and tipo = 'nivel') = 30, 'plata: 5 % de 600';
  assert (select disponible from public.gana_saldos where user_id = u) = 1530, (select disponible from public.gana_saldos where user_id = u)::text;
  perform public.gana_anular('torox', 'n-2');
  assert (select disponible from public.gana_saldos where user_id = u) = 900, 'oferta y extra anulados';
  assert (public.gana_nivel(60000) ->> 'nivel') = 'oro' and (public.gana_nivel(10) ->> 'falta')::int = 9990, 'niveles';

  -- 2 - Jugar por tiempo: latidos demasiado seguidos o sin toques no cuentan; cada minuto paga; tope diario.
  perform set_config('request.jwt.claim.sub', u::text, true);
  ses := (public.gana_jugar_empezar('Gata Ramen') ->> 'sesion')::bigint;
  r := public.gana_jugar_latido(ses, 10);
  assert not (r ->> 'contado')::boolean, 'latido inmediato no cuenta';
  update public.gana_sesiones set ultimo = now() - interval '30 seconds' where id = ses;
  r := public.gana_jugar_latido(ses, 0);
  assert not (r ->> 'contado')::boolean, 'sin toques no cuenta';
  for n in 1..2 loop
    update public.gana_sesiones set ultimo = now() - interval '30 seconds' where id = ses;
    r := public.gana_jugar_latido(ses, 12);
  end loop;
  assert (r ->> 'monedas')::int = 1 and (r ->> 'minutos_hoy')::int = 1, r::text;
  update public.gana_sesiones set ultimo = now() - interval '10 minutes' where id = ses;
  r := public.gana_jugar_latido(ses, 12);
  assert not (r ->> 'contado')::boolean, 'tras 10 min parado no cuenta';
  -- Tope: con 59 minutos ya pagados hoy, solo paga 1 más.
  update public.gana_sesiones set pagados = 59, segundos = 59 * 60 where id = ses;
  update public.gana_sesiones set ultimo = now() - interval '60 seconds', segundos = segundos + 60 where id = ses;
  r := public.gana_jugar_latido(ses, 12);
  update public.gana_sesiones set ultimo = now() - interval '60 seconds', segundos = segundos + 60 where id = ses;
  r := public.gana_jugar_latido(ses, 12);
  assert (r ->> 'minutos_hoy')::int >= 60 and (select coalesce(sum(monedas), 0) from public.gana_movimientos where user_id = u and tipo = 'juego') <= 60, r::text;
  -- Otra sesión cierra la anterior.
  perform public.gana_jugar_empezar('Otro');
  begin
    perform public.gana_jugar_latido(ses, 12);
    raise exception 'debia fallar';
  exception when others then assert sqlerrm like '%no_session%', sqlerrm; end;

  -- 3 - Ofertas propias: la de Orquestador se comprueba sola; por código; manual con aprobación.
  begin
    perform public.gana_propia_reclamar('orq_primer_juego');
    raise exception 'debia fallar';
  exception when others then assert sqlerrm like '%not_completed%', sqlerrm; end;
  insert into public.projects (user_id, title, spec) values (u, 'Mi juego', '{}'::jsonb);
  r := public.gana_propia_reclamar('orq_primer_juego');
  assert r ->> 'estado' = 'aprobada' and (r ->> 'monedas')::int = 500, r::text;
  begin
    perform public.gana_propia_reclamar('orq_primer_juego');
    raise exception 'debia fallar';
  exception when others then assert sqlerrm like '%already_done%', sqlerrm; end;
  insert into public.gana_propias (id, titulo, descripcion, monedas, verificacion, codigo) values ('cod', 'Código', 'x', 100, 'codigo', 'PLAY2026');
  insert into public.gana_propias (id, titulo, descripcion, monedas, verificacion) values ('man', 'Manual', 'x', 300, 'manual');
  begin
    perform public.gana_propia_reclamar('cod', 'nope');
    raise exception 'debia fallar';
  exception when others then assert sqlerrm like '%bad_code%', sqlerrm; end;
  assert public.gana_propia_reclamar('cod', ' play2026 ') ->> 'estado' = 'aprobada', 'código';
  assert public.gana_propia_reclamar('man', 'captura: https://x/y.png') ->> 'estado' = 'pendiente', 'manual pendiente';
  r := public.gana_propia_resolver((select id from public.gana_propias_hechas where oferta = 'man'), true);
  assert (select count(*) from public.gana_movimientos where user_id = u and tipo = 'propia') = 3, 'tres propias abonadas';
  assert jsonb_array_length(public.gana_propias_lista()) = 3, 'lista';
  assert public.gana_propias_lista()::text not like '%PLAY2026%', 'el código no se ve';

  -- 4 - Misiones: progreso real, premio fijo, una vez por periodo.
  perform set_config('request.jwt.claim.sub', v::text, true);
  begin
    perform public.gana_mision_reclamar('d_anuncios');
    raise exception 'debia fallar';
  exception when others then assert sqlerrm like '%not_completed%', sqlerrm; end;
  for n in 1..5 loop perform public.gana_anuncio_visto(v, 'pp-ad-' || n); end loop;
  r := public.gana_mision_reclamar('d_anuncios');
  assert (r ->> 'monedas')::int = 15, r::text;
  begin
    perform public.gana_mision_reclamar('d_anuncios');
    raise exception 'debia fallar';
  exception when others then assert sqlerrm like '%already_claimed%', sqlerrm; end;
  r := public.gana_misiones_lista();
  assert (select bool_or((x ->> 'reclamada')::boolean) from jsonb_array_elements(r) x where x ->> 'id' = 'd_anuncios'), r::text;
  assert (select (x ->> 'progreso')::int from jsonb_array_elements(r) x where x ->> 'id' = 'd_anuncios') = 5, r::text;

  -- 5 - Proveedores preconfigurados: inactivos y sin secreto (no salen en la app hasta configurarlos).
  assert (select count(*) from public.gana_proveedores where id in ('torox', 'revu', 'ayet', 'adgem', 'bitlabs', 'cpx')) = 6, 'presets';
  assert (select count(*) from public.gana_proveedores where id in ('torox', 'revu', 'adgem', 'bitlabs', 'cpx') and not activo and secreto is null) = 5, 'inactivos sin secreto';
  assert (public.gana_estado_extra() -> 'nivel' ->> 'nivel') = 'bronce', 'estado extra';
  raise notice 'PLAYPAGA OK';
end;
$$;
update public.settings set value = 50 where key = 'gana_bonus_primera_pct';
