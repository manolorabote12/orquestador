-- Libros de cualquier tipo y arte (5 dic). Misma cola que las demás creaciones (detail.modo = obra | arte):
--  · obra: novela, relato, poesía, guía, recetas, memorias... (fabrica/libro/estudio_obra.py): PDF 6x9, imprenta y EPUB.
--  · arte: láminas, pósters, portadas, logos... (fabrica/lamina/estudio_arte.py): 4 variantes, impresión y PNG transparente.
-- Nacen apagadas hasta probarlas con la IA de texto.
insert into public.pricing (kind, label, credits, max_per_day, est_cost_usd, enabled) values
  ('creacion_obra', 'Libro (novela, relatos, poesía, guías, recetas...): PDF, imprenta y EPUB', 80, 3, 1.00, false),
  ('creacion_arte', 'Arte (lámina, póster, portada, logo...): 4 variantes e impresión', 20, 10, 0.15, false)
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
  if p_formato not in ('web', 'app', 'flujo', 'cancion', 'video', 'libro', 'comic', 'obra', 'arte') then raise exception 'unknown_kind'; end if;
  if char_length(coalesce(p_idea, '')) not between 15 and 1500 then raise exception 'bad_idea'; end if;
  if p_entrevista is null or jsonb_typeof(p_entrevista) <> 'object' or char_length(p_entrevista::text) > 4000 then
    raise exception 'bad_idea';
  end if;
  select * into r from public.reserve_job(p_user, 'creacion_' || p_formato,
    jsonb_build_object('idea', p_idea, 'modo', p_formato, 'entrevista', p_entrevista));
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
