-- PlayPaga antifraude: VPN y muchas cuentas en la misma red. Ambas son señales «a revisar» (riesgo 1), nunca bloqueo
-- automático: alguien de viaje o con la IP compartida de su operador (CGNAT) no debe perder nada por ello.
-- • VPN: el país de la conexión (cabecera cf-ipcountry) no cuadra con la zona horaria del móvil.
-- • Red: guardamos solo un hash del prefijo de red (/24 en IPv4, /48 en IPv6), nunca la IP.

alter table public.gana_senales drop constraint if exists gana_senales_tipo_check;
alter table public.gana_senales add constraint gana_senales_tipo_check check (tipo in ('emulador', 'automatizado', 'huella_compartida',
  'muchas_cuentas_red', 'ritmo', 'manual', 'vpn'));

insert into public.settings (key, value, note) values
  ('gana_red_max', 8, 'Cuentas distintas en la misma red en 7 días a partir de las que se marca para revisar')
on conflict (key) do nothing;

create table if not exists public.gana_redes (
  user_id uuid not null references auth.users (id) on delete cascade,
  red text not null,
  visto timestamptz not null default now(),
  primary key (user_id, red)
);
create index if not exists gana_redes_red on public.gana_redes (red, visto);
alter table public.gana_redes enable row level security;

-- País esperado por zona horaria (solo las habituales; si no está, no se compara)
create or replace function public._gana_pais_zona(p_zona text)
returns text
language sql
immutable
as $$
  select case p_zona
    when 'Europe/Madrid' then 'ES' when 'Atlantic/Canary' then 'ES' when 'Africa/Ceuta' then 'ES'
    when 'Europe/Lisbon' then 'PT' when 'Atlantic/Madeira' then 'PT' when 'Atlantic/Azores' then 'PT'
    when 'Europe/Paris' then 'FR' when 'Europe/Berlin' then 'DE' when 'Europe/Rome' then 'IT' when 'Europe/London' then 'GB'
    when 'Europe/Amsterdam' then 'NL' when 'Europe/Brussels' then 'BE' when 'Europe/Dublin' then 'IE' when 'Europe/Andorra' then 'AD'
    when 'America/Mexico_City' then 'MX' when 'America/Bogota' then 'CO' when 'America/Lima' then 'PE' when 'America/Santiago' then 'CL'
    when 'America/Argentina/Buenos_Aires' then 'AR' when 'America/Caracas' then 'VE' when 'America/Guayaquil' then 'EC'
    when 'America/Montevideo' then 'UY' when 'America/Asuncion' then 'PY' when 'America/La_Paz' then 'BO'
    when 'America/Guatemala' then 'GT' when 'America/Costa_Rica' then 'CR' when 'America/Panama' then 'PA'
    when 'America/Santo_Domingo' then 'DO' when 'America/Puerto_Rico' then 'PR' when 'Africa/Casablanca' then 'MA'
    else null end
$$;

create or replace function public._gana_red_de(p_ip text)
returns text
language sql
immutable
as $$
  select case
    when p_ip is null or p_ip = '' then null
    when position(':' in p_ip) > 0 then md5('v6:' || array_to_string((string_to_array(p_ip, ':'))[1:3], ':'))
    else md5('v4:' || array_to_string((string_to_array(p_ip, '.'))[1:3], '.')) end
$$;

create or replace function public.gana_senales_app(p jsonb)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_yo uuid := auth.uid();
  v_h jsonb := coalesce(nullif(current_setting('request.headers', true), '')::jsonb, '{}'::jsonb);
  v_pais text := upper(nullif(v_h ->> 'cf-ipcountry', ''));
  v_ip text := trim(split_part(coalesce(v_h ->> 'x-forwarded-for', v_h ->> 'cf-connecting-ip', ''), ',', 1));
  v_esperado text := public._gana_pais_zona(p ->> 'zona');
  v_red text := public._gana_red_de(v_ip);
  v_cuentas int;
begin
  if v_yo is null then raise exception 'not_authenticated'; end if;
  if coalesce((p ->> 'emulador')::boolean, false) then perform public._gana_senal(v_yo, 'emulador', p); end if;
  if coalesce((p ->> 'automatizado')::boolean, false) then perform public._gana_senal(v_yo, 'automatizado', p); end if;
  -- T1 y XX son «desconocido» / Tor en Cloudflare: Tor sí cuenta como VPN
  if v_pais is not null and v_pais <> 'XX' and v_esperado is not null and (v_pais = 'T1' or v_pais <> v_esperado) then
    perform public._gana_senal(v_yo, 'vpn', jsonb_build_object('pais', v_pais, 'zona', p ->> 'zona'));
  end if;
  if v_red is not null then
    insert into public.gana_redes (user_id, red) values (v_yo, v_red) on conflict (user_id, red) do update set visto = now();
    select count(*) into v_cuentas from public.gana_redes where red = v_red and visto > now() - interval '7 days';
    if v_cuentas >= public.setting('gana_red_max')::int then
      perform public._gana_senal(v_yo, 'muchas_cuentas_red', jsonb_build_object('cuentas', v_cuentas));
    end if;
  end if;
end $$;
grant execute on function public.gana_senales_app(jsonb) to authenticated;

-- Limpieza: las redes de más de 30 días no sirven para nada
create or replace function public.gana_redes_limpiar()
returns integer
language sql
security definer
set search_path = public
as $$ with b as (delete from public.gana_redes where visto < now() - interval '30 days' returning 1) select count(*)::int from b $$;
revoke all on function public.gana_redes_limpiar() from public, anon, authenticated;
do $$
begin
  create extension if not exists pg_cron;
  perform cron.unschedule(jobid) from cron.job where jobname = 'orq-gana-redes';
  perform cron.schedule('orq-gana-redes', '41 4 * * *', 'select public.gana_redes_limpiar()');
exception when others then
  raise notice 'sin pg_cron: gana_redes_limpiar solo a mano (%).', sqlerrm;
end;
$$;
