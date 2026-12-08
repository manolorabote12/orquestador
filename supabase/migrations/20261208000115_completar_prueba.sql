-- 115 (8 dic): de la prueba rápida al juego completo. El estudio parte del proyecto de la prueba (no empieza de cero)
-- y lo lleva a juego publicable: contenido, pulido, críticas, APK, ficha y tráiler. Sale como versión nueva del mismo juego.
insert into public.pricing (kind, label, credits, max_per_day, est_cost_usd, enabled) values
  ('game_completar', 'Pasar una prueba rápida a juego completo', 150, 5, 4.00, true)
on conflict (kind) do update set label = excluded.label, credits = excluded.credits, max_per_day = excluded.max_per_day,
  est_cost_usd = excluded.est_cost_usd, enabled = true;

create or replace function public.queue_completar_juego(p_project uuid)
returns table(job_id uuid, credits_left integer, cost integer)
language plpgsql security definer set search_path = public as $$
declare
  v_user uuid := auth.uid();
  v_proj public.projects%rowtype;
  v_idea text;
  r record;
begin
  if v_user is null then raise exception 'not_authenticated'; end if;
  select * into v_proj from public.projects where id = p_project and user_id = v_user for update;
  if not found then raise exception 'project_not_found'; end if;
  if coalesce(v_proj.files ->> 'libre', '') <> 'true' then raise exception 'unknown_kind'; end if;
  if exists (select 1 from public.jobs where project_id = p_project and status in ('queued', 'running')) then
    raise exception 'project_busy';
  end if;
  select pv.prompt into v_idea from public.project_versions pv where pv.project_id = p_project order by pv.version limit 1;
  v_idea := coalesce(nullif(v_idea, ''), v_proj.spec ->> 'resumen', v_proj.title);
  select * into r from public.reserve_job(v_user, 'game_completar', jsonb_build_object(
    'idea', v_idea, 'modo', 'libre', 'completar', true,
    'cambio', 'Convierte esta prueba rápida en el juego completo y publicable: más contenido (niveles, enemigos, objetos, progresión guardada), todo el arte pintado, música y sonidos, jugo, textos en 3 idiomas, anuncios entre niveles y pulido. Respeta lo que ya funciona y su estética.',
    'entrevista', coalesce(v_proj.spec -> 'entrevista', '{}'::jsonb)));
  update public.jobs set kind = 'game', status = 'queued', project_id = p_project where id = r.job_id;
  return query select r.job_id, r.credits_left, r.cost;
end;
$$;

grant execute on function public.queue_completar_juego(uuid) to authenticated;
