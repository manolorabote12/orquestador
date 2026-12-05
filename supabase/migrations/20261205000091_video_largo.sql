-- Vídeos de hasta 5 minutos (5 dic). Un vídeo de más de un minuto cobra 'creacion_video_largo' (más escenas, más GPU).
-- Y las creaciones largas (vídeo largo, videoclip, cómic, libro) tienen hasta 150 minutos antes de darse por colgadas:
-- con 45 (los juegos) un videoclip de 4 minutos se cortaba (la prueba real de 2 minutos ya tardó 39 de GPU).
insert into public.pricing (kind, label, credits, max_per_day, est_cost_usd, enabled) values
  ('creacion_video_largo', 'Vídeo largo (1 a 5 minutos) para YouTube', 140, 3, 2.50, false)
on conflict (kind) do nothing;

insert into public.settings (key, value) values ('creacion_timeout_minutes', 150)
on conflict (key) do nothing;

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
  if p_formato not in ('web', 'app', 'flujo', 'cancion', 'video', 'libro', 'comic', 'obra', 'arte') then raise exception 'unknown_kind'; end if;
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
                when kind = 'creacion_videoclip' or (kind = 'game' and detail ->> 'modo' in ('video', 'comic', 'obra', 'libro', 'cancion'))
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

revoke all on function public.queue_creacion(uuid, text, text, jsonb) from public, anon, authenticated;
grant execute on function public.queue_creacion(uuid, text, text, jsonb) to service_role;
