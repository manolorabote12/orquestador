-- 118 (14 dic): primera versión rápida de webs y apps, como la prueba rápida de los juegos. Algo que se usa de verdad en
-- unos minutos y por muy poco (web 60, app 90); si gusta, «Hacer la versión completa» parte de ella (no de cero) y cobra
-- solo la diferencia con la completa (web 230, app 310).
insert into public.pricing (kind, label, credits, max_per_day, est_cost_usd, enabled) values
  ('creacion_web_rapida', 'Primera versión rápida de una web', 60, 10, 0.25, true),
  ('creacion_app_rapida', 'Primera versión rápida de una app', 90, 8, 0.35, true),
  ('creacion_web_completar', 'Pasar la primera versión de una web a completa', 230, 6, 1.70, true),
  ('creacion_app_completar', 'Pasar la primera versión de una app a completa', 310, 4, 2.20, true)
on conflict (kind) do update set label = excluded.label, credits = excluded.credits, max_per_day = excluded.max_per_day,
  est_cost_usd = excluded.est_cost_usd, enabled = true;

create or replace function public.queue_creacion(p_user uuid, p_formato text, p_idea text, p_entrevista jsonb default '{}'::jsonb)
returns table (job_id uuid, credits_left integer, cost integer)
language plpgsql security definer set search_path = public as $$
declare
  r record;
  v_kind text;
  v_dur text := lower(replace(coalesce(p_entrevista ->> 'duracion', ''), ' ', ''));
  v_largo text := lower(coalesce(p_entrevista ->> 'largo', ''));
  v_nivel text := case when p_formato in ('web', 'app') and p_entrevista ->> 'nivel' in ('esencial', 'rapida')
                       then p_entrevista ->> 'nivel' else '' end;
  v_previa public.vistas_previas;
  v_detalle jsonb;
begin
  if p_formato not in ('web', 'app', 'flujo', 'cancion', 'video', 'libro', 'comic', 'obra', 'arte', 'podcast') then raise exception 'unknown_kind'; end if;
  if char_length(coalesce(p_idea, '')) not between 15 and 1500 then raise exception 'bad_idea'; end if;
  if p_entrevista is null or jsonb_typeof(p_entrevista) <> 'object' or char_length(p_entrevista::text) > 4000 then
    raise exception 'bad_idea';
  end if;
  v_kind := 'creacion_' || p_formato || case when v_nivel <> '' then '_' || v_nivel else '' end;
  -- Lo mismo que lee la fábrica (video/estudio_video.py, tramo_duracion): «1-2 min», «2-3 min», «3-5 min».
  if p_formato = 'video' and v_dur like '%min%' then v_kind := 'creacion_video_largo'; end if;
  -- Extensión (migración 108): las mismas opciones que la app (vistas/crear.ts) y lo que lee la fábrica.
  if p_formato = 'obra' and v_largo like 'medio%' then v_kind := 'creacion_obra_medio'; end if;
  if p_formato = 'obra' and v_largo like 'largo%' then v_kind := 'creacion_obra_largo'; end if;
  if p_formato = 'comic' and v_largo like 'corto%' then v_kind := 'creacion_comic_corto'; end if;
  if p_formato = 'comic' and v_largo like 'largo%' then v_kind := 'creacion_comic_largo'; end if;
  if p_formato = 'podcast' and v_dur like '5-10%' then v_kind := 'creacion_podcast_medio'; end if;
  if p_formato = 'podcast' and v_dur like '10-15%' then v_kind := 'creacion_podcast_largo'; end if;
  -- Posts y carruseles, y kit de marca: van por la receta de arte con su propio precio (migración 106).
  if p_formato = 'arte' and p_entrevista ->> 'pieza' in ('carrusel', 'marca') then v_kind := 'creacion_' || (p_entrevista ->> 'pieza'); end if;
  -- Vista previa aceptada: el plan y la maqueta viajan con el encargo (solo las propias, del mismo formato, de < 2 días).
  if p_formato in ('web', 'app') and coalesce(p_entrevista ->> 'vista_previa', '') ~ '^[0-9a-f-]{36}$' then
    select * into v_previa from public.vistas_previas
     where id = (p_entrevista ->> 'vista_previa')::uuid and user_id = p_user and formato = p_formato
       and created_at > now() - interval '2 days';
    if not found then raise exception 'bad_preview'; end if;
  end if;
  v_detalle := jsonb_build_object('idea', p_idea, 'modo', p_formato, 'entrevista', p_entrevista - 'vista_previa')
    || case when v_nivel <> '' then jsonb_build_object('nivel', v_nivel) else '{}'::jsonb end
    || case when v_previa.id is not null then jsonb_build_object('plan', v_previa.plan, 'maqueta', left(v_previa.html, 30000),
         'vista_previa', v_previa.id) else '{}'::jsonb end;
  select * into r from public.reserve_job(p_user, v_kind, v_detalle);
  if (select count(*) from public.jobs where user_id = p_user and kind = 'game' and detail ->> 'modo' = p_formato
        and created_at >= date_trunc('day', now()))
     >= (select max_per_day from public.pricing where kind = v_kind) then
    raise exception 'daily_limit';
  end if;
  -- Las tuercas pagadas viajan con el encargo: la fábrica ajusta lo que gasta a lo que se pagó.
  update public.jobs set kind = 'game', status = 'queued', detail = coalesce(detail, '{}'::jsonb) || jsonb_build_object('tuercas', r.cost)
   where id = r.job_id;
  return query select r.job_id, r.credits_left, r.cost;
end;
$$;

-- De la primera versión rápida a la completa: parte de su fuente y sale como versión nueva del mismo proyecto.
create or replace function public.queue_completar_creacion(p_project uuid)
returns table(job_id uuid, credits_left integer, cost integer)
language plpgsql security definer set search_path = public as $$
declare
  v_user uuid := auth.uid();
  v_proj public.projects%rowtype;
  v_formato text;
  v_idea text;
  r record;
begin
  if v_user is null then raise exception 'not_authenticated'; end if;
  select * into v_proj from public.projects where id = p_project and user_id = v_user for update;
  if not found then raise exception 'project_not_found'; end if;
  v_formato := coalesce(v_proj.spec ->> 'formato', v_proj.files ->> 'formato');
  if v_formato not in ('web', 'app') or coalesce(v_proj.files ->> 'rapida', '') <> 'true' then raise exception 'unknown_kind'; end if;
  if exists (select 1 from public.jobs where project_id = p_project and status in ('queued', 'running')) then
    raise exception 'project_busy';
  end if;
  select pv.prompt into v_idea from public.project_versions pv where pv.project_id = p_project order by pv.version limit 1;
  v_idea := coalesce(nullif(v_idea, ''), v_proj.spec ->> 'resumen', v_proj.title);
  select * into r from public.reserve_job(v_user, 'creacion_' || v_formato || '_completar', jsonb_build_object(
    'idea', v_idea, 'modo', v_formato, 'completar', true,
    'cambio', case when v_formato = 'web'
      then 'Convierte esta primera versión en la web completa: todas las páginas y secciones que necesita, imágenes reales y cuidadas, textos completos, formulario de contacto que funcione, buen SEO y accesibilidad. Respeta lo que ya está y su estilo.'
      else 'Convierte esta primera versión en la app completa: todas las pantallas que necesita la idea, ajustes, estados vacíos y de error, imágenes e icono cuidados y pulido general. Respeta los datos, lo que ya funciona y su estilo.' end,
    'entrevista', coalesce(v_proj.spec -> 'entrevista', '{}'::jsonb)));
  update public.jobs set kind = 'game', status = 'queued', project_id = p_project,
    detail = coalesce(detail, '{}'::jsonb) || jsonb_build_object('tuercas', r.cost) where id = r.job_id;
  return query select r.job_id, r.credits_left, r.cost;
end;
$$;

grant execute on function public.queue_completar_creacion(uuid) to authenticated;

-- Retoque rápido (14 dic): un cambio pequeño en webs, apps y juegos a medida («pon el botón más grande», «cambia el
-- verde por azul») en un par de minutos y por muy poco: lo hace el modelo pequeño sin crítico. Si no le basta, falla y
-- se devuelven las tuercas; para cambios grandes sigue el cambio normal.
insert into public.pricing (kind, label, credits, max_per_day, est_cost_usd, enabled) values
  ('creacion_retoque', 'Retoque rápido en una web o app', 30, 30, 0.12, true),
  ('game_retoque_libre', 'Retoque rápido en un juego a medida', 40, 30, 0.15, true)
on conflict (kind) do update set label = excluded.label, credits = excluded.credits, max_per_day = excluded.max_per_day,
  est_cost_usd = excluded.est_cost_usd, enabled = true;

drop function if exists public.queue_cambio_creacion(uuid, text);
create or replace function public.queue_cambio_creacion(p_project uuid, p_instruccion text, p_pequeno boolean default false)
returns table(job_id uuid, credits_left integer, cost integer)
language plpgsql security definer set search_path = public as $$
declare
  v_user uuid := auth.uid();
  v_proj public.projects%rowtype;
  v_formato text;
  v_kind text;
  v_idea text;
  v_pequeno boolean;
  r record;
begin
  if v_user is null then raise exception 'not_authenticated'; end if;
  if char_length(btrim(coalesce(p_instruccion, ''))) not between 5 and 1200 then raise exception 'bad_idea'; end if;
  select * into v_proj from public.projects where id = p_project and user_id = v_user for update;
  if not found then raise exception 'project_not_found'; end if;
  v_formato := coalesce(v_proj.spec ->> 'formato', v_proj.files ->> 'formato');
  -- Juego a medida (hecho por el estudio): se cambia con el estudio, partiendo de su proyecto.
  if v_formato is null and (coalesce(v_proj.files ->> 'libre', '') = 'true' or coalesce(v_proj.spec ->> 'libre', '') = 'true') then
    v_formato := 'libre';
  end if;
  if v_formato not in ('web', 'app', 'cancion', 'video', 'libro', 'comic', 'obra', 'arte', 'podcast', 'libre') then raise exception 'unknown_kind'; end if;
  if exists (select 1 from public.jobs where project_id = p_project and status in ('queued', 'running')) then
    raise exception 'project_busy';
  end if;
  -- El retoque rápido solo existe donde el estudio parte del proyecto (webs, apps y juegos a medida).
  v_pequeno := coalesce(p_pequeno, false) and v_formato in ('web', 'app', 'libre');
  v_kind := case when v_pequeno and v_formato = 'libre' then 'game_retoque_libre'
                 when v_pequeno then 'creacion_retoque'
                 when v_formato in ('web', 'app') then 'creacion_cambio'
                 when v_formato = 'libre' then 'game_cambio_libre'
                 when v_formato = 'video' and lower(coalesce(v_proj.spec -> 'entrevista' ->> 'duracion', '')) like '%min%' then 'creacion_video_largo'
                 else 'creacion_' || v_formato end;
  -- La idea de origen (la de la primera versión) guía el rehacer; si no está, el resumen.
  select pv.prompt into v_idea from public.project_versions pv where pv.project_id = p_project order by pv.version limit 1;
  v_idea := coalesce(nullif(v_idea, ''), v_proj.spec ->> 'resumen', v_proj.title);
  select * into r from public.reserve_job(v_user, v_kind, jsonb_build_object(
    'idea', v_idea, 'modo', v_formato, 'cambio', btrim(p_instruccion), 'instruccion', btrim(p_instruccion),
    'entrevista', coalesce(v_proj.spec -> 'entrevista', '{}'::jsonb))
    || case when v_pequeno then jsonb_build_object('pequeno', true) else '{}'::jsonb end);
  update public.jobs set kind = 'game', status = 'queued', project_id = p_project where id = r.job_id;
  return query select r.job_id, r.credits_left, r.cost;
end;
$$;

grant execute on function public.queue_cambio_creacion(uuid, text, boolean) to authenticated;
