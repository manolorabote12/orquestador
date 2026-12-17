-- PlayPaga: que las ofertas paguen más que en la competencia y que se vea el progreso.
-- 1) Extra sobre cada oferta/encuesta = nivel de cuenta + racha de días + 50 % en la primera oferta (tope 1 €).
-- 2) Seguimiento: las ofertas de juegos pagan por pasos (nivel 5, 10, 20…); se agrupan por juego.
-- 3) Reclamaciones: si un paso no llega, el usuario lo reclama y lo vemos en el panel (privado).

insert into public.settings (key, value, note) values
  ('gana_bonus_primera_pct', 50, 'Extra en la primera oferta de cada usuario (%, tope 1000 monedas)')
on conflict (key) do nothing;

create or replace function public.gana_extra_nivel()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_ganado bigint;
  v_nivel numeric;
  v_racha int;
  v_pct_racha numeric;
  v_primera boolean;
  v_extra bigint;
  v_extra_primera bigint := 0;
  v_texto text;
begin
  if new.tipo not in ('oferta', 'encuesta') or new.monedas <= 0 then return null; end if;
  -- El disparador va antes de que gana_acreditar sume al saldo: «ganado» es lo de antes de esta oferta.
  select ganado into v_ganado from public.gana_saldos where user_id = new.user_id;
  v_nivel := (public.gana_nivel(coalesce(v_ganado, 0)) ->> 'bonus')::numeric;
  v_racha := public.gana_racha(new.user_id);
  v_pct_racha := case when v_racha >= 7 then 25 when v_racha >= 3 then 10 else 0 end;
  v_primera := not exists (select 1 from public.gana_movimientos m where m.user_id = new.user_id and m.id <> new.id
    and m.tipo in ('oferta', 'encuesta') and m.estado <> 'anulado');
  if v_primera then v_extra_primera := least(floor(new.monedas * public.setting('gana_bonus_primera_pct') / 100.0), 1000); end if;
  v_extra := floor(new.monedas * (v_nivel + v_pct_racha) / 100) + v_extra_primera;
  if v_extra > 0 then
    v_texto := concat_ws(' · ',
      case when v_extra_primera > 0 then '¡Primera oferta +' || public.setting('gana_bonus_primera_pct')::int || ' %!' end,
      case when v_nivel > 0 then 'nivel +' || v_nivel::int || ' %' end,
      case when v_pct_racha > 0 then 'racha +' || v_pct_racha::int || ' %' end);
    perform public.gana_acreditar(new.user_id, v_extra, 'nivel', 'nivel', 'nivel-' || new.id,
      'Extra: ' || v_texto, null, new.estado = 'retenido');
  end if;
  return null;
end;
$$;

-- Seguimiento de ofertas: un grupo por proveedor + título del juego/oferta (cada paso es un aviso aparte).
create or replace function public.gana_mis_ofertas()
returns jsonb
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(jsonb_agg(g order by g ->> 'ultimo' desc), '[]'::jsonb) from (
    select jsonb_build_object(
      'proveedor', m.proveedor,
      'titulo', coalesce(nullif(split_part(m.titulo, ' - ', 1), ''), m.titulo, 'Oferta'),
      'pasos', count(*) filter (where m.estado <> 'anulado'),
      'monedas', coalesce(sum(m.monedas) filter (where m.estado <> 'anulado'), 0)
        + coalesce((select sum(x.monedas) from public.gana_movimientos x where x.user_id = auth.uid() and x.tipo = 'nivel'
            and x.estado <> 'anulado' and x.ref_externa = any (array_agg('nivel-' || m.id))), 0),
      'retenidas', coalesce(sum(m.monedas) filter (where m.estado = 'retenido'), 0),
      'libera_en', min(m.libera_en) filter (where m.estado = 'retenido'),
      'anulados', count(*) filter (where m.estado = 'anulado'),
      'detalle', jsonb_agg(jsonb_build_object('titulo', m.titulo, 'monedas', m.monedas, 'estado', m.estado, 'cuando', m.created_at) order by m.created_at),
      'ultimo', max(m.created_at)) as g
    from public.gana_movimientos m
    where m.user_id = auth.uid() and m.tipo in ('oferta', 'encuesta') and m.created_at > now() - interval '60 days'
    group by m.proveedor, coalesce(nullif(split_part(m.titulo, ' - ', 1), ''), m.titulo, 'Oferta')
  ) t;
$$;
revoke all on function public.gana_mis_ofertas() from public, anon;
grant execute on function public.gana_mis_ofertas() to authenticated;

create table if not exists public.gana_reclamaciones (
  id bigserial primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  proveedor text not null,
  oferta text not null,
  paso text,
  nota text,
  estado text not null default 'abierta' check (estado in ('abierta', 'enviada', 'pagada', 'rechazada')),
  created_at timestamptz not null default now()
);
alter table public.gana_reclamaciones enable row level security;
create index if not exists gana_recl_user on public.gana_reclamaciones (user_id, created_at desc);

create or replace function public.gana_reclamar(p_proveedor text, p_oferta text, p_paso text, p_nota text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare v_yo uuid := auth.uid(); v_id bigint;
begin
  if v_yo is null then raise exception 'no_session'; end if;
  if coalesce(trim(p_oferta), '') = '' or coalesce(trim(p_proveedor), '') = '' then raise exception 'missing_proof'; end if;
  if (select count(*) from public.gana_reclamaciones where user_id = v_yo and created_at > now() - interval '1 day') >= 5 then
    raise exception 'too_many';
  end if;
  insert into public.gana_reclamaciones (user_id, proveedor, oferta, paso, nota)
  values (v_yo, left(p_proveedor, 40), left(p_oferta, 120), left(p_paso, 80), left(p_nota, 600)) returning id into v_id;
  return jsonb_build_object('id', v_id);
end;
$$;
revoke all on function public.gana_reclamar(text, text, text, text) from public, anon;
grant execute on function public.gana_reclamar(text, text, text, text) to authenticated;

create or replace function public.gana_mis_reclamaciones()
returns jsonb
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', id, 'proveedor', proveedor, 'oferta', oferta, 'paso', paso, 'estado', estado, 'cuando', created_at)
    order by created_at desc), '[]'::jsonb)
  from public.gana_reclamaciones where user_id = auth.uid();
$$;
revoke all on function public.gana_mis_reclamaciones() from public, anon;
grant execute on function public.gana_mis_reclamaciones() to authenticated;
