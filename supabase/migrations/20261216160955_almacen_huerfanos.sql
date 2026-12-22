-- 16 dic: el almacén gratuito se llenó (5,5 GB). Archivos de «juegos» que ningún proyecto ni trabajo en marcha usa:
-- intentos fallidos y versiones viejas sustituidas. Solo los lee la limpieza diaria (service_role).
create or replace function public.almacen_huerfanos(p_dias int default 7, p_limite int default 1000)
returns table(nombre text, bytes bigint)
language sql
security definer
set search_path = public, storage
as $$
  with refs as (
    select coalesce(string_agg(coalesce(files::text, '') || coalesce(spec::text, ''), ' '), '') t from public.projects
  ), vivos as (
    select coalesce(string_agg(coalesce(result::text, '') || coalesce(detail::text, ''), ' '), '') t
    from public.jobs where status in ('queued', 'running') or finished_at > now() - interval '1 day'
  )
  select o.name, (o.metadata->>'size')::bigint
  from storage.objects o, refs, vivos
  where o.bucket_id = 'juegos'
    and o.created_at < now() - make_interval(days => greatest(p_dias, 1))
    and position(o.name in refs.t) = 0
    and position(o.name in vivos.t) = 0
    -- La carpeta de cada trabajo en marcha también se respeta entera (bocetos, bitácora).
    and position(split_part(o.name, '/', 2) in vivos.t) = 0
  order by o.created_at
  limit greatest(p_limite, 1);
$$;
revoke all on function public.almacen_huerfanos(int, int) from public, anon, authenticated;
grant execute on function public.almacen_huerfanos(int, int) to service_role;
