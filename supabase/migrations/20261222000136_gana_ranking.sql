-- PlayPaga: ranking semanal de niveles superados en juegos propios. Solo de honor: no da monedas (un premio en dinero
-- por puesto sería un torneo y pide revisión legal antes). Nombres enmascarados; las cuentas con riesgo alto no salen.

create or replace function public.gana_ranking_semana()
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_yo uuid := auth.uid();
  v_desde timestamptz := date_trunc('week', now());
begin
  if v_yo is null then raise exception 'not_authenticated'; end if;
  return (with t as (
      select l.user_id, count(*)::int as niveles, max(l.created_at) as ultimo
      from public.gana_logros l
      where l.created_at >= v_desde and l.juego like 'pp-%'
      group by l.user_id),
    r as (
      select t.*, rank() over (order by t.niveles desc) as puesto,
        row_number() over (order by t.niveles desc, t.ultimo asc) as orden
      from t where t.user_id = v_yo or public.gana_riesgo(t.user_id) < 2)
    select jsonb_build_object(
      'hasta', v_desde + interval '7 days',
      'top', coalesce((select jsonb_agg(jsonb_build_object('puesto', r.puesto, 'niveles', r.niveles, 'yo', r.user_id = v_yo,
          'quien', upper(left(u.email, 1)) || '*** #' || substr(md5(r.user_id::text), 1, 4)) order by r.orden)
        from r join auth.users u on u.id = r.user_id where r.orden <= 20), '[]'::jsonb),
      'yo', (select jsonb_build_object('puesto', r.puesto, 'niveles', r.niveles) from r where r.user_id = v_yo),
      'jugadores', (select count(*) from r)));
end;
$$;

revoke all on function public.gana_ranking_semana() from public, anon;
grant execute on function public.gana_ranking_semana() to authenticated;
