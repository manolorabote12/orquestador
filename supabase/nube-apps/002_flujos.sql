-- Automatizaciones (flujos) de la Nube del Orquestador (30 nov 2026).
-- Un flujo es un JSON (ver functions/_flujos/motor.ts). Lo ejecuta la funcion nube-flujo: por webhook o formulario
-- (con su clave), por Telegram, a mano (el dueno), o a su hora (la funcion nube-reloj, cada minuto con pg_cron).
-- Los creditos de IA de los flujos salen de la cuenta del dueno (nube_cuentas).

create table if not exists public.nube_cuentas (
  dueno uuid primary key references auth.users (id) on delete cascade,
  creditos_ia integer not null default 0 check (creditos_ia >= 0),
  correo_avisos text
);

create table if not exists public.nube_flujos (
  id uuid primary key default gen_random_uuid(),
  dueno uuid not null references auth.users (id) on delete cascade,
  app_id uuid references public.nube_apps (id) on delete set null,
  nombre text not null check (char_length(nombre) between 1 and 80),
  definicion jsonb not null,
  activo boolean not null default false,
  clave text not null default encode(gen_random_bytes(18), 'hex'),
  disparador text generated always as (definicion -> 'disparador' ->> 'tipo') stored,
  cron text generated always as (definicion -> 'disparador' ->> 'cron') stored,
  zona text not null default 'Europe/Madrid',
  fallos_seguidos integer not null default 0,
  ultima timestamptz,
  creado timestamptz not null default now()
);
create index if not exists nube_flujos_dueno on public.nube_flujos (dueno);
create index if not exists nube_flujos_hora on public.nube_flujos (disparador) where activo;

create table if not exists public.nube_ejecuciones (
  id bigserial primary key,
  flujo_id uuid not null references public.nube_flujos (id) on delete cascade,
  inicio timestamptz not null default now(),
  ms integer,
  ok boolean,
  seco boolean not null default false,
  origen text not null,
  error text,
  registro jsonb
);
create index if not exists nube_ejecuciones_flujo on public.nube_ejecuciones (flujo_id, inicio desc);

-- Conexiones del dueno con otros servicios (token de su bot de Telegram, su chat...). Solo las lee el servidor.
create table if not exists public.nube_conexiones (
  dueno uuid not null references auth.users (id) on delete cascade,
  tipo text not null check (tipo in ('telegram', 'webhook_salida')),
  datos jsonb not null,
  creada timestamptz not null default now(),
  primary key (dueno, tipo)
);

-- Memoria de las conversaciones de los bots (paso ia con «memoria»).
create table if not exists public.nube_memoria (
  flujo_id uuid not null references public.nube_flujos (id) on delete cascade,
  clave text not null,
  mensajes jsonb not null default '[]'::jsonb,
  editado timestamptz not null default now(),
  primary key (flujo_id, clave)
);

alter table public.nube_cuentas enable row level security;
alter table public.nube_flujos enable row level security;
alter table public.nube_ejecuciones enable row level security;
alter table public.nube_conexiones enable row level security;
alter table public.nube_memoria enable row level security;

drop policy if exists nube_cuentas_leer on public.nube_cuentas;
create policy nube_cuentas_leer on public.nube_cuentas for select using (dueno = auth.uid());
revoke insert, update, delete on public.nube_cuentas from anon, authenticated;

-- El dueno ve sus flujos y los enciende o apaga; la definicion la cambia la fabrica (ya validada y probada).
drop policy if exists nube_flujos_leer on public.nube_flujos;
create policy nube_flujos_leer on public.nube_flujos for select using (dueno = auth.uid());
drop policy if exists nube_flujos_activar on public.nube_flujos;
create policy nube_flujos_activar on public.nube_flujos for update using (dueno = auth.uid()) with check (dueno = auth.uid());
drop policy if exists nube_flujos_borrar on public.nube_flujos;
create policy nube_flujos_borrar on public.nube_flujos for delete using (dueno = auth.uid());
revoke insert, update on public.nube_flujos from anon, authenticated;
grant update (activo, nombre) on public.nube_flujos to authenticated;
revoke select on public.nube_flujos from anon;

drop policy if exists nube_ejecuciones_leer on public.nube_ejecuciones;
create policy nube_ejecuciones_leer on public.nube_ejecuciones for select
  using (exists (select 1 from public.nube_flujos f where f.id = flujo_id and f.dueno = auth.uid()));
revoke insert, update, delete on public.nube_ejecuciones from anon, authenticated;

revoke all on public.nube_conexiones from anon, authenticated;
revoke all on public.nube_memoria from anon, authenticated;

-- Cobrar IA de un flujo (solo el servidor).
create or replace function public.nube_gastar_flujo(p_dueno uuid, p_creditos integer)
returns integer language plpgsql security definer set search_path = public as $$
declare v integer;
begin
  update public.nube_cuentas set creditos_ia = creditos_ia - p_creditos
   where dueno = p_dueno and creditos_ia >= p_creditos returning creditos_ia into v;
  if v is null then raise exception 'sin creditos de IA'; end if;
  return v;
end $$;
revoke execute on function public.nube_gastar_flujo(uuid, integer) from public, anon, authenticated;

-- Tras 5 fallos seguidos un flujo se apaga solo (y se avisa al dueno desde la funcion).
create or replace function public.nube_flujo_resultado(p_flujo uuid, p_ok boolean)
returns boolean language plpgsql security definer set search_path = public as $$
declare v integer;
begin
  update public.nube_flujos set ultima = now(),
    fallos_seguidos = case when p_ok then 0 else fallos_seguidos + 1 end,
    activo = case when not p_ok and fallos_seguidos + 1 >= 5 then false else activo end
   where id = p_flujo returning fallos_seguidos into v;
  return coalesce(v, 0) >= 5;
end $$;
revoke execute on function public.nube_flujo_resultado(uuid, boolean) from public, anon, authenticated;

-- Limpieza: ejecuciones de mas de 30 dias.
create or replace function public.nube_limpiar()
returns void language sql security definer set search_path = public as $$
  delete from public.nube_ejecuciones where inicio < now() - interval '30 days';
  delete from public.nube_memoria where editado < now() - interval '90 days';
$$;
revoke execute on function public.nube_limpiar() from public, anon, authenticated;

-- El reloj: cada minuto llama a nube-reloj (solo en Supabase, con pg_cron y pg_net y los secretos en Vault:
-- nube_url = https://<ref>.supabase.co, nube_reloj_clave = el mismo valor que el secreto NUBE_RELOJ_CLAVE de la funcion).
do $$
begin
  if exists (select 1 from pg_available_extensions where name = 'pg_cron')
     and exists (select 1 from pg_available_extensions where name = 'pg_net') then
    create extension if not exists pg_cron;
    create extension if not exists pg_net;
    perform cron.unschedule(jobid) from cron.job where jobname in ('nube-reloj', 'nube-limpiar');
    perform cron.schedule('nube-reloj', '* * * * *', $c$
      select net.http_post(
        url := (select decrypted_secret from vault.decrypted_secrets where name = 'nube_url') || '/functions/v1/nube-reloj',
        headers := jsonb_build_object('content-type', 'application/json',
          'x-reloj', (select decrypted_secret from vault.decrypted_secrets where name = 'nube_reloj_clave')),
        body := '{}'::jsonb, timeout_milliseconds := 5000)
    $c$);
    perform cron.schedule('nube-limpiar', '17 4 * * *', 'select public.nube_limpiar()');
  end if;
end $$;
