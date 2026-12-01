-- Juegos de PC (1 dic): versión de Windows, Linux y navegador de un juego hecho para el móvil.
-- La app encola 'game_pc' (función version-pc) -> la fábrica exporta con Godot (fabrica/pc/preparar_pc.py)
-- -> complete_pc_job guarda los .zip en projects.files.pc (y en la versión actual).
-- Precio apagado hasta probarlo de verdad en la fábrica.

insert into public.pricing (kind, label, credits, max_per_day, est_cost_usd, enabled) values
  ('game_pc', 'Versión de PC (Windows, Linux y navegador)', 10, 6, 0.020, false)
on conflict (kind) do update
  set label = excluded.label, credits = excluded.credits, max_per_day = excluded.max_per_day,
      est_cost_usd = excluded.est_cost_usd;

create or replace function public.queue_pc(p_user uuid, p_project uuid)
returns table (job_id uuid, credits_left integer, cost integer)
language plpgsql
security definer
set search_path = public
as $$
declare
  r record;
  v_version integer;
  v_files jsonb;
begin
  select version, files into v_version, v_files from public.projects where id = p_project and user_id = p_user;
  if not found then raise exception 'project_not_found'; end if;
  if coalesce(v_files ->> 'proyecto', '') = '' then raise exception 'not_a_game'; end if;
  if exists (select 1 from public.jobs where project_id = p_project and status in ('queued', 'running')) then
    raise exception 'project_busy';
  end if;
  select * into r from public.reserve_job(p_user, 'game_pc', jsonb_build_object('version', v_version));
  update public.jobs set status = 'queued', project_id = p_project where id = r.job_id;
  return query select r.job_id, r.credits_left, r.cost;
end;
$$;

create or replace function public.complete_pc_job(p_job uuid, p_cost_usd numeric, p_files jsonb)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_job public.jobs%rowtype;
  v_version integer;
begin
  select * into v_job from public.jobs where id = p_job and status = 'running' and kind = 'game_pc' for update;
  if not found then raise exception 'job_not_running'; end if;
  update public.projects
     set files = coalesce(files, '{}'::jsonb) || jsonb_build_object('pc', p_files), updated_at = now()
   where id = v_job.project_id
  returning version into v_version;
  update public.project_versions
     set files = coalesce(files, '{}'::jsonb) || jsonb_build_object('pc', p_files)
   where project_id = v_job.project_id and version = v_version;
  update public.jobs set result = jsonb_build_object('pc', p_files) where id = p_job;
  perform public.finish_job(p_job, p_cost_usd, null, null, 3);
end;
$$;

-- La fábrica también recoge 'game_pc'.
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
   where j.kind in ('game', 'game_change', 'game_restore', 'game_marketing', 'game_publish', 'game_mod', 'game_preview', 'game_pc')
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

-- Exportar con Godot tarda varios minutos: 'game_pc' cuenta como trabajo largo.
create or replace function public.expire_stuck_jobs()
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  r record;
  n integer := 0;
  largos text[] := array['game', 'game_change', 'game_restore', 'game_marketing', 'game_publish', 'game_ios', 'game_mod', 'game_pc'];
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
              and started_at < now() - make_interval(mins => public.setting('game_timeout_minutes')::int)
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

revoke all on function public.queue_pc(uuid, uuid) from public, anon, authenticated;
grant execute on function public.queue_pc(uuid, uuid) to service_role;
revoke all on function public.complete_pc_job(uuid, numeric, jsonb) from public, anon, authenticated;
grant execute on function public.complete_pc_job(uuid, numeric, jsonb) to service_role;
revoke all on function public.claim_game_job(text) from public, anon, authenticated;
grant execute on function public.claim_game_job(text) to service_role;
