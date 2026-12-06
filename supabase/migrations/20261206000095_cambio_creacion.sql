-- Pedir un cambio a una web o app ya entregada (6 dic): «añade una página de precios», «cambia los colores»... La
-- fábrica parte de lo que hay (su fuente) y entrega una versión nueva del mismo proyecto. Precio propio, mucho menor
-- que crearla de nuevo (apagado hasta que se activen los precios de las creaciones, como los demás).

insert into public.pricing (kind, label, credits, max_per_day, est_cost_usd, enabled)
values ('creacion_cambio', 'Cambio en una web o app', 20, 20, 0.6, false)
on conflict (kind) do nothing;

create or replace function public.queue_cambio_creacion(p_project uuid, p_instruccion text)
returns table(job_id uuid, credits_left integer, cost integer)
language plpgsql security definer set search_path = public as $$
declare
  v_user uuid := auth.uid();
  v_proj public.projects%rowtype;
  v_formato text;
  r record;
begin
  if v_user is null then raise exception 'not_authenticated'; end if;
  if char_length(btrim(coalesce(p_instruccion, ''))) not between 5 and 1200 then raise exception 'bad_idea'; end if;
  select * into v_proj from public.projects where id = p_project and user_id = v_user for update;
  if not found then raise exception 'project_not_found'; end if;
  v_formato := coalesce(v_proj.spec ->> 'formato', v_proj.files ->> 'formato');
  if v_formato not in ('web', 'app') then raise exception 'unknown_kind'; end if;
  if exists (select 1 from public.jobs where project_id = p_project and status in ('queued', 'running')) then
    raise exception 'project_busy';
  end if;
  select * into r from public.reserve_job(v_user, 'creacion_cambio', jsonb_build_object(
    'idea', coalesce(v_proj.spec ->> 'resumen', v_proj.title), 'modo', v_formato, 'cambio', btrim(p_instruccion),
    'instruccion', btrim(p_instruccion), 'entrevista', coalesce(v_proj.spec -> 'entrevista', '{}'::jsonb)));
  update public.jobs set kind = 'game', status = 'queued', project_id = p_project where id = r.job_id;
  return query select r.job_id, r.credits_left, r.cost;
end;
$$;

revoke all on function public.queue_cambio_creacion(uuid, text) from public, anon;
grant execute on function public.queue_cambio_creacion(uuid, text) to authenticated;
