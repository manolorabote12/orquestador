-- 113 (8 dic): prueba rápida del juego a medida. Un primer juego jugable por muy poco (lo piensa el modelo grande una
-- vez y lo construye Haiku, tope 0,80 $, sin APK) para verlo antes de pagar el completo. game_rapido.
-- Función aparte (queue_juego_rapido) para no tocar queue_libre, que sigue igual para el juego completo.
insert into public.pricing (kind, label, credits, max_per_day, est_cost_usd, enabled) values
  ('game_rapido', 'Juego a medida: prueba rápida (sin plantillas, para verlo antes del completo)', 120, 6, 0.80, true)
on conflict (kind) do update set label = excluded.label, credits = excluded.credits, max_per_day = excluded.max_per_day,
  est_cost_usd = excluded.est_cost_usd, enabled = true;

create or replace function public.queue_juego_rapido(p_user uuid, p_idea text, p_entrevista jsonb default '{}'::jsonb)
returns table(job_id uuid, credits_left integer, cost integer)
language plpgsql security definer set search_path = public as $$
declare
  r record;
  v_max integer;
  v_hoy integer;
begin
  if char_length(coalesce(p_idea, '')) not between 15 and 700 then
    raise exception 'bad_idea';
  end if;
  if p_entrevista is null or jsonb_typeof(p_entrevista) <> 'object' or char_length(p_entrevista::text) > 4000 then
    raise exception 'bad_idea';
  end if;
  select max_per_day into v_max from public.pricing where kind = 'game_rapido';
  select count(*) into v_hoy from public.jobs
   where user_id = p_user and kind = 'game' and detail ->> 'modo' = 'libre' and detail ->> 'rapido' = 'true'
     and created_at >= date_trunc('day', now());
  if v_hoy >= coalesce(v_max, 0) then raise exception 'daily_limit'; end if;
  select * into r from public.reserve_job(p_user, 'game_rapido',
    jsonb_build_object('idea', p_idea, 'modo', 'libre', 'entrevista', p_entrevista, 'rapido', true));
  update public.jobs set kind = 'game', status = 'queued' where id = r.job_id;
  return query select r.job_id, r.credits_left, r.cost;
end;
$$;
revoke all on function public.queue_juego_rapido(uuid, text, jsonb) from public, anon, authenticated;
grant execute on function public.queue_juego_rapido(uuid, text, jsonb) to service_role;
