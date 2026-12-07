-- 101 desglose de gastos por encargo (7 dic 2026): donde se va cada centimo (texto por modelo y tarea,
-- GPU por clase: imagenes, musica, video, voz; CPU de la fabrica). Lo escribe la fabrica al acabar,
-- tambien si el encargo falla. Solo lo lee el servicio (panel y analisis), nunca la app.
create table if not exists public.job_costs (
  job_id uuid primary key references public.jobs(id) on delete cascade,
  kind text,
  modo text,
  status text,
  total_usd numeric(10,4),
  texto_usd numeric(10,4),
  gpu_usd numeric(10,4),
  cpu_usd numeric(10,4),
  desglose jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
alter table public.job_costs enable row level security;
revoke all on public.job_costs from anon, authenticated;

create or replace function public.anotar_gastos(p_job uuid, p_gastos jsonb)
returns void language plpgsql security definer set search_path = public as $$
declare j public.jobs;
begin
  select * into j from public.jobs where id = p_job;
  if not found then return; end if;
  insert into public.job_costs (job_id, kind, modo, status, total_usd, texto_usd, gpu_usd, cpu_usd, desglose)
  values (p_job, j.kind, coalesce(j.detail->>'modo', j.detail->>'formato'), j.status, j.provider_cost_usd,
    (p_gastos->>'texto_usd')::numeric, (p_gastos->>'gpu_usd')::numeric, (p_gastos->>'cpu_usd')::numeric, p_gastos)
  on conflict (job_id) do update set status = excluded.status, total_usd = excluded.total_usd,
    texto_usd = excluded.texto_usd, gpu_usd = excluded.gpu_usd, cpu_usd = excluded.cpu_usd,
    desglose = excluded.desglose, created_at = now();
end $$;
revoke all on function public.anotar_gastos(uuid, jsonb) from public, anon, authenticated;
grant execute on function public.anotar_gastos(uuid, jsonb) to service_role;

-- Resumen por formato (ultimos 30 dias) para decidir donde recortar.
create or replace view public.gastos_por_formato with (security_invoker = true) as
select coalesce(modo, kind) as formato, count(*) as encargos,
  count(*) filter (where status = 'done') as bien,
  round(avg(total_usd) filter (where status = 'done'), 3) as media_usd,
  round(avg(texto_usd), 3) as texto_media, round(avg(gpu_usd), 3) as gpu_media, round(avg(cpu_usd), 3) as cpu_media,
  round(sum(total_usd) filter (where status <> 'done'), 3) as perdido_en_fallos
from public.job_costs where created_at > now() - interval '30 days'
group by 1;
revoke all on public.gastos_por_formato from anon, authenticated;
