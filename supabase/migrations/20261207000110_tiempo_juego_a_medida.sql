-- 110 (7 dic): el juego a medida (modo libre) caía en el tiempo de los juegos con plantilla (45 min) y tarda ~1 h; los
-- cómics largos (grapa, manga, álbum) también pasan de 150 min. Ambos tienen ahora 240 min antes de darse por perdidos.
-- Webs, apps, arte y automatizaciones también usan el tiempo de las creaciones (antes caían en los 45 min de los juegos).
insert into public.settings (key, value) values ('largo_timeout_minutes', '240') on conflict (key) do nothing;

create or replace function public.expire_stuck_jobs()
returns integer language plpgsql security definer set search_path = public as $$
declare
  r record;
  n integer := 0;
  largos text[] := array['game', 'game_change', 'game_restore', 'game_marketing', 'game_publish', 'game_ios', 'game_mod', 'game_pc',
                         'creacion_android', 'creacion_videoclip'];
begin
  for r in select id, est_cost_usd from public.jobs
            where status = 'running' and not (kind = any (largos))
              and created_at < now() - interval '10 minutes'
  loop
    perform public.fail_job(r.id, 'timeout', r.est_cost_usd, true);
    n := n + 1;
  end loop;
  for r in select id, est_cost_usd from public.jobs
            where status = 'running' and kind = any (largos)
              and started_at < now() - make_interval(mins => case
                when kind = 'game' and (detail ->> 'modo' = 'libre'
                  or (detail ->> 'modo' = 'comic' and lower(coalesce(detail -> 'entrevista' ->> 'largo', '')) ~ '(grapa|manga|álbum|album)'))
                  then public.setting('largo_timeout_minutes')::int
                when kind = 'creacion_videoclip' or (kind = 'game' and detail ->> 'modo' in ('video', 'comic', 'obra', 'libro', 'cancion', 'podcast', 'web', 'app', 'arte', 'flujo'))
                  then public.setting('creacion_timeout_minutes')::int
                else public.setting('game_timeout_minutes')::int end)
  loop
    perform public.fail_job(r.id, 'timeout', r.est_cost_usd, true);
    n := n + 1;
  end loop;
  for r in select id, user_id, cost from public.jobs
            where status = 'queued'
              and created_at < now() - make_interval(mins => public.setting('queue_timeout_minutes')::int)
            for update skip locked
  loop
    if r.cost > 0 then
      update public.profiles set credits = credits + r.cost where id = r.user_id;
      insert into public.credit_ledger (user_id, amount, reason, ref) values (r.user_id, r.cost, 'refund', r.id::text);
    end if;
    update public.jobs set status = 'failed', finished_at = now(), error = 'queue_timeout',
           provider_cost_usd = 0, refunded = true
     where id = r.id;
    n := n + 1;
  end loop;
  return n;
end;
$$;
