-- Creación en vivo (5 dic): mientras la fábrica crea, la app enseña lo que va saliendo (fotos y textos en los eventos de
-- progreso) y, en el paso clave (guion o plan), el usuario puede pedir un cambio antes de seguir. La fábrica espera un
-- rato (fabrica/trabajador.py, esperar_respuesta) y, si no hay respuesta, sigue sola.

create or replace function public.responder_trabajo(p_job uuid, p_texto text)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  v_t text := left(trim(coalesce(p_texto, '')), 600);
begin
  if v_t = '' then raise exception 'bad_answer'; end if;
  update public.jobs
     set detail = coalesce(detail, '{}'::jsonb) || jsonb_build_object('respuesta', v_t, 'respuesta_t', extract(epoch from now()))
   where id = p_job and user_id = auth.uid() and status in ('running', 'queued');
  return found;
end;
$$;

create or replace function public.leer_respuesta(p_job uuid)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  v_r text;
begin
  select detail ->> 'respuesta' into v_r from public.jobs where id = p_job for update;
  if v_r is not null then
    update public.jobs set detail = detail - 'respuesta' - 'respuesta_t' where id = p_job;
  end if;
  return v_r;
end;
$$;

revoke all on function public.responder_trabajo(uuid, text) from public, anon;
grant execute on function public.responder_trabajo(uuid, text) to authenticated;
revoke all on function public.leer_respuesta(uuid) from public, anon, authenticated;
grant execute on function public.leer_respuesta(uuid) to service_role;
