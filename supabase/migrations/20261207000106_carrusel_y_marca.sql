-- 106 posts y carruseles, kit de marca y «usar mi marca» (7 dic 2026).
-- Carrusel: 5-8 diapositivas con el texto compuesto en tipografía de verdad, PDF para LinkedIn y el texto del post.
-- Marca: logo (4 propuestas, transparente), paleta, letra, eslogan, tarjeta de visita y hoja de marca. La última marca
-- de cada persona se guarda para que sus webs, apps, posts y vídeos puedan salir con ella.
-- Precio con la regla de la 099 (coste máximo esperado x 241).
insert into public.pricing (kind, label, credits, max_per_day, est_cost_usd, enabled) values
  ('creacion_carrusel', 'Post o carrusel para redes (5 a 8 diapositivas)', 60, 10, 0.25, true),
  ('creacion_marca', 'Kit de marca (logo, colores, letra, tarjeta y hoja de marca)', 60, 6, 0.25, true)
on conflict (kind) do update set label = excluded.label, credits = excluded.credits, est_cost_usd = excluded.est_cost_usd, enabled = true;

create table if not exists public.marcas (
  user_id    uuid primary key references public.profiles (id) on delete cascade,
  origen     uuid,
  marca      jsonb not null default '{}'::jsonb,
  logo       text not null default '',
  updated_at timestamptz not null default now()
);
alter table public.marcas enable row level security;
drop policy if exists "mi marca" on public.marcas;
create policy "mi marca" on public.marcas for select to authenticated using (user_id = auth.uid());
revoke insert, update, delete on public.marcas from anon, authenticated;

create or replace function public.guardar_marca(p_user uuid, p_project uuid, p_marca jsonb, p_logo text)
returns void language sql security definer set search_path = public as $$
  insert into public.marcas (user_id, origen, marca, logo) values (p_user, p_project, coalesce(p_marca, '{}'::jsonb), coalesce(p_logo, ''))
  on conflict (user_id) do update set origen = excluded.origen, marca = excluded.marca, logo = excluded.logo, updated_at = now();
$$;
revoke all on function public.guardar_marca(uuid, uuid, jsonb, text) from public, anon, authenticated;
grant execute on function public.guardar_marca(uuid, uuid, jsonb, text) to service_role;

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
  update public.jobs set kind = 'game', status = 'queued' where id = r.job_id;
  return query select r.job_id, r.credits_left, r.cost;
end;
$$;
revoke all on function public.queue_creacion(uuid, text, text, jsonb) from public, anon, authenticated;
grant execute on function public.queue_creacion(uuid, text, text, jsonb) to service_role;
