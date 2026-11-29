-- Fallos de la app en los moviles de verdad (29 nov). Hasta ahora un error no previsto solo dejaba rastro en la
-- consola del movil de la persona: nadie se enteraba. La app manda aqui el mensaje, la pila y en que pantalla
-- paso; el vigilante del Reloj avisa si se disparan.
-- Solo se escribe con report_app_error (con topes: 20 por persona y hora, 3000 al dia en total) y solo lo lee
-- el servidor. Se guardan 30 dias.

create table if not exists public.app_errors (
  id bigint generated always as identity primary key,
  created_at timestamptz not null default now(),
  user_id uuid,
  mensaje text not null check (char_length(mensaje) <= 300),
  pila text check (char_length(pila) <= 2000),
  vista text check (char_length(vista) <= 40),
  version text check (char_length(version) <= 20),
  plataforma text check (char_length(plataforma) <= 20)
);
create index if not exists app_errors_fecha on public.app_errors (created_at desc);
alter table public.app_errors enable row level security;
revoke all on public.app_errors from public, anon, authenticated;

create or replace function public.report_app_error(p_mensaje text, p_pila text default null, p_vista text default null,
  p_version text default null, p_plataforma text default null)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user uuid := auth.uid();
begin
  if coalesce(trim(p_mensaje), '') = '' then return; end if;
  if v_user is not null and (select count(*) from public.app_errors where user_id = v_user and created_at > now() - interval '1 hour') >= 20 then
    return;
  end if;
  if (select count(*) from public.app_errors where created_at >= date_trunc('day', now())) >= 3000 then return; end if;
  insert into public.app_errors (user_id, mensaje, pila, vista, version, plataforma)
  values (v_user, left(p_mensaje, 300), left(p_pila, 2000), left(p_vista, 40), left(p_version, 20), left(p_plataforma, 20));
  if random() < 0.02 then
    delete from public.app_errors where created_at < now() - interval '30 days';
  end if;
end;
$$;

revoke all on function public.report_app_error(text, text, text, text, text) from public;
grant execute on function public.report_app_error(text, text, text, text, text) to anon, authenticated;

create or replace function public.vigilancia(p_caro_usd numeric default 0.8, p_minutos integer default 20)
returns jsonb
language sql
stable
security definer
set search_path = public
as $$
  select jsonb_build_object(
    'pausada', public.fabrica_pausada(),
    'nota_pausa', (select note from public.settings where key = 'fabrica_pausada'),
    'hora_usd', (select round(coalesce(sum(coalesce(provider_cost_usd, est_cost_usd, 0)), 0), 3) from public.jobs
                  where created_at > now() - interval '1 hour' or (finished_at > now() - interval '1 hour')),
    'dia_usd', (select round(coalesce(sum(coalesce(provider_cost_usd, est_cost_usd, 0)), 0), 3) from public.jobs
                 where created_at >= date_trunc('day', now())),
    'presupuesto_dia_usd', public.setting('daily_budget_usd'),
    'en_marcha', (select count(*) from public.jobs where status = 'running'),
    -- Correos de acceso enviados en 24 h (aprox.: altas, codigos y cambios de correo). Gmail corta en ~500.
    'correos_24h', (select count(*) from auth.users u, lateral (select to_jsonb(u) j) x
                     where greatest(nullif(j ->> 'confirmation_sent_at', '')::timestamptz, nullif(j ->> 'recovery_sent_at', '')::timestamptz,
                                    nullif(j ->> 'email_change_sent_at', '')::timestamptz, nullif(j ->> 'last_sign_in_at', '')::timestamptz,
                                    u.created_at) > now() - interval '24 hours'),
    'en_cola', (select count(*) from public.jobs where status = 'queued'),
    'juegos_dia', (select count(*) from public.jobs where kind like 'game%' and created_at >= date_trunc('day', now())),
    'fallidos_dia', (select count(*) from public.jobs where kind like 'game%' and status = 'failed' and created_at >= date_trunc('day', now())),
    'caros', (select coalesce(jsonb_agg(jsonb_build_object('id', id, 'kind', kind, 'usd', provider_cost_usd, 'status', status)), '[]'::jsonb)
                from public.jobs
               where provider_cost_usd >= p_caro_usd and finished_at > now() - make_interval(mins => p_minutos)),
    -- 29 nov: fallos de la app en los moviles (los manda report_app_error).
    'errores_24h', (select count(*) from public.app_errors where created_at > now() - interval '24 hours'),
    'errores_top', (select coalesce(jsonb_agg(jsonb_build_object('mensaje', mensaje, 'veces', veces, 'version', version)), '[]'::jsonb)
                      from (select mensaje, max(version) as version, count(*) as veces from public.app_errors
                             where created_at > now() - interval '24 hours' group by mensaje order by count(*) desc limit 3) t),
    'fallos_recientes', (select coalesce(jsonb_agg(jsonb_build_object('id', id, 'kind', kind, 'error', left(error, 160), 'usd', provider_cost_usd)), '[]'::jsonb)
                from public.jobs
               where status = 'failed' and kind like 'game%' and finished_at > now() - make_interval(mins => p_minutos))
  )
$$;

revoke all on function public.vigilancia(numeric, integer) from public, anon, authenticated;
grant execute on function public.vigilancia(numeric, integer) to service_role;
