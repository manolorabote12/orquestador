-- 105 galería de creaciones (7 dic 2026): webs, apps, canciones, vídeos, libros, cómics, pódcast y arte que la gente
-- comparte, para inspirarse. «Haz uno como este» abre el compositor de ese formato con la idea de partida (no copia el
-- resultado). Lo público: la imagen en el almacén público 'escaparate/galeria/<proyecto>/imagen.webp' y estas filas, que
-- solo se leen con las funciones (nunca devuelven user_id). Publica la función «galeria» (revisa textos e imagen).

create table if not exists public.galeria (
  project_id    uuid primary key references public.projects (id) on delete cascade,
  user_id       uuid not null references public.profiles (id) on delete cascade,
  formato       text not null,
  titulo        text not null,
  resumen       text not null default '',
  autor         text not null default '',
  idea          text not null default '',
  imagen        text not null default '',
  enlace        text not null default '',
  megusta       integer not null default 0,
  inspiraciones integer not null default 0,
  ejemplo       boolean not null default false,
  oculto        boolean not null default false,
  publicado_en  timestamptz not null default now()
);
create index if not exists galeria_top_idx on public.galeria (oculto, formato, megusta desc, publicado_en desc);
alter table public.galeria enable row level security;

create table if not exists public.galeria_megusta (
  project_id uuid not null references public.galeria (project_id) on delete cascade,
  user_id    uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (project_id, user_id)
);
alter table public.galeria_megusta enable row level security;

alter table public.content_reports drop constraint if exists content_reports_tipo_check;
alter table public.content_reports add constraint content_reports_tipo_check check (tipo in ('juego', 'lanzadera', 'escaparate', 'galeria'));

-- Publicar o actualizar (lo llama la función después de revisar y copiar la imagen).
create or replace function public.galeria_publicar(p_user uuid, p_project uuid, p_autor text, p_imagen text, p_enlace text)
returns void language plpgsql security definer set search_path = public as $$
declare
  v public.projects%rowtype;
  v_formato text;
  v_idea text;
begin
  select * into v from public.projects where id = p_project and user_id = p_user;
  if not found then raise exception 'project_not_found'; end if;
  v_formato := coalesce(v.spec ->> 'formato', v.files ->> 'formato', '');
  if v_formato not in ('web', 'app', 'flujo', 'cancion', 'video', 'libro', 'comic', 'obra', 'arte', 'podcast') then raise exception 'unknown_kind'; end if;
  select pv.prompt into v_idea from public.project_versions pv where pv.project_id = p_project order by pv.version limit 1;
  insert into public.galeria (project_id, user_id, formato, titulo, resumen, autor, idea, imagen, enlace)
  values (p_project, p_user, v_formato, left(v.title, 60), left(coalesce(v.spec ->> 'resumen', v.files ->> 'resumen', ''), 300),
    left(trim(coalesce(p_autor, '')), 40), left(coalesce(v_idea, ''), 700), coalesce(p_imagen, ''), left(coalesce(p_enlace, ''), 300))
  on conflict (project_id) do update set titulo = excluded.titulo, resumen = excluded.resumen, autor = excluded.autor,
    idea = excluded.idea, imagen = case when excluded.imagen <> '' then excluded.imagen else galeria.imagen end,
    enlace = excluded.enlace, oculto = false;
end;
$$;
revoke all on function public.galeria_publicar(uuid, uuid, text, text, text) from public, anon, authenticated;
grant execute on function public.galeria_publicar(uuid, uuid, text, text, text) to service_role;

create or replace function public.galeria_retirar(p_project uuid)
returns void language sql security definer set search_path = public as $$
  delete from public.galeria where project_id = p_project and user_id = auth.uid();
$$;
revoke all on function public.galeria_retirar(uuid) from public, anon;
grant execute on function public.galeria_retirar(uuid) to authenticated;

-- Lista pública: por formato (o todos), las que más gustan o las nuevas. Los ejemplos de la casa van mezclados.
create or replace function public.galeria_lista(p_formato text default null, p_orden text default 'top', p_limite integer default 24,
  p_desde integer default 0)
returns table (project_id uuid, formato text, titulo text, resumen text, autor text, idea text, imagen text, enlace text,
  megusta integer, inspiraciones integer, ejemplo boolean, mio boolean, me_gusta boolean, publicado_en timestamptz)
language sql stable security definer set search_path = public as $$
  select g.project_id, g.formato, g.titulo, g.resumen, g.autor, g.idea, g.imagen, g.enlace, g.megusta, g.inspiraciones, g.ejemplo,
    g.user_id = auth.uid(), exists (select 1 from public.galeria_megusta m where m.project_id = g.project_id and m.user_id = auth.uid()),
    g.publicado_en
  from public.galeria g
  where not g.oculto and (p_formato is null or g.formato = p_formato)
  order by case when p_orden = 'nuevos' then 0 else g.megusta + g.inspiraciones * 2 end desc, g.publicado_en desc
  limit least(greatest(coalesce(p_limite, 24), 1), 60) offset greatest(coalesce(p_desde, 0), 0);
$$;
revoke all on function public.galeria_lista(text, text, integer, integer) from public;
grant execute on function public.galeria_lista(text, text, integer, integer) to anon, authenticated;

-- ¿Está mi creación en la galería?
create or replace function public.galeria_mia(p_project uuid)
returns table (publicada boolean, autor text, megusta integer, inspiraciones integer)
language sql stable security definer set search_path = public as $$
  select true, g.autor, g.megusta, g.inspiraciones from public.galeria g where g.project_id = p_project and g.user_id = auth.uid();
$$;
revoke all on function public.galeria_mia(uuid) from public, anon;
grant execute on function public.galeria_mia(uuid) to authenticated;

create or replace function public.galeria_me_gusta(p_project uuid)
returns integer language plpgsql security definer set search_path = public as $$
declare v integer;
begin
  if auth.uid() is null then raise exception 'not_authenticated'; end if;
  if exists (select 1 from public.galeria_megusta where project_id = p_project and user_id = auth.uid()) then
    delete from public.galeria_megusta where project_id = p_project and user_id = auth.uid();
    update public.galeria set megusta = greatest(megusta - 1, 0) where project_id = p_project returning megusta into v;
  else
    insert into public.galeria_megusta (project_id, user_id) values (p_project, auth.uid());
    update public.galeria set megusta = megusta + 1 where project_id = p_project returning megusta into v;
  end if;
  return coalesce(v, 0);
end;
$$;
revoke all on function public.galeria_me_gusta(uuid) from public, anon;
grant execute on function public.galeria_me_gusta(uuid) to authenticated;

-- «Haz uno como este»: cuenta la inspiración y devuelve el formato y la idea de partida.
create or replace function public.galeria_inspirar(p_project uuid)
returns table (formato text, idea text)
language plpgsql security definer set search_path = public as $$
begin
  update public.galeria set inspiraciones = inspiraciones + 1 where project_id = p_project and not oculto;
  return query select g.formato, g.idea from public.galeria g where g.project_id = p_project and not g.oculto;
end;
$$;
revoke all on function public.galeria_inspirar(uuid) from public, anon;
grant execute on function public.galeria_inspirar(uuid) to authenticated;

-- Denunciar algo de la galería: con 3 personas distintas se oculta hasta que se revise.
create or replace function public.galeria_denunciar(p_project uuid, p_motivo text)
returns void language plpgsql security definer set search_path = public as $$
declare v_user uuid := auth.uid();
begin
  if v_user is null then raise exception 'not_authenticated'; end if;
  if char_length(trim(coalesce(p_motivo, ''))) not between 3 and 300 then raise exception 'bad_reason'; end if;
  if (select count(*) from public.content_reports where reporter = v_user and created_at > now() - interval '1 day') >= 20 then
    raise exception 'rate_limited';
  end if;
  if not exists (select 1 from public.galeria where project_id = p_project) then return; end if;
  if exists (select 1 from public.content_reports where reporter = v_user and project_id = p_project and tipo = 'galeria') then return; end if;
  insert into public.content_reports (reporter, project_id, reason, tipo) values (v_user, p_project, left(trim(p_motivo), 300), 'galeria');
  update public.galeria set oculto = true
   where project_id = p_project
     and (select count(distinct reporter) from public.content_reports where project_id = p_project and tipo = 'galeria') >= 3;
end;
$$;
revoke all on function public.galeria_denunciar(uuid, text) from public, anon;
grant execute on function public.galeria_denunciar(uuid, text) to authenticated;

-- La imagen de la galería va en WEBP (pesa poco en la lista).
update storage.buckets set allowed_mime_types = array['application/octet-stream', 'image/png', 'image/jpeg', 'image/webp', 'application/json']
 where id = 'escaparate';
