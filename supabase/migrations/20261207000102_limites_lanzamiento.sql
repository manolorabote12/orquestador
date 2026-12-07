-- 102 limites para el lanzamiento (7 dic 2026, aprobado por Daniel: 12 $/h y 150 $/dia), con 3 servidores de
-- fabrica y todas las creaciones abiertas.
-- 1) El guardian solo cuenta lo que se esta fabricando o ya se fabrico: lo que espera en cola aun no ha gastado nada.
--    Antes, 11 encargos en cola (~11 $ estimados) paraban la fabrica aunque no se hubiera gastado un centimo.
create or replace function public.guardian()
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  v_hora numeric;
begin
  if public.fabrica_pausada() then return false; end if;
  select coalesce(sum(coalesce(provider_cost_usd, est_cost_usd, 0)), 0) into v_hora from public.jobs
   where status <> 'queued' and (created_at > now() - interval '1 hour' or finished_at > now() - interval '1 hour');
  if v_hora > public.setting('alarma_hora_usd') then
    perform public.pausar_fabrica(true, 'guardian: la ultima hora costo ' || round(v_hora, 2) || ' $');
    return true;
  end if;
  return false;
end;
$$;
revoke all on function public.guardian() from public, anon, authenticated;
grant execute on function public.guardian() to service_role;

-- 2) Alarma por hora: 3 servidores a la vez fabricando lo mas caro (app ~1,7 $ en ~30 min) son ~10 $/h normales.
update public.settings set value = 12,
  note = 'Guardian: para la fabrica si la ultima hora (en marcha + terminado) pasa de esto. 3 servidores a tope ~10 $/h'
 where key = 'alarma_hora_usd';

-- 3) Presupuesto diario: 20 $ eran ~15 creaciones al dia. Todo se cobra antes con margen >= 50 %: 150 $ (~100 creaciones).
update public.settings set value = 150,
  note = 'Gasto maximo en proveedores por dia UTC (todos los usuarios). Protege de fallos; lo pagado deja margen >= 50 %'
 where key = 'daily_budget_usd';
