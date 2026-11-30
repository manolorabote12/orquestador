#!/usr/bin/env bash
# Prueba de las reglas de la Nube del Orquestador en un Postgres local que imita a Supabase (roles anon,
# authenticated y service_role; auth.uid() sale del JWT simulado). Uso:
#   PGHOST=/tmp/pg PGPORT=5433 bash prueba_nube.sh
set -euo pipefail
cd "$(dirname "$0")"
DB=nube_prueba
psql -U postgres -qc "drop database if exists $DB" -c "create database $DB" >/dev/null
q() { psql -U postgres -d $DB -v ON_ERROR_STOP=1 -qAt "$@" 2>&1 | grep -v NOTICE || true; }

q <<'SQL'
do $$ begin
  if not exists (select 1 from pg_roles where rolname = 'anon') then create role anon nologin; end if;
  if not exists (select 1 from pg_roles where rolname = 'authenticated') then create role authenticated nologin; end if;
  if not exists (select 1 from pg_roles where rolname = 'service_role') then create role service_role nologin bypassrls; end if;
end $$;
create schema auth;
create table auth.users (id uuid primary key, email text, email_confirmed_at timestamptz default now());
create function auth.uid() returns uuid language sql stable as
  $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
grant usage on schema auth to anon, authenticated, service_role;
grant execute on function auth.uid() to anon, authenticated, service_role;
-- Lo que Supabase da por defecto en public.
alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
alter default privileges in schema public grant all on sequences to anon, authenticated, service_role;
alter default privileges in schema public grant execute on functions to anon, authenticated, service_role;
grant usage on schema public to anon, authenticated, service_role;
insert into auth.users values
  ('00000000-0000-0000-0000-0000000000d1', 'dueno@x.es'),
  ('00000000-0000-0000-0000-0000000000a1', 'ana@x.es'),
  ('00000000-0000-0000-0000-0000000000b1', 'beto@x.es'),
  ('00000000-0000-0000-0000-0000000000c1', 'carla@x.es'),
  ('00000000-0000-0000-0000-0000000000e1', 'Pepa@x.es'),
  ('00000000-0000-0000-0000-0000000000e2', 'nadie@x.es');
update auth.users set email_confirmed_at = null where email = 'nadie@x.es';
SQL
q -f 001_nube.sql >/dev/null
q -f 004_duenos.sql >/dev/null

q <<'SQL'
insert into public.nube_apps (id, dueno, nombre, slug, esquema) values
 ('11111111-1111-1111-1111-111111111111', '00000000-0000-0000-0000-0000000000d1', 'Recetas', 'recetas',
  '{"colecciones": {"recetas": {"leer": "todos", "escribir": "propios"},
                    "notas": {"leer": "propios", "escribir": "propios"},
                    "tablon": {"leer": "usuarios", "escribir": "compartido"},
                    "avisos": {"leer": "usuarios", "escribir": "admin"},
                    "contacto": {"leer": "admin", "escribir": "publico"}}}'),
 ('22222222-2222-2222-2222-222222222222', '00000000-0000-0000-0000-0000000000c1', 'Otra', 'otra',
  '{"colecciones": {"notas": {"leer": "propios", "escribir": "propios"}}}');
SQL

FALLOS=0
# como <usuario|anon> <sql> -> salida (o ERROR)
como() {
  local quien=$1; shift
  local rol=authenticated sub=""
  case $quien in
    anon) rol=anon ;;
    dueno) sub=00000000-0000-0000-0000-0000000000d1 ;;
    ana) sub=00000000-0000-0000-0000-0000000000a1 ;;
    beto) sub=00000000-0000-0000-0000-0000000000b1 ;;
    carla) sub=00000000-0000-0000-0000-0000000000c1 ;;
    pepa) sub=00000000-0000-0000-0000-0000000000e1 ;;
    nadie) sub=00000000-0000-0000-0000-0000000000e2 ;;
  esac
  psql -U postgres -d $DB -qAt -v ON_ERROR_STOP=1 -c "begin; set local role $rol; set local request.jwt.claim.sub = '$sub'; $1; commit;" 2>&1 \
    | grep -v '^\(BEGIN\|SET\|COMMIT\)$' | sed 's/^psql:.*ERROR: */ERROR: /' | tr '\n' ' ' | sed 's/ *$//' || true
}
espera() {  # nombre esperado obtenido
  if [[ "$3" == $2 ]]; then echo "  OK    $1"; else echo "  FALLO $1  (esperaba '$2', salio '$3')"; FALLOS=$((FALLOS + 1)); fi
}
A=11111111-1111-1111-1111-111111111111
B=22222222-2222-2222-2222-222222222222

espera "el dueno es miembro al nacer la app" "dueno" "$(como dueno "select public.nube_rol('$A')")"
espera "sin cuenta no se une" "ERROR:*" "$(como anon "select public.nube_unirse('$A')")"
espera "ana se une" "usuario" "$(como ana "select public.nube_unirse('$A', 'Ana')")"
espera "beto se une" "usuario" "$(como beto "select public.nube_unirse('$A', 'Beto')")"
espera "ana no puede hacerse admin a mano" "ERROR:*" "$(como ana "update public.nube_miembros set rol='admin' where user_id=auth.uid()")"
espera "ana no se mete en otra app a mano" "ERROR:*" "$(como ana "insert into public.nube_miembros(app_id,user_id) values ('$B', auth.uid())")"
espera "ana cambia su nombre" "" "$(como ana "update public.nube_miembros set nombre='Ana G' where user_id=auth.uid()")"

espera "ana crea una receta" "1" "$(como ana "insert into public.nube_datos(app_id,coleccion,datos) values ('$A','recetas','{\"t\":\"tortilla\"}') returning 1")"
espera "las recetas las ve cualquiera, sin cuenta" "1" "$(como anon "select count(*) from public.nube_datos where coleccion='recetas'")"
espera "sin cuenta no crea recetas" "ERROR:*" "$(como anon "insert into public.nube_datos(app_id,coleccion,autor,datos) values ('$A','recetas',null,'{}')")"
espera "beto no edita la receta de ana" "0" "$(como beto "with u as (update public.nube_datos set datos='{\"t\":\"x\"}' where coleccion='recetas' returning 1) select count(*) from u")"
espera "beto no borra la receta de ana" "0" "$(como beto "with u as (delete from public.nube_datos where coleccion='recetas' returning 1) select count(*) from u")"
espera "ana edita la suya" "1" "$(como ana "with u as (update public.nube_datos set datos='{\"t\":\"tortilla v2\"}' where coleccion='recetas' returning 1) select count(*) from u")"
espera "ana no se la pasa a beto" "ERROR:*" "$(como ana "update public.nube_datos set autor='00000000-0000-0000-0000-0000000000b1' where coleccion='recetas'")"
espera "ana no se hace pasar por beto al crear" "ERROR:*" "$(como ana "insert into public.nube_datos(app_id,coleccion,autor,datos) values ('$A','recetas','00000000-0000-0000-0000-0000000000b1','{}')")"
espera "el dueno (admin) edita cualquier receta" "1" "$(como dueno "with u as (update public.nube_datos set datos=datos||'{\"ok\":1}' where coleccion='recetas' returning 1) select count(*) from u")"

como ana "insert into public.nube_datos(app_id,coleccion,datos) values ('$A','notas','{\"n\":\"secreto de ana\"}')" >/dev/null
espera "beto no ve las notas de ana" "0" "$(como beto "select count(*) from public.nube_datos where coleccion='notas'")"
espera "ana ve sus notas" "1" "$(como ana "select count(*) from public.nube_datos where coleccion='notas'")"
espera "el dueno ve todas las notas" "1" "$(como dueno "select count(*) from public.nube_datos where coleccion='notas'")"
espera "carla (otra app) no ve nada de esta" "0" "$(como carla "select count(*) from public.nube_datos where app_id='$A' and coleccion <> 'recetas'")"
espera "carla no escribe en esta app sin unirse" "ERROR:*" "$(como carla "insert into public.nube_datos(app_id,coleccion,datos) values ('$A','notas','{}')")"
espera "una coleccion que no existe no se escribe" "ERROR:*" "$(como ana "insert into public.nube_datos(app_id,coleccion,datos) values ('$A','inventada','{}')")"

como ana "insert into public.nube_datos(app_id,coleccion,datos) values ('$A','tablon','{\"m\":\"hola\"}')" >/dev/null
espera "tablon compartido: beto edita lo de ana" "1" "$(como beto "with u as (update public.nube_datos set datos='{\"m\":\"hola!\"}' where coleccion='tablon' returning 1) select count(*) from u")"
espera "tablon: sin cuenta no se ve" "0" "$(como anon "select count(*) from public.nube_datos where coleccion='tablon'")"
espera "avisos: ana no publica" "ERROR:*" "$(como ana "insert into public.nube_datos(app_id,coleccion,datos) values ('$A','avisos','{}')")"
espera "avisos: el dueno publica" "1" "$(como dueno "insert into public.nube_datos(app_id,coleccion,datos) values ('$A','avisos','{\"a\":1}') returning 1")"
espera "avisos: beto los lee" "1" "$(como beto "select count(*) from public.nube_datos where coleccion='avisos'")"

espera "contacto: sin cuenta se envia" "" "$(como anon "insert into public.nube_datos(app_id,coleccion,autor,datos) values ('$A','contacto',null,'{\"msg\":\"hola\"}')")"
espera "contacto: sin cuenta no se lee" "0" "$(como anon "select count(*) from public.nube_datos where coleccion='contacto'")"
espera "contacto: ana no lo lee" "0" "$(como ana "select count(*) from public.nube_datos where coleccion='contacto'")"
espera "contacto: el dueno lo lee" "1" "$(como dueno "select count(*) from public.nube_datos where coleccion='contacto'")"

espera "ana no ve la lista de miembros" "ERROR:*" "$(como ana "select count(*) from public.nube_miembros_lista('$A')")"
espera "el dueno ve la lista con correos" "3" "$(como dueno "select count(*) from public.nube_miembros_lista('$A')")"
espera "ana no se ve los correos de otros" "1" "$(como ana "select count(*) from public.nube_miembros where app_id='$A'")"
espera "ana no nombra admins" "ERROR:*" "$(como ana "select public.nube_cambiar_rol('$A','00000000-0000-0000-0000-0000000000b1','admin')")"
espera "el dueno nombra admin a beto" "" "$(como dueno "select public.nube_cambiar_rol('$A','00000000-0000-0000-0000-0000000000b1','admin')")"
espera "beto (admin) ya ve las notas de ana" "1" "$(como beto "select count(*) from public.nube_datos where coleccion='notas'")"
espera "beto (admin) no toca al dueno" "ERROR:*" "$(como beto "select public.nube_cambiar_rol('$A','00000000-0000-0000-0000-0000000000d1','fuera')")"
espera "beto (admin) no nombra admins" "ERROR:*" "$(como beto "select public.nube_cambiar_rol('$A','00000000-0000-0000-0000-0000000000a1','admin')")"
espera "beto (admin) echa a ana" "" "$(como beto "select public.nube_cambiar_rol('$A','00000000-0000-0000-0000-0000000000a1','fuera')")"
espera "ana fuera ya no crea" "ERROR:*" "$(como ana "insert into public.nube_datos(app_id,coleccion,datos) values ('$A','recetas','{}')")"

espera "el esquema se lee sin cuenta" "t" "$(como anon "select esquema ? 'colecciones' from public.nube_apps where slug='recetas'")"
espera "los creditos de IA no se ven" "ERROR:*" "$(como anon "select creditos_ia from public.nube_apps")"
espera "el dueno no se regala creditos" "ERROR:*" "$(como dueno "update public.nube_apps set creditos_ia=999999")"
espera "el dueno cierra el registro" "" "$(como dueno "update public.nube_apps set registro_abierto=false where id='$A'")"
espera "carla no puede unirse con el registro cerrado" "ERROR:*registros*" "$(como carla "select public.nube_unirse('$A')")"
espera "nadie gasta IA desde el movil" "ERROR:*" "$(como dueno "select public.nube_gastar_ia('$A', auth.uid(), 'chat', 1)")"
q -c "update public.nube_apps set creditos_ia=3 where id='$A'" >/dev/null
espera "el servidor cobra IA" "1" "$(q -c "select public.nube_gastar_ia('$A', null, 'chat', 2)")"
espera "sin creditos, no hay IA" "ERROR:*creditos*" "$(q -c "select public.nube_gastar_ia('$A', null, 'chat', 2)" 2>&1 | sed 's/^psql:.*ERROR: */ERROR: /')"

espera "nadie se devuelve creditos desde el movil" "ERROR:*" "$(como dueno "select public.nube_devolver_ia('$A', 100)")"

# Dueño por correo: la fabrica crea la app sin dueño; la reclama quien entra con ese correo confirmado.
C=55555555-5555-5555-5555-555555555555
q -c "insert into public.nube_apps (id, dueno, nombre, slug, correo_dueno, esquema) values ('$C', null, 'Pepa', 'pepa', 'pepa@x.es', '{\"colecciones\": {\"notas\": {\"leer\": \"propios\", \"escribir\": \"propios\"}}}')" >/dev/null
q -c "insert into public.nube_apps (id, dueno, nombre, slug, correo_dueno, esquema) values ('66666666-6666-6666-6666-666666666666', null, 'Nadie', 'nadie', 'nadie@x.es', '{}')" >/dev/null
espera "otra persona entra antes: es usuaria, no dueña" "usuario" "$(como ana "select public.nube_unirse('$C')")"
espera "ana no ve la lista (no es admin)" "ERROR:*" "$(como ana "select count(*) from public.nube_miembros_lista('$C')")"
espera "pepa (correo confirmado, otra mayuscula) reclama su app" "dueno" "$(como pepa "select public.nube_unirse('$C')")"
espera "la app ya tiene dueña" "00000000-0000-0000-0000-0000000000e1" "$(q -c "select dueno from public.nube_apps where id='$C'")"
espera "pepa ve la lista de miembros" "2" "$(como pepa "select count(*) from public.nube_miembros_lista('$C')")"
espera "sin confirmar el correo no se reclama" "usuario" "$(como nadie "select public.nube_unirse('66666666-6666-6666-6666-666666666666')")"

echo
if [[ $FALLOS -eq 0 ]]; then echo "TODO BIEN"; else echo "FALLOS: $FALLOS"; exit 1; fi
