-- Nube del Orquestador: el «servidor» de todas las apps que crean los usuarios (30 nov 2026).
--
-- Va en un proyecto de Supabase APARTE del de la app Orquestador (orquestador-apps): los usuarios de las apps
-- creadas no son clientes del Orquestador (no reciben tuercas de bienvenida, no ven sus tablas) y un fallo en el
-- codigo de una app hecha por IA no puede tocar cobros ni trabajos.
--
-- Cada app tiene su espacio: todas las filas llevan app_id y las reglas (RLS) salen del esquema de la app:
--   esquema = {"colecciones": {"<nombre>": {"leer": "todos|usuarios|propios|admin",
--                                           "escribir": "propios|compartido|admin|publico"}}}
--   leer:     todos = cualquiera, sin cuenta;  usuarios = los miembros;  propios = cada uno lo suyo (admins todo);
--             admin = solo dueno y admins.
--   escribir: propios = los miembros crean y cada uno edita lo suyo (admins todo);  compartido = los miembros crean y
--             editan todo;  admin = solo admins;  publico = cualquiera crea, sin cuenta (formularios), editan admins.
-- Una coleccion que no esta en el esquema no se puede ni leer ni escribir.

create extension if not exists pgcrypto;

create table if not exists public.nube_apps (
  id uuid primary key default gen_random_uuid(),
  dueno uuid not null references auth.users (id) on delete cascade,
  nombre text not null check (char_length(nombre) between 1 and 80),
  slug text not null unique check (slug ~ '^[a-z0-9][a-z0-9-]{1,38}[a-z0-9]$'),
  esquema jsonb not null default '{"colecciones": {}}'::jsonb,
  registro_abierto boolean not null default true,
  creditos_ia integer not null default 0 check (creditos_ia >= 0),
  stripe_cuenta text,
  creada timestamptz not null default now()
);

create table if not exists public.nube_miembros (
  app_id uuid not null references public.nube_apps (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  rol text not null default 'usuario' check (rol in ('dueno', 'admin', 'usuario')),
  nombre text check (char_length(nombre) <= 80),
  plan text not null default 'gratis' check (char_length(plan) <= 40),
  plan_hasta timestamptz,
  alta timestamptz not null default now(),
  primary key (app_id, user_id)
);
create index if not exists nube_miembros_user on public.nube_miembros (user_id);

create table if not exists public.nube_datos (
  id uuid primary key default gen_random_uuid(),
  app_id uuid not null references public.nube_apps (id) on delete cascade,
  coleccion text not null check (coleccion ~ '^[a-z][a-z0-9_]{0,39}$'),
  autor uuid default auth.uid() references auth.users (id) on delete set null,
  datos jsonb not null default '{}'::jsonb check (pg_column_size(datos) <= 200000),
  creado timestamptz not null default now(),
  editado timestamptz not null default now()
);
create index if not exists nube_datos_col on public.nube_datos (app_id, coleccion, creado desc);
create index if not exists nube_datos_autor on public.nube_datos (app_id, coleccion, autor);
create index if not exists nube_datos_gin on public.nube_datos using gin (datos jsonb_path_ops);

-- Registro de lo que gasta la IA de cada app (para cobrar y para ver abusos).
create table if not exists public.nube_ia_uso (
  id bigserial primary key,
  app_id uuid not null references public.nube_apps (id) on delete cascade,
  user_id uuid references auth.users (id) on delete set null,
  tipo text not null,
  creditos integer not null,
  cuando timestamptz not null default now()
);
create index if not exists nube_ia_uso_app on public.nube_ia_uso (app_id, cuando desc);

-- ------------------------------------------------------------------ ayudantes (sin RLS dentro: security definer)

create or replace function public.nube_rol(p_app uuid)
returns text language sql stable security definer set search_path = public as $$
  select rol from public.nube_miembros where app_id = p_app and user_id = auth.uid()
$$;

create or replace function public.nube_permiso(p_app uuid, p_coleccion text, p_accion text)
returns text language sql stable security definer set search_path = public as $$
  select esquema -> 'colecciones' -> p_coleccion ->> p_accion from public.nube_apps where id = p_app
$$;

create or replace function public.nube_es_admin(p_app uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select coalesce(public.nube_rol(p_app) in ('dueno', 'admin'), false)
$$;

create or replace function public.nube_puede_leer(p_app uuid, p_coleccion text, p_autor uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select case public.nube_permiso(p_app, p_coleccion, 'leer')
    when 'todos' then true
    when 'usuarios' then public.nube_rol(p_app) is not null
    when 'propios' then (p_autor is not null and p_autor = auth.uid()) or public.nube_es_admin(p_app)
    when 'admin' then public.nube_es_admin(p_app)
    else false end
$$;

create or replace function public.nube_puede_crear(p_app uuid, p_coleccion text)
returns boolean language sql stable security definer set search_path = public as $$
  select case public.nube_permiso(p_app, p_coleccion, 'escribir')
    when 'publico' then true
    when 'propios' then public.nube_rol(p_app) is not null
    when 'compartido' then public.nube_rol(p_app) is not null
    when 'admin' then public.nube_es_admin(p_app)
    else false end
$$;

create or replace function public.nube_puede_editar(p_app uuid, p_coleccion text, p_autor uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select public.nube_es_admin(p_app) or case public.nube_permiso(p_app, p_coleccion, 'escribir')
    when 'propios' then p_autor is not null and p_autor = auth.uid() and public.nube_rol(p_app) is not null
    when 'compartido' then public.nube_rol(p_app) is not null
    else false end
$$;

-- ------------------------------------------------------------------ reglas

alter table public.nube_apps enable row level security;
alter table public.nube_miembros enable row level security;
alter table public.nube_datos enable row level security;
alter table public.nube_ia_uso enable row level security;

-- Las apps se leen (nombre, esquema) sin cuenta: la propia app lo necesita para saber sus colecciones.
-- Se crean y cambian desde la fabrica (service role); el dueno puede cambiar nombre y registro.
drop policy if exists nube_apps_leer on public.nube_apps;
create policy nube_apps_leer on public.nube_apps for select using (true);
drop policy if exists nube_apps_dueno on public.nube_apps;
create policy nube_apps_dueno on public.nube_apps for update using (dueno = auth.uid()) with check (dueno = auth.uid());

revoke update on public.nube_apps from anon, authenticated;
grant update (nombre, registro_abierto) on public.nube_apps to authenticated;
revoke select on public.nube_apps from anon, authenticated;
grant select (id, nombre, slug, esquema, registro_abierto) on public.nube_apps to anon, authenticated;
revoke insert, delete on public.nube_apps from anon, authenticated;

drop policy if exists nube_miembros_leer on public.nube_miembros;
create policy nube_miembros_leer on public.nube_miembros for select
  using (user_id = auth.uid() or public.nube_es_admin(app_id));
-- Nadie se da de alta ni cambia roles o planes a mano: solo con nube_unirse / nube_cambiar_rol / el servidor.
revoke insert, update, delete on public.nube_miembros from anon, authenticated;
grant update (nombre) on public.nube_miembros to authenticated;
drop policy if exists nube_miembros_nombre on public.nube_miembros;
create policy nube_miembros_nombre on public.nube_miembros for update using (user_id = auth.uid()) with check (user_id = auth.uid());

drop policy if exists nube_datos_leer on public.nube_datos;
create policy nube_datos_leer on public.nube_datos for select using (public.nube_puede_leer(app_id, coleccion, autor));
drop policy if exists nube_datos_crear on public.nube_datos;
create policy nube_datos_crear on public.nube_datos for insert
  with check (public.nube_puede_crear(app_id, coleccion) and autor is not distinct from auth.uid());
drop policy if exists nube_datos_editar on public.nube_datos;
create policy nube_datos_editar on public.nube_datos for update
  using (public.nube_puede_editar(app_id, coleccion, autor))
  with check (public.nube_puede_editar(app_id, coleccion, autor));
drop policy if exists nube_datos_borrar on public.nube_datos;
create policy nube_datos_borrar on public.nube_datos for delete using (public.nube_puede_editar(app_id, coleccion, autor));

-- No se cambia de app, de coleccion ni de autor al editar; la fecha de edicion la pone el servidor.
create or replace function public.nube_datos_fijos()
returns trigger language plpgsql set search_path = public as $$
begin
  if new.app_id <> old.app_id or new.coleccion <> old.coleccion or new.autor is distinct from old.autor
     or new.creado <> old.creado then
    raise exception 'no se puede cambiar app, coleccion, autor ni fecha de creacion';
  end if;
  new.editado := now();
  return new;
end $$;
drop trigger if exists nube_datos_fijos on public.nube_datos;
create trigger nube_datos_fijos before update on public.nube_datos for each row execute function public.nube_datos_fijos();

-- Limite por app y coleccion para que una app (o un bot) no llene la base: 50.000 filas.
create or replace function public.nube_datos_limite()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if (select count(*) from public.nube_datos where app_id = new.app_id and coleccion = new.coleccion) >= 50000 then
    raise exception 'esta coleccion esta llena (50.000 elementos)';
  end if;
  return new;
end $$;
drop trigger if exists nube_datos_limite on public.nube_datos;
create trigger nube_datos_limite before insert on public.nube_datos for each row execute function public.nube_datos_limite();

-- El uso de IA solo lo ve el dueno.
drop policy if exists nube_ia_uso_leer on public.nube_ia_uso;
create policy nube_ia_uso_leer on public.nube_ia_uso for select
  using (exists (select 1 from public.nube_apps a where a.id = app_id and a.dueno = auth.uid()));
revoke insert, update, delete on public.nube_ia_uso from anon, authenticated;

-- ------------------------------------------------------------------ acciones

-- El dueno es miembro desde que nace la app.
create or replace function public.nube_app_nueva()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.nube_miembros (app_id, user_id, rol) values (new.id, new.dueno, 'dueno')
  on conflict (app_id, user_id) do update set rol = 'dueno';
  return new;
end $$;
drop trigger if exists nube_app_nueva on public.nube_apps;
create trigger nube_app_nueva after insert on public.nube_apps for each row execute function public.nube_app_nueva();

-- Unirse a una app (al registrarse o entrar por primera vez en ella).
create or replace function public.nube_unirse(p_app uuid, p_nombre text default null)
returns text language plpgsql security definer set search_path = public as $$
declare v_rol text;
begin
  if auth.uid() is null then raise exception 'hay que entrar con una cuenta'; end if;
  select rol into v_rol from public.nube_miembros where app_id = p_app and user_id = auth.uid();
  if v_rol is not null then return v_rol; end if;
  if not exists (select 1 from public.nube_apps where id = p_app and registro_abierto) then
    raise exception 'esta app no admite registros nuevos';
  end if;
  insert into public.nube_miembros (app_id, user_id, rol, nombre) values (p_app, auth.uid(), 'usuario', left(p_nombre, 80));
  return 'usuario';
end $$;

-- Dueno y admins cambian roles (nadie toca al dueno; solo el dueno nombra admins).
create or replace function public.nube_cambiar_rol(p_app uuid, p_user uuid, p_rol text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if p_rol not in ('admin', 'usuario', 'fuera') then raise exception 'rol no valido'; end if;
  if not public.nube_es_admin(p_app) then raise exception 'solo los administradores'; end if;
  if exists (select 1 from public.nube_miembros where app_id = p_app and user_id = p_user and rol = 'dueno') then
    raise exception 'al dueno no se le cambia el rol';
  end if;
  if p_rol = 'admin' and public.nube_rol(p_app) <> 'dueno' then raise exception 'solo el dueno nombra administradores'; end if;
  if p_rol = 'fuera' then
    delete from public.nube_miembros where app_id = p_app and user_id = p_user;
  else
    update public.nube_miembros set rol = p_rol where app_id = p_app and user_id = p_user;
  end if;
end $$;

-- Lista de miembros para el panel de administracion (con el correo, que solo ven los admins).
create or replace function public.nube_miembros_lista(p_app uuid)
returns table (user_id uuid, correo text, nombre text, rol text, plan text, alta timestamptz)
language plpgsql stable security definer set search_path = public, auth as $$
begin
  if not public.nube_es_admin(p_app) then raise exception 'solo los administradores'; end if;
  return query select m.user_id, u.email::text, m.nombre, m.rol, m.plan, m.alta
    from public.nube_miembros m join auth.users u on u.id = m.user_id
   where m.app_id = p_app order by m.alta desc limit 1000;
end $$;

-- Cobrar IA a una app (lo llama la funcion nube-ia con el service role).
create or replace function public.nube_gastar_ia(p_app uuid, p_user uuid, p_tipo text, p_creditos integer)
returns integer language plpgsql security definer set search_path = public as $$
declare v_quedan integer;
begin
  update public.nube_apps set creditos_ia = creditos_ia - p_creditos
   where id = p_app and creditos_ia >= p_creditos returning creditos_ia into v_quedan;
  if v_quedan is null then raise exception 'sin creditos de IA'; end if;
  insert into public.nube_ia_uso (app_id, user_id, tipo, creditos) values (p_app, p_user, p_tipo, p_creditos);
  return v_quedan;
end $$;

-- Devolver creditos si la IA falla.
create or replace function public.nube_devolver_ia(p_app uuid, p_creditos integer)
returns void language sql security definer set search_path = public as $$
  update public.nube_apps set creditos_ia = creditos_ia + greatest(p_creditos, 0) where id = p_app
$$;

revoke execute on function public.nube_gastar_ia(uuid, uuid, text, integer) from public, anon, authenticated;
revoke execute on function public.nube_devolver_ia(uuid, integer) from public, anon, authenticated;
revoke execute on function public.nube_app_nueva() from public, anon, authenticated;
revoke execute on function public.nube_datos_limite() from public, anon, authenticated;
revoke execute on function public.nube_unirse(uuid, text) from public, anon;
revoke execute on function public.nube_cambiar_rol(uuid, uuid, text) from public, anon;
revoke execute on function public.nube_miembros_lista(uuid) from public, anon;
grant execute on function public.nube_unirse(uuid, text) to authenticated;
grant execute on function public.nube_cambiar_rol(uuid, uuid, text) to authenticated;
grant execute on function public.nube_miembros_lista(uuid) to authenticated;

-- ------------------------------------------------------------------ tiempo real y archivos (solo en Supabase)

do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime')
     and not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and tablename = 'nube_datos') then
    alter publication supabase_realtime add table public.nube_datos;
  end if;
end $$;

-- Archivos: cubo publico «nube», ruta <app_id>/<user_id>/<nombre>. Sube cada miembro a su carpeta; borra el suyo
-- (o un admin). Se leen por enlace (nombres con uuid, sin listado para anonimos).
do $$
begin
  if exists (select 1 from information_schema.schemata where schema_name = 'storage') then
    insert into storage.buckets (id, name, public, file_size_limit)
    values ('nube', 'nube', true, 10485760) on conflict (id) do nothing;
    execute $p$drop policy if exists nube_subir on storage.objects$p$;
    execute $p$create policy nube_subir on storage.objects for insert to authenticated with check (
      bucket_id = 'nube' and (storage.foldername(name))[2] = auth.uid()::text
      and public.nube_rol(((storage.foldername(name))[1])::uuid) is not null)$p$;
    execute $p$drop policy if exists nube_borrar on storage.objects$p$;
    execute $p$create policy nube_borrar on storage.objects for delete to authenticated using (
      bucket_id = 'nube' and ((storage.foldername(name))[2] = auth.uid()::text
      or public.nube_es_admin(((storage.foldername(name))[1])::uuid)))$p$;
  end if;
end $$;
