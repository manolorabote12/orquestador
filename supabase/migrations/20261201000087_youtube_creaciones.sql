-- Subir creaciones a YouTube (1 dic): el vídeo narrado, el vídeo con la letra de una canción o el vídeo-cuento,
-- al canal del usuario (el mismo permiso que los vídeos de los juegos). Gratis: lo paga la cuota de YouTube.
-- La app encola 'creacion_youtube' (función subir-youtube) -> la fábrica lo sube (marketing/youtube.py, con
-- «contenido sintético» declarado) -> complete_youtube_job guarda {id, url, privacidad} en projects.files.youtube.

insert into public.pricing (kind, label, credits, max_per_day, est_cost_usd, enabled) values
  ('creacion_youtube', 'Subir a YouTube', 0, 10, 0.002, true)
on conflict (kind) do update
  set label = excluded.label, credits = excluded.credits, max_per_day = excluded.max_per_day,
      est_cost_usd = excluded.est_cost_usd, enabled = excluded.enabled;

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
  if coalesce(v_files ->> 'formato', '') not in ('video', 'cancion', 'libro') or coalesce(v_files ->> 'video', '') = '' then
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

create or replace function public.complete_youtube_job(p_job uuid, p_cost_usd numeric, p_files jsonb)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_job public.jobs%rowtype;
  v_version integer;
begin
  select * into v_job from public.jobs where id = p_job and status = 'running' and kind = 'creacion_youtube' for update;
  if not found then raise exception 'job_not_running'; end if;
  update public.projects
     set files = coalesce(files, '{}'::jsonb) || jsonb_build_object('youtube', p_files), updated_at = now()
   where id = v_job.project_id
  returning version into v_version;
  update public.project_versions
     set files = coalesce(files, '{}'::jsonb) || jsonb_build_object('youtube', p_files)
   where project_id = v_job.project_id and version = v_version;
  update public.jobs set result = jsonb_build_object('youtube', p_files) where id = p_job;
  perform public.finish_job(p_job, p_cost_usd, null, null, 3);
end;
$$;

create or replace function public.claim_game_job(p_worker text)
returns table (job_id uuid, user_id uuid, kind text, project_id uuid, idea text, detail jsonb, project_files jsonb, project_version integer)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_id uuid;
begin
  if public.fabrica_pausada() then return; end if;
  select j.id into v_id from public.jobs j
    left join public.profiles pr on pr.id = j.user_id
   where j.kind in ('game', 'game_change', 'game_restore', 'game_marketing', 'game_publish', 'game_mod', 'game_preview', 'game_pc', 'creacion_youtube')
     and j.status = 'queued'
   order by (j.kind = 'game_preview') desc, coalesce(pr.plan_hasta > now(), false) desc, j.created_at
   for update of j skip locked
   limit 1;
  if v_id is null then return; end if;
  update public.jobs set status = 'running', started_at = now(), worker = left(p_worker, 80) where id = v_id;
  return query
    select j.id, j.user_id, j.kind, j.project_id, j.detail ->> 'idea', j.detail, p.files, p.version
      from public.jobs j left join public.projects p on p.id = j.project_id
     where j.id = v_id;
end;
$$;

revoke all on function public.queue_youtube(uuid, uuid, text) from public, anon, authenticated;
grant execute on function public.queue_youtube(uuid, uuid, text) to service_role;
revoke all on function public.complete_youtube_job(uuid, numeric, jsonb) from public, anon, authenticated;
grant execute on function public.complete_youtube_job(uuid, numeric, jsonb) to service_role;
revoke all on function public.claim_game_job(text) from public, anon, authenticated;
grant execute on function public.claim_game_job(text) to service_role;
