-- 103 vista previa gratis y dos niveles para webs y apps (7 dic 2026).
--
-- Vista previa: antes de pagar, la persona ve el plan (paginas o pantallas, estilo, funciones) y una maqueta de la
-- portada hecha al momento por la IA barata (funcion vista-previa, ~0,3 centimos). Si la acepta, el encargo lleva ese
-- plan y la fabrica lo sigue. Dura 2 dias.
--
-- Niveles: «esencial» (lo justo, muy bien hecho: web de una pagina o app de 3 pantallas) y «completa» (como hasta
-- ahora). Precio con la regla de la 099: coste maximo esperado x 241.

create table if not exists public.vistas_previas (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  formato text not null check (formato in ('web', 'app')),
  idea text not null,
  plan jsonb not null default '{}'::jsonb,
  html text not null default '',
  coste_usd numeric(10,5) not null default 0,
  created_at timestamptz not null default now()
);
create index if not exists vistas_previas_user on public.vistas_previas (user_id, created_at desc);
alter table public.vistas_previas enable row level security;
drop policy if exists "vistas_previas_propias" on public.vistas_previas;
create policy "vistas_previas_propias" on public.vistas_previas for select to authenticated using (user_id = auth.uid());
revoke insert, update, delete on public.vistas_previas from anon, authenticated;

insert into public.pricing (kind, label, credits, max_per_day, est_cost_usd, enabled) values
  ('creacion_web_esencial', 'Web esencial (una página muy cuidada)', 150, 6, 0.60, true),
  ('creacion_app_esencial', 'App esencial (3 pantallas clave)', 220, 4, 0.90, true)
on conflict (kind) do update set label = excluded.label, credits = excluded.credits, est_cost_usd = excluded.est_cost_usd,
  enabled = excluded.enabled;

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

-- Guardar una vista previa (lo llama la función vista-previa con la clave de servicio).
create or replace function public.guardar_vista_previa(p_user uuid, p_formato text, p_idea text, p_plan jsonb, p_html text, p_coste numeric)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare v_id uuid;
begin
  insert into public.vistas_previas (user_id, formato, idea, plan, html, coste_usd)
  values (p_user, p_formato, left(p_idea, 1500), coalesce(p_plan, '{}'::jsonb), left(coalesce(p_html, ''), 60000), coalesce(p_coste, 0))
  returning id into v_id;
  -- Limpieza: las de más de 7 días ya no sirven.
  delete from public.vistas_previas where created_at < now() - interval '7 days';
  return v_id;
end;
$$;
revoke all on function public.guardar_vista_previa(uuid, text, text, jsonb, text, numeric) from public, anon, authenticated;
grant execute on function public.guardar_vista_previa(uuid, text, text, jsonb, text, numeric) to service_role;
