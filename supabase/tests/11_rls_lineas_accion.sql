-- =====================================================================
-- 11 · Lineas de accion (con RF103, la asociacion directa ya no existe)
--
-- PROPIEDAD: Pareja 2 (Bastian Salas).
-- Requerimientos: RF33, RF72, RF78 · RNF3, RNF38 · HU13.
--
-- Comprueba lo que la Pareja 3 necesita para RF78: que se puedan leer las
-- lineas de un Programa, asociar solo algunas a una Organizacion, agregar
-- mas despues sin tocar las anteriores, y que nada de eso cruce la
-- frontera del pais.
-- =====================================================================
begin;
select plan(6);

truncate public.paises, public.perfiles, public.cobertura_temporal cascade;
truncate public.programas cascade;

insert into public.paises (id, codigo, nombre, codigo_telefonico, zona_horaria) values
  ('00000000-0000-0000-0000-0000000000c1', 'CL', 'Chile',     '+56', 'America/Santiago'),
  ('00000000-0000-0000-0000-0000000000a2', 'AR', 'Argentina', '+54', 'America/Argentina/Buenos_Aires');

insert into auth.users (id, instance_id, aud, role, email, encrypted_password,
                        email_confirmed_at, created_at, updated_at,
                        raw_app_meta_data, raw_user_meta_data) values
  ('10000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'admin@fge.test',    '', now(), now(), now(), '{}', '{}'),
  ('10000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'coord.cl@fge.test', '', now(), now(), now(), '{}', '{}'),
  ('10000000-0000-0000-0000-000000000004', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'invitado@ext.test', '', now(), now(), now(), '{}', '{}');

insert into public.perfiles (id, rol, pais_id, nombre, correo) values
  ('10000000-0000-0000-0000-000000000001', 'administrador', null,                                   'Admin',       'admin@fge.test'),
  ('10000000-0000-0000-0000-000000000002', 'coordinador',   '00000000-0000-0000-0000-0000000000c1', 'Coord Chile', 'coord.cl@fge.test'),
  ('10000000-0000-0000-0000-000000000004', 'invitado',      null,                                   'Invitado',    'invitado@ext.test');

insert into public.programas (id, nombre, objetivo_general, objetivos_especificos, descripcion, resultados_esperados) values
  ('40000000-0000-0000-0000-000000000001', 'Programa de Formalización',
   'Apoyar la obtención de personalidad jurídica.', 'Inicio de actividades; domicilio comercial.',
   'Acompañamiento legal.', 'Organización formalizada.');

-- RF72: cada linea con su propio resultado esperado.
insert into public.lineas_accion (id, programa_id, nombre, resultado_esperado, orden) values
  ('50000000-0000-0000-0000-000000000001', '40000000-0000-0000-0000-000000000001', 'Inicio de actividades', 'Registro tributario vigente', 1),
  ('50000000-0000-0000-0000-000000000002', '40000000-0000-0000-0000-000000000001', 'Domicilio comercial',   'Contrato de arriendo vigente', 2),
  ('50000000-0000-0000-0000-000000000003', '40000000-0000-0000-0000-000000000001', 'Contabilidad ordenada', 'Libro contable al día', 3);

insert into public.organizaciones (id, nombre, representante, telefono, correo, redes_sociales,
  pais_id, region, comuna, direccion, tipo, publico_objetivo, beneficiarios_atendidos, descripcion) values
  ('30000000-0000-0000-0000-0000000000c1', 'Comedor Chile', 'R',
   '{"numero":"1","tipo":"movil","titular":"organizacion"}'::jsonb, '{"posee":false}'::jsonb, '{"posee":false}'::jsonb,
   '00000000-0000-0000-0000-0000000000c1', 'Metropolitana', 'Santiago', 'Calle 1', 'comedor_solidario_merendero', 'Familias', 10, 'D'),
  ('30000000-0000-0000-0000-0000000000a2', 'Comedor Argentina', 'R',
   '{"numero":"2","tipo":"movil","titular":"organizacion"}'::jsonb, '{"posee":false}'::jsonb, '{"posee":false}'::jsonb,
   '00000000-0000-0000-0000-0000000000a2', 'Buenos Aires', 'La Plata', 'Calle 2', 'comedor_solidario_merendero', 'Familias', 20, 'D');

-- ---------------------------------------------------------------------
-- Coordinador de Chile, sin cobertura sobre Argentina.
-- ---------------------------------------------------------------------
select set_config('request.jwt.claims', '{"sub":"10000000-0000-0000-0000-000000000002","role":"authenticated"}', true);
set local role authenticated;

select is(
  (select count(*)::int from public.lineas_accion
    where programa_id = '40000000-0000-0000-0000-000000000001'),
  3, 'RF72: un Coordinador lee las lineas de accion del Programa');

select throws_ok(
  $$ insert into public.lineas_accion (programa_id, nombre, resultado_esperado)
     values ('40000000-0000-0000-0000-000000000001', 'Linea propia', 'R') $$,
  '42501',
  'new row violates row-level security policy for table "lineas_accion"',
  'RF72: un Coordinador no inventa lineas de accion; son del Programa');

-- RF103 (0044): la Organizacion se relaciona con un Programa a traves de
-- sus Planes. Las tablas puente de RF33/RF78 ya no existen.
reset role;
select ok(
  to_regclass('public.organizacion_programa') is null and to_regclass('public.organizacion_linea_accion') is null,
  'RF103: ya no existen las tablas puente Organizacion–Programa y Organizacion–linea');

-- ---------------------------------------------------------------------
-- Ninguna tabla queda sin RLS (RNF38)
--
-- Las tablas de fases posteriores no tienen politica todavia, y esa es la
-- postura correcta: sin politica no hay acceso. Lo que no puede pasar es
-- que queden con RLS apagado, porque entonces las lee y las escribe
-- cualquier cuenta con sesion. Ocurrio hasta la migracion 0022.
-- ---------------------------------------------------------------------
reset role;

select is(
  (select count(*)::int from pg_class c
     join pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'public' and c.relkind = 'r' and not c.relrowsecurity),
  0, 'RNF38: ninguna tabla del esquema publico queda con RLS desactivado');

select set_config('request.jwt.claims', '{"sub":"10000000-0000-0000-0000-000000000004","role":"authenticated"}', true);
set local role authenticated;

select throws_ok(
  $$ insert into public.indicadores (id, nombre, unidad)
     values (gen_random_uuid(), 'Inventado por invitado', 'unidades') $$,
  '42501', null,
  -- Desde 0034 el catalogo es cerrado: el rechazo llega por privilegio, antes que por RLS.
  'RNF3: el Invitado no escribe en una tabla de una fase posterior');

select is(
  (select count(*)::int from public.donaciones),
  0, 'RNF38: una tabla sin politica no devuelve filas a una cuenta con sesion');

select * from finish();
rollback;
