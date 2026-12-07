-- 109 cambios dentro de la app (7 dic): sobre una creación hecha, cambios a mano (textos, títulos: gratis, sin IA) y
-- cambios de una parte con IA (reescribir un capítulo, otra portada o ilustración) por pocas tuercas, en vez de
-- rehacerla entera. La fábrica parte de lo entregado y saca una versión nueva (trabajador.py, atender_<formato>).
insert into public.pricing (kind, label, credits, max_per_day, est_cost_usd, enabled) values
  ('creacion_ajuste', 'Cambios a mano en una creación (gratis)', 0, 40, 0.01, true),
  ('creacion_ajuste_texto', 'Reescribir una parte con IA', 25, 30, 0.10, true),
  ('creacion_ajuste_imagen', 'Otra imagen con IA', 10, 30, 0.04, true)
on conflict (kind) do update set label = excluded.label, credits = excluded.credits, max_per_day = excluded.max_per_day,
  est_cost_usd = excluded.est_cost_usd, enabled = true;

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
  -- Formatos con cambios en la fábrica (se añaden según se hacen): libro, cómic y cuento.
  if v_formato not in ('obra', 'comic', 'libro') then raise exception 'unknown_kind'; end if;
  if exists (select 1 from public.jobs where project_id = p_project and status in ('queued', 'running')) then
    raise exception 'project_busy';
  end if;
  v_texto := coalesce(p_ajuste -> 'reescribir' ->> 'instruccion', '') <> '';
  v_imagen := coalesce(p_ajuste -> 'portada' ->> 'instruccion', p_ajuste -> 'imagen' ->> 'instruccion', p_ajuste -> 'ilustracion' ->> 'instruccion', '') <> '';
  if not v_texto and not v_imagen and jsonb_array_length(coalesce(p_ajuste -> 'textos', '[]'::jsonb)) = 0
     and coalesce(p_ajuste -> 'datos', '{}'::jsonb) = '{}'::jsonb and coalesce(p_ajuste ->> 'preparar', '') <> 'true' then
    raise exception 'bad_idea';
  end if;
  -- El precio: lo que use IA (reescribir incluye también una imagen nueva si se pide); lo hecho a mano es gratis.
  v_kind := case when v_texto then 'creacion_ajuste_texto' when v_imagen then 'creacion_ajuste_imagen' else 'creacion_ajuste' end;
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
revoke all on function public.queue_ajuste(uuid, jsonb) from public, anon;
grant execute on function public.queue_ajuste(uuid, jsonb) to authenticated;
