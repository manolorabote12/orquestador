-- Pódcast (5 dic): episodio con dos voces que conversan (fabrica/podcast/estudio_podcast.py): MP3 a -16 LUFS, portada
-- 3000 px, vídeo para YouTube, transcripción y notas con capítulos. Misma cola que las creaciones (detail.modo = podcast).
-- También se puede subir a YouTube y tiene el margen largo de las creaciones. Nace apagado hasta probarlo con la IA de texto.
insert into public.pricing (kind, label, credits, max_per_day, est_cost_usd, enabled) values
  ('creacion_podcast', 'Pódcast (episodio de 3 a 15 minutos con dos voces)', 40, 6, 0.60, false)
on conflict (kind) do nothing;

create or replace function public.queue_creacion(p_user uuid, p_formato text, p_idea text, p_entrevista jsonb default '{}'::jsonb)
returns table (job_id uuid, credits_left integer, cost integer)
language plpgsql
security definer
set search_path = public
as $$
declare
  r record;
  v_kind text;
  v_dur text := lower(replace(coalesce(p_entrevista ->> 'duracion', ''), ' ', ''));
begin
  if p_formato not in ('web', 'app', 'flujo', 'cancion', 'video', 'libro', 'comic', 'obra', 'arte', 'podcast') then raise exception 'unknown_kind'; end if;
  if char_length(coalesce(p_idea, '')) not between 15 and 1500 then raise exception 'bad_idea'; end if;
  if p_entrevista is null or jsonb_typeof(p_entrevista) <> 'object' or char_length(p_entrevista::text) > 4000 then
    raise exception 'bad_idea';
  end if;
  v_kind := 'creacion_' || p_formato;
  -- Lo mismo que lee la fábrica (video/estudio_video.py, tramo_duracion): «1-2 min», «2-3 min», «3-5 min».
  if p_formato = 'video' and v_dur like '%min%' then v_kind := 'creacion_video_largo'; end if;
  select * into r from public.reserve_job(p_user, v_kind, jsonb_build_object('idea', p_idea, 'modo', p_formato, 'entrevista', p_entrevista));
  if (select count(*) from public.jobs where user_id = p_user and kind = 'game' and detail ->> 'modo' = p_formato
        and created_at >= date_trunc('day', now()))
     >= (select max_per_day from public.pricing where kind = v_kind) then
    raise exception 'daily_limit';
  end if;
  update public.jobs set kind = 'game', status = 'queued' where id = r.job_id;
  return query select r.job_id, r.credits_left, r.cost;
end;
$$;

create or replace function public.expire_stuck_jobs()
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  r record;
  n integer := 0;
  largos text[] := array['game', 'game_change', 'game_restore', 'game_marketing', 'game_publish', 'game_ios', 'game_mod', 'game_pc',
                         'creacion_android', 'creacion_videoclip'];
begin
  for r in select id, est_cost_usd from public.jobs
            where status = 'running' and not (kind = any (largos))
              and created_at < now() - interval '10 minutes'
  loop
    perform public.fail_job(r.id, 'timeout', r.est_cost_usd, true);
    n := n + 1;
  end loop;
  for r in select id, est_cost_usd from public.jobs
            where status = 'running' and kind = any (largos)
              and started_at < now() - make_interval(mins => case
                when kind = 'creacion_videoclip' or (kind = 'game' and detail ->> 'modo' in ('video', 'comic', 'obra', 'libro', 'cancion', 'podcast'))
                  then public.setting('creacion_timeout_minutes')::int
                else public.setting('game_timeout_minutes')::int end)
  loop
    perform public.fail_job(r.id, 'timeout', r.est_cost_usd, true);
    n := n + 1;
  end loop;
  for r in select id, user_id, cost from public.jobs
            where status = 'queued'
              and created_at < now() - make_interval(mins => public.setting('queue_timeout_minutes')::int)
            for update skip locked
  loop
    if r.cost > 0 then
      update public.profiles set credits = credits + r.cost where id = r.user_id;
      insert into public.credit_ledger (user_id, amount, reason, ref) values (r.user_id, r.cost, 'refund', r.id::text);
    end if;
    update public.jobs set status = 'failed', finished_at = now(), error = 'queue_timeout',
           provider_cost_usd = 0, refunded = true
     where id = r.id;
    n := n + 1;
  end loop;
  return n;
end;
$$;

create or replace function public.queue_youtube(p_user uuid, p_project uuid, p_privacidad text)
returns table (job_id uuid, credits_left integer, cost integer)
language plpgsql
security definer
set search_path = public
as $$
declare
  r record;
  v_files jsonb;
  v_titulo text;
begin
  if p_privacidad not in ('oculto', 'publico') then raise exception 'bad_youtube'; end if;
  if not exists (select 1 from public.youtube_cuentas where user_id = p_user) then raise exception 'youtube_not_connected'; end if;
  select files, title into v_files, v_titulo from public.projects where id = p_project and user_id = p_user;
  if not found then raise exception 'project_not_found'; end if;
  if coalesce(v_files ->> 'formato', '') not in ('video', 'cancion', 'libro', 'podcast') or coalesce(v_files ->> 'video', '') = '' then
    raise exception 'no_video';
  end if;
  if exists (select 1 from public.jobs where project_id = p_project and status in ('queued', 'running')) then
    raise exception 'project_busy';
  end if;
  select * into r from public.reserve_job(p_user, 'creacion_youtube', jsonb_build_object('privacidad', p_privacidad, 'titulo', v_titulo));
  update public.jobs set status = 'queued', project_id = p_project where id = r.job_id;
  return query select r.job_id, r.credits_left, r.cost;
end;
$$;

revoke all on function public.queue_creacion(uuid, text, text, jsonb) from public, anon, authenticated;
grant execute on function public.queue_creacion(uuid, text, text, jsonb) to service_role;
revoke all on function public.queue_youtube(uuid, uuid, text) from public, anon, authenticated;
grant execute on function public.queue_youtube(uuid, uuid, text) to service_role;
