-- 112 (7 dic): cambios en una canción desde la app. Otra letra u otro estilo se vuelven a cantar (GPU): 50 tuercas;
-- el título es gratis (no se canta otra vez) y otra portada, 10. queue_ajuste admite ya libro, cómic, cuento y canción.
insert into public.pricing (kind, label, credits, max_per_day, est_cost_usd, enabled) values
  ('creacion_ajuste_regrabar', 'Volver a grabar una canción (letra u otro estilo)', 50, 20, 0.20, true)
on conflict (kind) do update set label = excluded.label, credits = excluded.credits, est_cost_usd = excluded.est_cost_usd, enabled = true;

create or replace function public.queue_ajuste(p_project uuid, p_ajuste jsonb)
returns table(job_id uuid, credits_left integer, cost integer)
language plpgsql security definer set search_path = public as $$
declare
  v_user uuid := auth.uid();
  v_proj public.projects%rowtype;
  v_formato text;
  v_idea text;
  v_texto boolean;
  v_imagen boolean;
  v_kind text;
  r record;
begin
  if v_user is null then raise exception 'not_authenticated'; end if;
  if p_ajuste is null or jsonb_typeof(p_ajuste) <> 'object' or char_length(p_ajuste::text) > 400000 then raise exception 'bad_idea'; end if;
  select * into v_proj from public.projects where id = p_project and user_id = v_user for update;
  if not found then raise exception 'project_not_found'; end if;
  v_formato := coalesce(v_proj.spec ->> 'formato', v_proj.files ->> 'formato');
  if v_formato not in ('obra', 'comic', 'libro', 'cancion') then raise exception 'unknown_kind'; end if;
  if exists (select 1 from public.jobs where project_id = p_project and status in ('queued', 'running')) then
    raise exception 'project_busy';
  end if;
  v_texto := coalesce(p_ajuste -> 'reescribir' ->> 'instruccion', '') <> '';
  v_imagen := coalesce(p_ajuste -> 'portada' ->> 'instruccion', p_ajuste -> 'imagen' ->> 'instruccion', p_ajuste -> 'ilustracion' ->> 'instruccion', '') <> '';
  -- Canción: otra letra u otro estilo obligan a volver a cantarla (GPU).
  if coalesce(p_ajuste ->> 'letra', '') <> '' or coalesce(p_ajuste -> 'estilo' ->> 'instruccion', '') <> '' then
    v_kind := 'creacion_ajuste_regrabar';
  end if;
  if v_kind is null and not v_texto and not v_imagen and jsonb_array_length(coalesce(p_ajuste -> 'textos', '[]'::jsonb)) = 0
     and coalesce(p_ajuste -> 'datos', '{}'::jsonb) = '{}'::jsonb and coalesce(p_ajuste ->> 'preparar', '') <> 'true' then
    raise exception 'bad_idea';
  end if;
  v_kind := coalesce(v_kind, case when v_texto then 'creacion_ajuste_texto' when v_imagen then 'creacion_ajuste_imagen' else 'creacion_ajuste' end);
  select pv.prompt into v_idea from public.project_versions pv where pv.project_id = p_project order by pv.version limit 1;
  v_idea := coalesce(nullif(v_idea, ''), v_proj.spec ->> 'resumen', v_proj.title);
  select * into r from public.reserve_job(v_user, v_kind, jsonb_build_object(
    'idea', v_idea, 'modo', v_formato, 'cambio', 'Cambios en la app', 'instruccion', 'Cambios en la app', 'ajuste', p_ajuste,
    'entrevista', coalesce(v_proj.spec -> 'entrevista', '{}'::jsonb)));
  update public.jobs set kind = 'game', status = 'queued', project_id = p_project,
    detail = detail || jsonb_build_object('tuercas', r.cost)
   where id = r.job_id;
  return query select r.job_id, r.credits_left, r.cost;
end;
$$;
