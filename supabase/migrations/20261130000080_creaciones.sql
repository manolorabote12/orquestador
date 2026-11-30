-- Creaciones que no son juegos (30 nov): webs, apps y automatizaciones. Van por la misma cola que el juego a medida
-- (trabajo 'game' con detail.modo = web | app | flujo), asi heredan avisos en vivo, Mis creaciones y versiones.
-- Precio y tope propios en pricing (creacion_<formato>). Nacen APAGADAS (enabled = false): se encienden cuando
-- estén probadas con saldo real (update public.pricing set enabled = true where kind = 'creacion_web';).

insert into public.pricing (kind, label, credits, max_per_day, est_cost_usd, enabled) values
  ('creacion_web', 'Página web a medida (estudio)', 90, 4, 2.0, false),
  ('creacion_app', 'App a medida con usuarios y datos (estudio)', 180, 3, 4.5, false),
  ('creacion_flujo', 'Automatización con IA', 25, 10, 0.3, false)
on conflict (kind) do nothing;

create or replace function public.queue_creacion(p_user uuid, p_formato text, p_idea text, p_entrevista jsonb default '{}'::jsonb)
returns table (job_id uuid, credits_left integer, cost integer)
language plpgsql
security definer
set search_path = public
as $$
declare
  r record;
begin
  if p_formato not in ('web', 'app', 'flujo') then raise exception 'unknown_kind'; end if;
  if char_length(coalesce(p_idea, '')) not between 15 and 1500 then raise exception 'bad_idea'; end if;
  if p_entrevista is null or jsonb_typeof(p_entrevista) <> 'object' or char_length(p_entrevista::text) > 4000 then
    raise exception 'bad_idea';
  end if;
  -- reserve_job cuenta el tope diario por kind: el trabajo nace como creacion_<formato> y luego pasa a la cola.
  select * into r from public.reserve_job(p_user, 'creacion_' || p_formato,
    jsonb_build_object('idea', p_idea, 'modo', p_formato, 'entrevista', p_entrevista));
  -- El tope diario de reserve_job mira el kind; como pasa a 'game', se vuelve a contar aqui por modo.
  if (select count(*) from public.jobs where user_id = p_user and kind = 'game' and detail ->> 'modo' = p_formato
        and created_at >= date_trunc('day', now()))
     >= (select max_per_day from public.pricing where kind = 'creacion_' || p_formato) then
    raise exception 'daily_limit';
  end if;
  update public.jobs set kind = 'game', status = 'queued' where id = r.job_id;
  return query select r.job_id, r.credits_left, r.cost;
end;
$$;

revoke all on function public.queue_creacion(uuid, text, text, jsonb) from public, anon, authenticated;
grant execute on function public.queue_creacion(uuid, text, text, jsonb) to service_role;
