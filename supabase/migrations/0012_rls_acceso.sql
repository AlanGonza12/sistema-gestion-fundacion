-- =====================================================================
-- 0012 · Politicas RLS de las tablas de acceso
--
-- PROPIEDAD: Pareja 2 (Bastian Salas).
-- Requerimientos: RF03, RF04, RF06, RF68 · RNF3, RNF26, RNF38.
-- Pruebas: supabase/tests/03_rls_tablas_acceso.sql
--
-- Las tablas de gestion (organizaciones, planes, acciones...) no van
-- aqui: sus politicas las escribe Franccesco en 0014_rls_gestion.sql
-- apoyandose en puede_leer_pais() y puede_escribir_pais().
--
-- Principio: sin politica no hay acceso. Cada tabla declara
-- explicitamente quien lee y quien escribe; lo que no esta declarado
-- queda denegado. DELETE se revoca a nivel de privilegio en las tres
-- tablas (RNF26): se desactiva o se revoca, nunca se borra.
-- =====================================================================

-- ---------------------------------------------------------------------
-- paises (RF04)
--   lectura   anon ve los activos (el sitio publico muestra cifras por
--             pais); toda cuenta ve todos, incluidos los desactivados,
--             porque el Administrador los gestiona desde la plataforma.
--   escritura solo el Administrador.
-- ---------------------------------------------------------------------
alter table public.paises enable row level security;

create policy paises_lectura_publica
  on public.paises for select
  to anon
  using (activo);

create policy paises_lectura_autenticada
  on public.paises for select
  to authenticated
  using (true);

create policy paises_alta_administrador
  on public.paises for insert
  to authenticated
  with check (public.es_administrador());

create policy paises_edicion_administrador
  on public.paises for update
  to authenticated
  using (public.es_administrador())
  with check (public.es_administrador());

revoke delete on public.paises from anon, authenticated;

-- ---------------------------------------------------------------------
-- perfiles (RF03, RF68)
--   lectura   cada cuenta la suya; el Administrador todas.
--   escritura solo el Administrador. Un Coordinador no edita ni siquiera
--             su propio perfil desde aqui: si pudiera, podria cambiarse
--             el rol (RF68). Los datos que la persona si puede editar
--             (nombre) pasan por una Action que valida el campo.
-- ---------------------------------------------------------------------
alter table public.perfiles enable row level security;

create policy perfiles_lectura_propia
  on public.perfiles for select
  to authenticated
  using (id = auth.uid() or public.es_administrador());

create policy perfiles_alta_administrador
  on public.perfiles for insert
  to authenticated
  with check (public.es_administrador());

create policy perfiles_edicion_administrador
  on public.perfiles for update
  to authenticated
  using (public.es_administrador())
  with check (public.es_administrador());

revoke delete on public.perfiles from anon, authenticated;

-- ---------------------------------------------------------------------
-- cobertura_temporal (RF06, RF66, RF67)
--   lectura   el Coordinador ve las suyas; el Administrador todas.
--   escritura solo el Administrador: otorgar, extender, revocar.
--             Un Coordinador jamas se otorga cobertura a si mismo ni a
--             otro (HU04).
-- ---------------------------------------------------------------------
alter table public.cobertura_temporal enable row level security;

create policy cobertura_lectura_propia
  on public.cobertura_temporal for select
  to authenticated
  using (coordinador_id = auth.uid() or public.es_administrador());

create policy cobertura_alta_administrador
  on public.cobertura_temporal for insert
  to authenticated
  with check (public.es_administrador());

create policy cobertura_edicion_administrador
  on public.cobertura_temporal for update
  to authenticated
  using (public.es_administrador())
  with check (public.es_administrador());

revoke delete on public.cobertura_temporal from anon, authenticated;
