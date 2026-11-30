-- Dueños por correo (30 nov): la fabrica da de alta la app con el correo de quien la encargo; el dueño es quien entra
-- en la app con ese correo YA CONFIRMADO (asi nadie se hace dueño escribiendo un correo ajeno). Hasta entonces la app
-- no tiene dueño (dueno nulo) y nadie es admin.
alter table public.nube_apps alter column dueno drop not null;
alter table public.nube_apps add column if not exists correo_dueno text;
alter table public.nube_apps add column if not exists publicada text;

create or replace function public.nube_app_nueva()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.dueno is not null then
    insert into public.nube_miembros (app_id, user_id, rol) values (new.id, new.dueno, 'dueno')
    on conflict (app_id, user_id) do update set rol = 'dueno';
  end if;
  return new;
end $$;

create or replace function public.nube_unirse(p_app uuid, p_nombre text default null)
returns text language plpgsql security definer set search_path = public, auth as $$
declare
  v_rol text;
  v_app public.nube_apps%rowtype;
  v_correo text;
  v_confirmado boolean;
begin
  if auth.uid() is null then raise exception 'hay que entrar con una cuenta'; end if;
  select * into v_app from public.nube_apps where id = p_app;
  if not found then raise exception 'esta app no existe'; end if;
  select lower(email), email_confirmed_at is not null into v_correo, v_confirmado from auth.users where id = auth.uid();
  -- El dueño reclama su app al entrar con su correo confirmado.
  if v_app.dueno is null and v_app.correo_dueno is not null and v_confirmado and v_correo = lower(v_app.correo_dueno) then
    update public.nube_apps set dueno = auth.uid() where id = p_app and dueno is null;
    insert into public.nube_miembros (app_id, user_id, rol, nombre) values (p_app, auth.uid(), 'dueno', left(p_nombre, 80))
    on conflict (app_id, user_id) do update set rol = 'dueno';
    return 'dueno';
  end if;
  select rol into v_rol from public.nube_miembros where app_id = p_app and user_id = auth.uid();
  if v_rol is not null then return v_rol; end if;
  if not v_app.registro_abierto then raise exception 'esta app no admite registros nuevos'; end if;
  insert into public.nube_miembros (app_id, user_id, rol, nombre) values (p_app, auth.uid(), 'usuario', left(p_nombre, 80));
  return 'usuario';
end $$;
revoke execute on function public.nube_unirse(uuid, text) from public, anon;
grant execute on function public.nube_unirse(uuid, text) to authenticated;
