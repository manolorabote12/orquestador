-- Margen real por tipo de trabajo (29 nov). La economía v3 se calculó con el coste MEDIDO del juego de
-- plantilla (~0,55 €); el juego a medida (modo libre) cobra 150 tuercas con un coste ESTIMADO de 4 $ que nunca
-- se ha medido. Esto lo mide con lo que pasa de verdad:
--   coste  = todo lo gastado en ese tipo (también los fallidos, que se devuelven) / trabajos terminados
--   cobro  = tuercas cobradas de verdad (libro de tuercas, menos devoluciones) / trabajos terminados
--   ingreso por tuerca = el del producto más barato por tuerca, ya sin IVA (21 %) ni comisión de Google (15 %):
--   pack grande 29,99 € / 2.000 tuercas -> 0,01054 €. Ajustable en settings sin tocar código.
-- Se consulta con: select public.margen_real(30);  (solo el servidor)

insert into public.settings (key, value, note) values
  ('eur_neto_tuerca', 0.01054, 'Lo que deja una tuerca en el peor caso (pack grande, sin IVA ni comisión de Google), en euros'),
  ('usd_eur', 0.92, 'Cambio aproximado de dólar a euro para comparar costes (ajústalo de vez en cuando)')
on conflict (key) do nothing;

create or replace function public.margen_real(p_dias integer default 30)
returns jsonb
language sql
stable
security definer
set search_path = public
as $$
  with t as (
    select j.id, j.kind || case when j.detail ->> 'modo' = 'libre' then '_libre' else '' end as tipo, j.status,
           coalesce(j.provider_cost_usd, 0) as usd
      from public.jobs j
     where j.created_at > now() - make_interval(days => p_dias) and j.status in ('done', 'failed')
  ), cobro as (
    select l.ref, -sum(l.amount) as tuercas from public.credit_ledger l
     where l.ref in (select id::text from t) group by l.ref
  ), por_tipo as (
    select t.tipo, count(*) filter (where t.status = 'done') as hechos, count(*) filter (where t.status = 'failed') as fallidos,
           sum(t.usd) as usd, coalesce(sum(c.tuercas), 0) as tuercas
      from t left join cobro c on c.ref = t.id::text group by t.tipo
  ), calc as (
    select tipo, hechos, fallidos,
           round(usd / nullif(hechos, 0) * public.setting('usd_eur'), 3) as coste_eur,
           round(tuercas::numeric / nullif(hechos, 0), 0) as tuercas_cobradas,
           round(tuercas::numeric / nullif(hechos, 0) * public.setting('eur_neto_tuerca'), 3) as ingreso_eur,
           (select credits from public.pricing p where p.kind = case when tipo = 'game_libre' then 'game_libre' else tipo end) as precio_tuercas
      from por_tipo
  )
  select coalesce(jsonb_agg(jsonb_build_object(
      'tipo', tipo, 'hechos', hechos, 'fallidos', fallidos, 'coste_eur', coste_eur, 'tuercas_cobradas', tuercas_cobradas,
      'ingreso_eur', ingreso_eur, 'precio_tuercas', precio_tuercas,
      'margen_pct', case when ingreso_eur > 0 then round(100 * (ingreso_eur - coste_eur) / ingreso_eur) end,
      -- Precio que daría un 55 % de margen con el coste medido.
      'tuercas_para_55', case when coste_eur > 0 then ceil(coste_eur / (public.setting('eur_neto_tuerca') * 0.45)) end
    ) order by coste_eur desc nulls last), '[]'::jsonb)
  from calc
$$;

revoke all on function public.margen_real(integer) from public, anon, authenticated;
grant execute on function public.margen_real(integer) to service_role;
