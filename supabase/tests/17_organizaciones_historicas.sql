-- =====================================================================
-- 17 · Organizaciones historicas (0026) y busqueda por nombre (RF20)
--
-- PROPIEDAD: Pareja 2 (Bastian Salas), sobre la migracion 0026 de la
-- pareja 1.
-- Requerimientos: RF20, RF26 · HU08, HU10.
--
-- Se prueba sobre la tabla real con sesion de Coordinador: la migracion 0023
-- original de esta regla bloqueaba tambien la reactivacion y ninguna prueba
-- lo detectaba, porque no habia prueba.
-- =====================================================================
begin;
select plan(9);

truncate public.paises, public.perfiles, public.cobertura_temporal cascade;

insert into public.paises (id, codigo, nombre, codigo_telefonico, zona_horaria) values
  ('00000000-0000-0000-0000-0000000000c1', 'CL', 'Chile', '+56', 'America/Santiago');

insert into auth.users (id, instance_id, aud, role, email, encrypted_password,
                        email_confirmed_at, created_at, updated_at,
                        raw_app_meta_data, raw_user_meta_data) values
  ('10000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'coord.cl@fge.test', '', now(), now(), now(), '{}', '{}');

insert into public.perfiles (id, rol, pais_id, nombre, correo) values
  ('10000000-0000-0000-0000-000000000002', 'coordinador', '00000000-0000-0000-0000-0000000000c1', 'Coord Chile', 'coord.cl@fge.test');

insert into public.organizaciones (id, nombre, representante, telefono, correo, redes_sociales,
  pais_id, region, comuna, direccion, tipo, publico_objetivo, beneficiarios_atendidos, descripcion) values
  ('30000000-0000-0000-0000-000000000001', 'Comedor Maipú', 'R',
   '{"numero":"1","tipo":"movil","titular":"organizacion"}'::jsonb, '{"posee":false}'::jsonb, '{"posee":false}'::jsonb,
   '00000000-0000-0000-0000-0000000000c1', 'Metropolitana', 'Maipú', 'Calle 1', 'comedor_solidario_merendero', 'Familias', 10, 'Descripcion original');

select set_config('request.jwt.claims', '{"sub":"10000000-0000-0000-0000-000000000002","role":"authenticated"}', true);
set local role authenticated;

-- ---------------------------------------------------------------------
-- RF20: busqueda insensible a mayusculas y acentos sobre la columna
-- generada, con el mismo patron que arma listarOrganizaciones().
-- ---------------------------------------------------------------------
select is(
  (select count(*)::int from public.organizaciones where nombre_normalizado ilike '%maipu%'),
  1, 'RF20: "maipu" encuentra "Comedor Maipú"');

select is(
  (select count(*)::int from public.organizaciones
    where nombre_normalizado ilike '%' || lower(public.f_unaccent('MAIPÚ')) || '%'),
  1, 'RF20: "MAIPÚ" tambien la encuentra');

-- ---------------------------------------------------------------------
-- RF26: archivar, conservar, bloquear edicion, reactivar.
-- ---------------------------------------------------------------------
select lives_ok(
  $$ update public.organizaciones set estado = 'historica', archivada_en = now()
      where id = '30000000-0000-0000-0000-000000000001' $$,
  'RF26: el Coordinador archiva una Organizacion activa de su pais');

select is(
  (select count(*)::int from public.organizaciones where estado = 'activa'),
  0, 'HU10: la historica no aparece entre las activas');

select is(
  (select descripcion from public.organizaciones where id = '30000000-0000-0000-0000-000000000001'),
  'Descripcion original', 'HU10: la historica conserva sus antecedentes');

select throws_ok(
  $$ update public.organizaciones set descripcion = 'Alterada'
      where id = '30000000-0000-0000-0000-000000000001' $$,
  'P0001', null,
  'RF26: una Organizacion historica no se edita');

select lives_ok(
  $$ update public.organizaciones set estado = 'activa'
      where id = '30000000-0000-0000-0000-000000000001' $$,
  'RF26: una Organizacion historica se puede reactivar');

select is(
  (select row(estado, archivada_en is null)::text from public.organizaciones
    where id = '30000000-0000-0000-0000-000000000001'),
  '(activa,t)',
  'al reactivarse vuelve a activa y se limpia la fecha de archivo');

select lives_ok(
  $$ update public.organizaciones set descripcion = 'Editada tras reactivar'
      where id = '30000000-0000-0000-0000-000000000001' $$,
  'reactivada, vuelve a ser editable');

select * from finish();
rollback;
