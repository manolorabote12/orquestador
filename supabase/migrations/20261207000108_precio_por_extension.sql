-- Precio según extensión (7 dic): una novela larga de 16 capítulos costó 2,76 $ y se cobraba igual que una corta
-- (120 tuercas, ~1 $). Libro, cómic y pódcast pasan a tener precio por extensión, como el vídeo largo.
-- Además el encargo lleva las tuercas pagadas (detail.tuercas): la fábrica no gasta en texto más de lo que se pagó.
insert into public.pricing (kind, label, credits, max_per_day, est_cost_usd, enabled) values
  ('creacion_obra_medio', 'Libro medio (6 a 10 capítulos)', 220, 3, 0.90, true),
  ('creacion_obra_largo', 'Libro largo (10 a 16 capítulos)', 450, 3, 1.80, true),
  ('creacion_comic_corto', 'Cómic corto (4 páginas)', 200, 4, 0.80, true),
  ('creacion_comic_largo', 'Cómic largo (8 páginas)', 320, 4, 1.30, true),
  ('creacion_podcast_medio', 'Pódcast de 5 a 10 minutos', 150, 6, 0.60, true),
  ('creacion_podcast_largo', 'Pódcast de 10 a 15 minutos', 220, 6, 0.90, true)
on conflict (kind) do update set label = excluded.label, credits = excluded.credits, max_per_day = excluded.max_per_day,
  est_cost_usd = excluded.est_cost_usd, enabled = true;
update public.pricing set label = 'Libro corto (3 a 6 capítulos): PDF, imprenta y EPUB' where kind = 'creacion_obra';
update public.pricing set label = 'Cómic normal (6 páginas): PDF, CBZ y EPUB' where kind = 'creacion_comic';
update public.pricing set label = 'Pódcast de 3 a 5 minutos con dos voces' where kind = 'creacion_podcast';

create or replace function public.queue_creacion(p_user uuid, p_formato text, p_idea text, p_entrevista jsonb default '{}'::jsonb)
returns table (job_id uuid, credits_left integer, cost integer)
language plpgsql security definer set search_path = public as $$
declare
  r record;
  v_kind text;
  v_dur text := lower(replace(coalesce(p_entrevista ->> 'duracion', ''), ' ', ''));
  v_largo text := lower(coalesce(p_entrevista ->> 'largo', ''));
  v_nivel text := case when p_formato in ('web', 'app') and p_entrevista ->> 'nivel' = 'esencial' then 'esencial' else '' end;
  v_previa public.vistas_previas;
  v_detalle jsonb;
begin
  if p_formato not in ('web', 'app', 'flujo', 'cancion', 'video', 'libro', 'comic', 'obra', 'arte', 'podcast') then raise exception 'unknown_kind'; end if;
  if char_length(coalesce(p_idea, '')) not between 15 and 1500 then raise exception 'bad_idea'; end if;
  if p_entrevista is null or jsonb_typeof(p_entrevista) <> 'object' or char_length(p_entrevista::text) > 4000 then
    raise exception 'bad_idea';
  end if;
  v_kind := 'creacion_' || p_formato || case when v_nivel = 'esencial' then '_esencial' else '' end;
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
