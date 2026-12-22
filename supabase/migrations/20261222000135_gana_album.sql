-- PlayPaga: álbum de cromos. Un cromo por juego propio al superar el nivel 5 (con medallas a los niveles 10, 25 y 50).
-- Cada 10 cromos, un premio fijo que se cobra una vez. Nada de sobres al azar: el cromo es siempre el del juego que
-- has jugado y el premio se dice antes. Los niveles salen de gana_logros, que ya exige tiempo real de juego por nivel.

insert into public.settings (key, value, note) values
  ('gana_album_cromo', 5, 'Nivel de un juego propio que da su cromo del álbum'),
  ('gana_album_tramo', 10, 'Cromos por cada premio del álbum'),
  ('gana_album_premio', 100, 'Monedas por cada tramo de cromos completado')
on conflict (key) do nothing;

create table if not exists public.gana_album_premios (
  user_id uuid not null references auth.users (id) on delete cascade,
  tramo integer not null check (tramo between 1 and 100),
  created_at timestamptz not null default now(),
  primary key (user_id, tramo)
);
alter table public.gana_album_premios enable row level security;

create or replace function public.gana_album()
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare v_yo uuid := auth.uid();
begin
  if v_yo is null then raise exception 'not_authenticated'; end if;
  return jsonb_build_object(
    'niveles', coalesce((select jsonb_object_agg(juego, n) from (select juego, max(nivel) as n from public.gana_logros
      where user_id = v_yo and juego like 'pp-%' group by juego) x), '{}'::jsonb),
    'cobrados', coalesce((select jsonb_agg(tramo order by tramo) from public.gana_album_premios where user_id = v_yo), '[]'::jsonb),
    'cromo', public.setting('gana_album_cromo')::int,
    'tramo', public.setting('gana_album_tramo')::int,
    'premio', public.setting('gana_album_premio')::int);
end;
$$;

create or replace function public.gana_album_reclamar(p_tramo integer)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_yo uuid := auth.uid();
  v_cromos int;
  v_premio int := public.setting('gana_album_premio')::int;
begin
  if v_yo is null then raise exception 'not_authenticated'; end if;
  if p_tramo is null or p_tramo < 1 or p_tramo > 100 then raise exception 'bad_request'; end if;
  if public.gana_riesgo(v_yo) >= 2 then raise exception 'blocked'; end if;
  select count(*) into v_cromos from (select juego from public.gana_logros where user_id = v_yo and juego like 'pp-%'
    group by juego having max(nivel) >= public.setting('gana_album_cromo')::int) x;
  if v_cromos < p_tramo * public.setting('gana_album_tramo')::int then raise exception 'not_completed'; end if;
  insert into public.gana_album_premios (user_id, tramo) values (v_yo, p_tramo);
  perform public.gana_acreditar(v_yo, v_premio, 'logro', 'album', 'album-' || p_tramo || '-' || v_yo,
    'Álbum: ' || (p_tramo * public.setting('gana_album_tramo')::int) || ' cromos');
  return jsonb_build_object('monedas', v_premio);
exception when unique_violation then
  raise exception 'already_claimed';
end;
$$;

revoke all on function public.gana_album() from public, anon;
revoke all on function public.gana_album_reclamar(integer) from public, anon;
grant execute on function public.gana_album() to authenticated;
grant execute on function public.gana_album_reclamar(integer) to authenticated;
