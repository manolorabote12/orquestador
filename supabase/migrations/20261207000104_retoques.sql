-- 104 retoques a mano (7 dic 2026): el dueño de una web o app cambia textos, datos de contacto y fotos desde la app,
-- sin IA y sin tuercas. La fábrica los aplica sobre la fuente y sale una versión nueva (fabrica/web/retoque.py).
-- Lo encola la función «retoque» (que antes revisa las fotos subidas) con la clave de servicio.
insert into public.pricing (kind, label, credits, max_per_day, est_cost_usd, enabled) values
  ('creacion_retoque', 'Retoques a mano de una web o app (gratis)', 0, 30, 0.01, true)
on conflict (kind) do update set label = excluded.label, credits = 0, est_cost_usd = excluded.est_cost_usd, enabled = true;

create or replace function public.queue_retoque(p_user uuid, p_project uuid, p_retoque jsonb)
returns table(job_id uuid, credits_left integer, cost integer)
language plpgsql security definer set search_path = public as $$
declare
  v_proj public.projects%rowtype;
  v_formato text;
  v_idea text;
  r record;
begin
  if p_retoque is null or jsonb_typeof(p_retoque) <> 'object' or char_length(p_retoque::text) > 60000 then raise exception 'bad_idea'; end if;
  if jsonb_array_length(coalesce(p_retoque -> 'textos', '[]'::jsonb)) + jsonb_array_length(coalesce(p_retoque -> 'fotos', '[]'::jsonb)) = 0 then
    raise exception 'bad_idea';
  end if;
  select * into v_proj from public.projects where id = p_project and user_id = p_user for update;
  if not found then raise exception 'project_not_found'; end if;
  v_formato := coalesce(v_proj.spec ->> 'formato', v_proj.files ->> 'formato');
  if v_formato not in ('web', 'app') or coalesce(v_proj.files ->> 'fuente', '') = '' then raise exception 'unknown_kind'; end if;
  if exists (select 1 from public.jobs where project_id = p_project and status in ('queued', 'running')) then
    raise exception 'project_busy';
  end if;
  select pv.prompt into v_idea from public.project_versions pv where pv.project_id = p_project order by pv.version limit 1;
  v_idea := coalesce(nullif(v_idea, ''), v_proj.spec ->> 'resumen', v_proj.title);
  select * into r from public.reserve_job(p_user, 'creacion_retoque', jsonb_build_object(
    'idea', v_idea, 'modo', v_formato, 'cambio', 'Retoques a mano', 'instruccion', 'Retoques a mano', 'retoque', p_retoque,
    'entrevista', coalesce(v_proj.spec -> 'entrevista', '{}'::jsonb)));
  update public.jobs set kind = 'game', status = 'queued', project_id = p_project where id = r.job_id;
  return query select r.job_id, r.credits_left, r.cost;
end;
$$;
revoke all on function public.queue_retoque(uuid, uuid, jsonb) from public, anon, authenticated;
grant execute on function public.queue_retoque(uuid, uuid, jsonb) to service_role;
