-- Reloj de las automatizaciones (30 nov): cada minuto pg_cron llama a nube-reloj con una clave que solo conocen la
-- base de datos y la funcion (tabla nube_ajustes, sin acceso desde fuera). Sin secretos que copiar a mano.
create extension if not exists pg_cron;
create extension if not exists pg_net;

create table if not exists public.nube_ajustes (
  k text primary key,
  v text not null
);
alter table public.nube_ajustes enable row level security;
revoke select, insert, update, delete on public.nube_ajustes from anon, authenticated;

insert into public.nube_ajustes (k, v) values
  ('reloj', encode(gen_random_bytes(24), 'hex')),
  ('url', 'https://xsyoszhexeacwiyaisof.supabase.co')
on conflict (k) do nothing;

select cron.schedule('nube-reloj', '* * * * *', $c$
  select net.http_post(
    url := (select v from public.nube_ajustes where k = 'url') || '/functions/v1/nube-reloj',
    headers := jsonb_build_object('content-type', 'application/json', 'x-reloj', (select v from public.nube_ajustes where k = 'reloj')),
    body := '{}'::jsonb, timeout_milliseconds := 5000)
$c$);

create or replace function public.nube_limpiar()
returns void language plpgsql security definer set search_path = public as $$
begin
  delete from public.nube_ejecuciones where inicio < now() - interval '30 days';
  delete from public.nube_memoria where editado < now() - interval '90 days';
end $$;
revoke execute on function public.nube_limpiar() from public, anon, authenticated;
select cron.schedule('nube-limpiar', '17 4 * * *', 'select public.nube_limpiar()');
