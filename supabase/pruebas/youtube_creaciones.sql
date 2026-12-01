\set ON_ERROR_STOP 1
do $$
declare
  u uuid; p uuid; q uuid; r record; j record;
begin
  insert into auth.users (email, email_confirmed_at) values ('yt@x.com', now()) returning id into u;
  insert into public.projects (user_id, title, spec, files, version) values (u, 'Masa Madre', '{}'::jsonb,
    '{"formato":"cancion","audio":"a.mp3","video":"v.mp4"}'::jsonb, 1) returning id into p;
  insert into public.projects (user_id, title, spec, files, version) values (u, 'Mi web', '{}'::jsonb, '{"formato":"web"}'::jsonb, 1) returning id into q;
  begin perform public.queue_youtube(u, p, 'publico'); raise exception 'debia fallar';
  exception when others then assert sqlerrm like '%youtube_not_connected%', sqlerrm; end;
  insert into public.youtube_cuentas (user_id, refresh_token, canal_id, canal) values (u, 'r', 'c', 'Mi canal');
  begin perform public.queue_youtube(u, q, 'publico'); raise exception 'debia fallar';
  exception when others then assert sqlerrm like '%no_video%', sqlerrm; end;
  begin perform public.queue_youtube(u, p, 'privado'); raise exception 'debia fallar';
  exception when others then assert sqlerrm like '%bad_youtube%', sqlerrm; end;
  select * into r from public.queue_youtube(u, p, 'oculto');
  assert r.cost = 0, 'gratis';
  select * into j from public.claim_game_job('fabrica-1');
  assert j.kind = 'creacion_youtube' and j.detail ->> 'privacidad' = 'oculto' and j.detail ->> 'titulo' = 'Masa Madre', j::text;
  perform public.complete_youtube_job(j.job_id, 0, '{"id":"abc","url":"https://youtu.be/abc","privacidad":"oculto"}'::jsonb);
  assert (select files -> 'youtube' ->> 'id' from public.projects where id = p) = 'abc';
  assert (select files ->> 'audio' from public.projects where id = p) = 'a.mp3', 'no pisa el resto';
  raise notice 'YOUTUBE CREACIONES OK';
end $$;
select 'YOUTUBE CREACIONES OK';
