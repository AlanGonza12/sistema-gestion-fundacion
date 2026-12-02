-- =====================================================================
-- 0011 · Funciones de acceso por pais
--
-- PROPIEDAD: Pareja 2 (Bastian Salas).
-- Requerimientos: RF05, RF07, RNF38 · pruebas en supabase/tests/01 y 02.
--
-- Contrato con el resto del equipo. Estas tres firmas son fijas; las
-- politicas RLS de todas las tablas de gestion (0014) las invocan:
--
--   public.es_administrador()                 -> boolean
--   public.puede_leer_pais(p_pais_id uuid)    -> boolean
--   public.puede_escribir_pais(p_pais_id uuid)-> boolean
--
-- Modelo de acceso (RF05):
--   Lectura   Administrador y Coordinador leen TODOS los paises (RF05c,
--             HU08). El Invitado tambien; lo que ve lo acota la matriz
--             de visibilidad por categoria, no el pais.
--   Escritura Administrador en todo. Coordinador en su pais principal o
--             en un pais con cobertura temporal vigente hoy. Invitado en
--             ninguno (RNF3).
--
-- El aislamiento por pais (RNF38) es, por tanto, sobre la escritura.
--
-- SECURITY DEFINER: las funciones leen `perfiles` y `cobertura_temporal`
-- saltando RLS, para que las politicas que las usan no entren en
-- recursion. `set search_path` fijo evita que un esquema ajeno las
-- suplante.
-- =====================================================================

-- pgTAP para las pruebas de politicas (RNF44). Vive aqui porque las
-- pruebas son responsabilidad de esta pareja.
create extension if not exists pgtap with schema extensions;

-- ---------------------------------------------------------------------
-- Perfil del usuario autenticado. Devuelve NULL sin sesion o si la
-- cuenta esta desactivada: una cuenta desactivada no accede a nada
-- aunque su token siga siendo valido (RF03).
-- ---------------------------------------------------------------------
create or replace function public.perfil_actual()
returns public.perfiles
language sql
stable
security definer
set search_path = public
as $$
  select p.*
  from public.perfiles p
  where p.id = auth.uid()
    and p.activo;
$$;

comment on function public.perfil_actual() is
  'Perfil activo del usuario en sesion, o NULL. Base de las demas funciones de acceso.';

-- ---------------------------------------------------------------------
-- RF68: unico rol con alcance global.
-- ---------------------------------------------------------------------
create or replace function public.es_administrador()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select coalesce((select rol = 'administrador' from public.perfil_actual()), false);
$$;

comment on function public.es_administrador() is
  'Verdadero solo para la cuenta activa con rol administrador (RF68).';

-- ---------------------------------------------------------------------
-- Fecha de hoy en la zona horaria del pais (RF07, RNF30).
--
-- Una cobertura "hasta el 20" debe seguir vigente a las 23:59 del 20 en
-- Montevideo aunque el servidor ya este en el 21 UTC. Se compara contra
-- la fecha local del pais autorizado, no contra la del servidor.
-- ---------------------------------------------------------------------
create or replace function public.fecha_local_pais(p_pais_id uuid)
returns date
language sql
stable
security definer
set search_path = public
as $$
  select (now() at time zone coalesce(
    (select zona_horaria from public.paises where id = p_pais_id),
    'UTC'
  ))::date;
$$;

-- ---------------------------------------------------------------------
-- Cobertura temporal vigente hoy para el usuario en sesion sobre un pais.
--
-- Vigente = no revocada y la fecha local del pais esta entre `desde` y
-- `hasta`, ambos inclusive. Extender es subir `hasta`; revocar es marcar
-- `revocada_en`. No hay tarea programada: la vigencia se recalcula en
-- cada consulta, y por eso caduca sola (RF07).
-- ---------------------------------------------------------------------
create or replace function public.tiene_cobertura_vigente(p_pais_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.cobertura_temporal c
    where c.coordinador_id = auth.uid()
      and c.pais_id = p_pais_id
      and c.revocada_en is null
      and public.fecha_local_pais(p_pais_id) between c.desde and c.hasta
  );
$$;

comment on function public.tiene_cobertura_vigente(uuid) is
  'Cobertura temporal vigente hoy, segun la fecha local del pais (RF06, RF07, RF66).';

-- ---------------------------------------------------------------------
-- LECTURA (RF05c, HU08, RF18).
--
-- Todo usuario activo con cuenta lee cualquier pais. El parametro se
-- conserva en la firma para que el contrato no cambie si mas adelante
-- FGE decide restringir la lectura del Invitado a un pais.
-- ---------------------------------------------------------------------
create or replace function public.puede_leer_pais(p_pais_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select (select id from public.perfil_actual()) is not null;
$$;

comment on function public.puede_leer_pais(uuid) is
  'Lectura multipais para toda cuenta activa (RF05c). Sin sesion o cuenta desactivada: falso.';

-- ---------------------------------------------------------------------
-- ESCRITURA (RF05a, RF05b, RNF3, RNF38).
--
-- Aqui vive el aislamiento por pais. Un Coordinador escribe en su pais
-- principal o en uno con cobertura vigente; nunca en otro. El Invitado
-- nunca escribe.
-- ---------------------------------------------------------------------
create or replace function public.puede_escribir_pais(p_pais_id uuid)
returns boolean
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_perfil public.perfiles;
begin
  v_perfil := public.perfil_actual();

  if v_perfil.id is null then
    return false;
  end if;

  if v_perfil.rol = 'administrador' then
    return true;
  end if;

  if v_perfil.rol = 'coordinador' then
    return v_perfil.pais_id = p_pais_id
        or public.tiene_cobertura_vigente(p_pais_id);
  end if;

  -- invitado, o cualquier rol futuro no contemplado: denegado.
  return false;
end;
$$;

comment on function public.puede_escribir_pais(uuid) is
  'Aislamiento por pais en escritura (RNF38): pais principal o cobertura vigente. Invitado nunca.';

-- ---------------------------------------------------------------------
-- Las funciones se exponen solo a usuarios autenticados. `anon` no
-- necesita llamarlas: sin sesion todas devuelven falso de todos modos.
-- ---------------------------------------------------------------------
revoke all on function public.perfil_actual() from public, anon;
revoke all on function public.es_administrador() from public, anon;
revoke all on function public.fecha_local_pais(uuid) from public, anon;
revoke all on function public.tiene_cobertura_vigente(uuid) from public, anon;
revoke all on function public.puede_leer_pais(uuid) from public, anon;
revoke all on function public.puede_escribir_pais(uuid) from public, anon;

grant execute on function public.perfil_actual() to authenticated;
grant execute on function public.es_administrador() to authenticated;
grant execute on function public.fecha_local_pais(uuid) to authenticated;
grant execute on function public.tiene_cobertura_vigente(uuid) to authenticated;
grant execute on function public.puede_leer_pais(uuid) to authenticated;
grant execute on function public.puede_escribir_pais(uuid) to authenticated;
