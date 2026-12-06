-- Pedir un cambio a cualquier creación (6 dic). Webs y apps: se toca lo que hay (precio de cambio). Canciones,
-- vídeos, libros, cómics, pódcast y arte: la receta se rehace guiada por el cambio (mismo precio que crearla,
-- porque se vuelve a componer, pintar o grabar). Siempre sale como versión nueva del mismo proyecto.
create or replace function public.queue_cambio_creacion(p_project uuid, p_instruccion text)
returns table(job_id uuid, credits_left integer, cost integer)
language plpgsql security definer set search_path = public as $$
declare
  v_user uuid := auth.uid();
  v_proj public.projects%rowtype;
  v_formato text;
  v_kind text;
  v_idea text;
  r record;
begin
  if v_user is null then raise exception 'not_authenticated'; end if;
  if char_length(btrim(coalesce(p_instruccion, ''))) not between 5 and 1200 then raise exception 'bad_idea'; end if;
  select * into v_proj from public.projects where id = p_project and user_id = v_user for update;
  if not found then raise exception 'project_not_found'; end if;
  v_formato := coalesce(v_proj.spec ->> 'formato', v_proj.files ->> 'formato');
  if v_formato not in ('web', 'app', 'cancion', 'video', 'libro', 'comic', 'obra', 'arte', 'podcast') then raise exception 'unknown_kind'; end if;
  if exists (select 1 from public.jobs where project_id = p_project and status in ('queued', 'running')) then
    raise exception 'project_busy';
  end if;
  v_kind := case when v_formato in ('web', 'app') then 'creacion_cambio'
                 when v_formato = 'video' and lower(coalesce(v_proj.spec -> 'entrevista' ->> 'duracion', '')) like '%min%' then 'creacion_video_largo'
                 else 'creacion_' || v_formato end;
  -- La idea de origen (la de la primera versión) guía el rehacer; si no está, el resumen.
  select pv.prompt into v_idea from public.project_versions pv where pv.project_id = p_project order by pv.version limit 1;
  v_idea := coalesce(nullif(v_idea, ''), v_proj.spec ->> 'resumen', v_proj.title);
  select * into r from public.reserve_job(v_user, v_kind, jsonb_build_object(
    'idea', v_idea, 'modo', v_formato, 'cambio', btrim(p_instruccion), 'instruccion', btrim(p_instruccion),
    'entrevista', coalesce(v_proj.spec -> 'entrevista', '{}'::jsonb)));
  update public.jobs set kind = 'game', status = 'queued', project_id = p_project where id = r.job_id;
  return query select r.job_id, r.credits_left, r.cost;
end;
$$;

revoke all on function public.queue_cambio_creacion(uuid, text) from public, anon;
grant execute on function public.queue_cambio_creacion(uuid, text) to authenticated;
