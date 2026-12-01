\set ON_ERROR_STOP 1
do $$
declare
  u uuid; p uuid; q uuid; r record; j record;
begin
  insert into auth.users (email, email_confirmed_at) values ('and@x.com', now()) returning id into u;
  update public.profiles set credits = 500 where id = u;
  update public.pricing set enabled = true where kind = 'creacion_android';
  insert into public.projects (user_id, title, spec, files, version) values (u, 'Pádel Club', '{}'::jsonb,
    '{"formato":"app","sitio":"s.zip"}'::jsonb, 1) returning id into p;
  insert into public.projects (user_id, title, spec, files, version) values (u, 'Web', '{}'::jsonb, '{"formato":"web"}'::jsonb, 1) returning id into q;
  begin perform public.queue_android(u, p); raise exception 'debia fallar';
  exception when others then assert sqlerrm like '%play_setup_missing%', sqlerrm; end;
  insert into public.play_cuentas (user_id, estudio, correo) values (u, 'Daniel Studio', 'd@x.com');
  begin perform public.queue_android(u, q); raise exception 'debia fallar';
  exception when others then assert sqlerrm like '%not_an_app%', sqlerrm; end;
  begin perform public.queue_android(u, p); raise exception 'debia fallar';
  exception when others then assert sqlerrm like '%not_published%', sqlerrm; end;
  update public.projects set files = files || '{"publicada":{"url":"https://x.github.io/w/s/padel-ab12/","slug":"padel-ab12"}}'::jsonb where id = p;
  select * into r from public.queue_android(u, p);
  select * into j from public.claim_game_job('fabrica-1');
  assert j.kind = 'creacion_android' and j.detail ->> 'url' = 'https://x.github.io/w/s/padel-ab12/' and (j.detail ->> 'version_code')::int = 1
    and j.detail ->> 'estudio' = 'Daniel Studio', j::text;
  perform public.complete_android_job(j.job_id, 0.01, '{"aab":"a.aab","apk":"a.apk","paquete":"com.danielstudio.padelab12","version_code":1,"huella":"AA"}'::jsonb);
  assert (select files -> 'android' ->> 'paquete' from public.projects where id = p) = 'com.danielstudio.padelab12';
  -- La segunda vez sube el número de versión y conserva el paquete.
  select * into r from public.queue_android(u, p);
  select * into j from public.claim_game_job('fabrica-1');
  assert (j.detail ->> 'version_code')::int = 2 and j.detail ->> 'paquete' = 'com.danielstudio.padelab12', j::text;
  raise notice 'ANDROID APPS OK';
end $$;
select 'ANDROID APPS OK';
