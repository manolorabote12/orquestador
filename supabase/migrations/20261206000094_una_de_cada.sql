-- Prueba «una de cada» (6 dic): encarga a la cuenta de alguien (el dueño) una creación de cada formato sin cobrarle,
-- por la fábrica de verdad, para ver de punta a punta que todo sale y cuánto cuesta cada cosa. Solo service_role
-- (lo lanza el workflow una_de_cada.yml).

create or replace function public.regalar_creacion(p_correo text, p_formato text, p_idea text,
    p_entrevista jsonb default '{}'::jsonb, p_estudio text default null)
returns uuid
language plpgsql security definer set search_path = public as $$
declare
  v_user uuid;
  v_job uuid;
  v_kind text := 'creacion_' || p_formato;
begin
  if p_formato not in ('web', 'app', 'flujo', 'cancion', 'video', 'libro', 'comic', 'obra', 'arte', 'podcast') then raise exception 'unknown_kind'; end if;
  if char_length(coalesce(p_idea, '')) not between 15 and 1500 then raise exception 'bad_idea'; end if;
  if p_entrevista is null or jsonb_typeof(p_entrevista) <> 'object' then raise exception 'bad_idea'; end if;
  if p_estudio is not null and p_estudio not in ('normal', 'barato') then raise exception 'bad_estudio'; end if;
  select id into v_user from auth.users
   where public.correo_normal(email) = public.correo_normal(p_correo)
   order by created_at limit 1;
  if v_user is null then raise exception 'sin_cuenta'; end if;
  if p_formato = 'video' and lower(coalesce(p_entrevista ->> 'duracion', '')) like '%min%' then v_kind := 'creacion_video_largo'; end if;
  insert into public.jobs (user_id, kind, cost, est_cost_usd, status, detail)
  values (v_user, 'game', 0, coalesce((select est_cost_usd from public.pricing where kind = v_kind), 1), 'queued',
    jsonb_strip_nulls(jsonb_build_object('idea', p_idea, 'modo', p_formato, 'entrevista', p_entrevista, 'regalo', true,
      'una_de_cada', true, 'estudio', p_estudio)))
  returning id into v_job;
  return v_job;
end;
$$;

-- Cómo van las creaciones de prueba de una cuenta desde una fecha: estado, tiempo, coste y lo último que dijo.
create or replace function public.estado_una_de_cada(p_correo text, p_desde timestamptz)
returns jsonb
language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(to_jsonb(x) order by x.created_at), '[]'::jsonb) from (
    select j.id, coalesce(j.detail ->> 'modo', 'juego') as formato, j.detail ->> 'estudio' as estudio, j.status, j.error,
           j.provider_cost_usd, j.created_at,
           extract(epoch from (coalesce(j.finished_at, now()) - j.started_at))::int as segundos,
           j.result ->> 'title' as titulo,
           (select e ->> 'mensaje' from jsonb_array_elements(j.progress) with ordinality t(e, n) order by n desc limit 1) as ultimo,
           (select count(*) from jsonb_array_elements(j.progress) e where e ->> 'estado' = 'aviso') as avisos
      from public.jobs j
      join auth.users u on u.id = j.user_id
     where public.correo_normal(u.email) = public.correo_normal(p_correo)
       and j.created_at >= p_desde and (j.detail ->> 'una_de_cada' = 'true' or j.detail ->> 'regalo' = 'true')
  ) x
$$;

revoke all on function public.regalar_creacion(text, text, text, jsonb, text) from public, anon, authenticated;
revoke all on function public.estado_una_de_cada(text, timestamptz) from public, anon, authenticated;
grant execute on function public.regalar_creacion(text, text, text, jsonb, text) to service_role;
grant execute on function public.estado_una_de_cada(text, timestamptz) to service_role;
