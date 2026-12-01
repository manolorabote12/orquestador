\set ON_ERROR_STOP 1
do $$
declare
  u uuid; p uuid; q uuid; r record; j record; c int;
begin
  insert into auth.users (email, email_confirmed_at) values ('pc@x.com', now()) returning id into u;
  update public.profiles set credits = 500 where id = u;
  select * into r from public.queue_game(u, 'un gato ninja que salta por tejados de noche');
  select * into r from public.claim_game_job('w1');
  p := public.complete_game_job(r.job_id, 0.1, 10, 'Bigotes', '{"titulo":"Bigotes"}'::jsonb, '{"proyecto":"x.zip","web":"x.pck"}'::jsonb);
  -- Apagado: no se puede encargar.
  update public.pricing set enabled = false where kind = 'game_pc';
  begin perform public.queue_pc(u, p); raise exception 'debia fallar';
  exception when others then assert sqlerrm like '%kind_disabled%', sqlerrm; end;
  update public.pricing set enabled = true where kind = 'game_pc';
  -- Una creación sin proyecto de Godot (p. ej. una canción) no tiene versión de PC.
  insert into public.projects (user_id, title, spec, files, version) values (u, 'Canción', '{}'::jsonb, '{"formato":"cancion"}'::jsonb, 1) returning id into q;
  begin perform public.queue_pc(u, q); raise exception 'debia fallar';
  exception when others then assert sqlerrm like '%not_a_game%', sqlerrm; end;
  select credits into c from public.profiles where id = u;
  select * into r from public.queue_pc(u, p);
  assert (select credits from public.profiles where id = u) = c - (select credits from public.pricing where kind = 'game_pc'), 'cobra el precio';
  begin perform public.queue_pc(u, p); raise exception 'debia fallar';
  exception when others then assert sqlerrm like '%project_busy%', sqlerrm; end;
  select * into j from public.claim_game_job('fabrica-1');
  assert j.kind = 'game_pc' and j.project_id = p and j.project_files ->> 'proyecto' = 'x.zip', j::text;
  perform public.complete_pc_job(j.job_id, 0.01, '{"windows":"w.zip","linux":"l.zip","web":"h.zip"}'::jsonb);
  assert (select files -> 'pc' ->> 'windows' from public.projects where id = p) = 'w.zip', 'guarda la versión de PC';
  assert (select files ->> 'proyecto' from public.projects where id = p) = 'x.zip', 'no pisa el resto';
  assert (select status from public.jobs where id = j.job_id) = 'done';
  raise notice 'PC OK';
end $$;
select 'PC OK';
