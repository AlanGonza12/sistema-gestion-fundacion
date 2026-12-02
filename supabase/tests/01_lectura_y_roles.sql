-- =====================================================================
-- 01 · Lectura multipais y roles
--
-- PROPIEDAD: Pareja 2 (Bastian Salas).
-- Requerimientos: RF03, RF05c, RF68, RNF44 · HU08.
--
-- Estas pruebas se escribieron ANTES que las funciones de 0011. Definen
-- el comportamiento; el codigo se ajusta a ellas, no al reves.
--
-- Modelo verificado aqui:
--   - Toda cuenta activa lee cualquier pais (RF05c). El Coordinador de
--     Chile SI lee Argentina: el aislamiento por pais es de escritura.
--   - Sin sesion, o con cuenta desactivada, no se lee nada.
--   - Solo existe una cuenta activa de Administrador (RF68).
-- =====================================================================
begin;
select plan(16);

-- ---------------------------------------------------------------------
-- Datos de prueba. UUID fijos para que los mensajes de fallo se lean.
--
-- Las pruebas no dependen del seed: se vacian las tablas de acceso al
-- inicio. Todo ocurre dentro de la transaccion, que termina en rollback.
-- ---------------------------------------------------------------------
truncate public.paises, public.perfiles, public.cobertura_temporal cascade;

insert into public.paises (id, codigo, nombre, codigo_telefonico, zona_horaria) values
  ('00000000-0000-0000-0000-0000000000c1', 'CL', 'Chile',     '+56',  'America/Santiago'),
  ('00000000-0000-0000-0000-0000000000a2', 'AR', 'Argentina', '+54',  'America/Argentina/Buenos_Aires'),
  ('00000000-0000-0000-0000-0000000000e3', 'UY', 'Uruguay',   '+598', 'America/Montevideo');

insert into auth.users (id, instance_id, aud, role, email, encrypted_password,
                        email_confirmed_at, created_at, updated_at,
                        raw_app_meta_data, raw_user_meta_data) values
  ('10000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'admin@fge.test',     '', now(), now(), now(), '{}', '{}'),
  ('10000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'coord.cl@fge.test',  '', now(), now(), now(), '{}', '{}'),
  ('10000000-0000-0000-0000-000000000003', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'coord.ar@fge.test',  '', now(), now(), now(), '{}', '{}'),
  ('10000000-0000-0000-0000-000000000004', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'invitado@ext.test',  '', now(), now(), now(), '{}', '{}'),
  ('10000000-0000-0000-0000-000000000005', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'inactivo@fge.test',  '', now(), now(), now(), '{}', '{}'),
  ('10000000-0000-0000-0000-000000000006', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'admin2@fge.test',    '', now(), now(), now(), '{}', '{}');

insert into public.perfiles (id, rol, pais_id, nombre, correo, activo) values
  ('10000000-0000-0000-0000-000000000001', 'administrador', null,                                   'Admin',          'admin@fge.test',    true),
  ('10000000-0000-0000-0000-000000000002', 'coordinador',   '00000000-0000-0000-0000-0000000000c1', 'Coord Chile',    'coord.cl@fge.test', true),
  ('10000000-0000-0000-0000-000000000003', 'coordinador',   '00000000-0000-0000-0000-0000000000a2', 'Coord Argentina','coord.ar@fge.test', true),
  ('10000000-0000-0000-0000-000000000004', 'invitado',      null,                                   'Invitado',       'invitado@ext.test', true),
  ('10000000-0000-0000-0000-000000000005', 'coordinador',   '00000000-0000-0000-0000-0000000000c1', 'Inactivo',       'inactivo@fge.test', false);

-- ---------------------------------------------------------------------
-- Restricciones del contrato (0001)
-- ---------------------------------------------------------------------
select throws_ok(
  $$ insert into public.perfiles (id, rol, pais_id, nombre, correo)
     values ('10000000-0000-0000-0000-000000000006', 'administrador', null, 'Admin 2', 'admin2@fge.test') $$,
  '23505',
  null,
  'RF68: no puede existir una segunda cuenta activa de Administrador'
);

select throws_ok(
  $$ insert into public.perfiles (id, rol, pais_id, nombre, correo)
     values ('10000000-0000-0000-0000-000000000006', 'coordinador', null, 'Sin pais', 'admin2@fge.test') $$,
  '23514',
  null,
  'HU01: un Coordinador siempre tiene pais principal'
);

-- ---------------------------------------------------------------------
-- Sin sesion
-- ---------------------------------------------------------------------
set local role anon;

select throws_ok(
  $$ select public.puede_leer_pais('00000000-0000-0000-0000-0000000000c1') $$,
  '42501',
  null,
  'anon no puede siquiera invocar las funciones de acceso'
);

reset role;
set local role authenticated;
select set_config('request.jwt.claims', '', true);

select is(
  public.puede_leer_pais('00000000-0000-0000-0000-0000000000c1'),
  false,
  'token sin sub: no lee'
);

select is(public.es_administrador(), false, 'token sin sub: no es administrador');

-- ---------------------------------------------------------------------
-- Administrador
-- ---------------------------------------------------------------------
select set_config('request.jwt.claims', '{"sub":"10000000-0000-0000-0000-000000000001","role":"authenticated"}', true);

select is(public.es_administrador(), true, 'el Administrador es reconocido como tal');
select is(public.puede_leer_pais('00000000-0000-0000-0000-0000000000a2'), true, 'Administrador lee Argentina');

-- ---------------------------------------------------------------------
-- Coordinador de Chile: lee TODOS los paises (RF05c)
-- ---------------------------------------------------------------------
select set_config('request.jwt.claims', '{"sub":"10000000-0000-0000-0000-000000000002","role":"authenticated"}', true);

select is(public.es_administrador(), false, 'un Coordinador no es Administrador');
select is(public.puede_leer_pais('00000000-0000-0000-0000-0000000000c1'), true, 'Coordinador de Chile lee Chile');
select is(public.puede_leer_pais('00000000-0000-0000-0000-0000000000a2'), true, 'RF05c: Coordinador de Chile lee Argentina');
select is(public.puede_leer_pais('00000000-0000-0000-0000-0000000000e3'), true, 'RF05c: Coordinador de Chile lee Uruguay');

-- ---------------------------------------------------------------------
-- Invitado: lee (lo que ve lo acota la matriz de visibilidad, no el pais)
-- ---------------------------------------------------------------------
select set_config('request.jwt.claims', '{"sub":"10000000-0000-0000-0000-000000000004","role":"authenticated"}', true);

select is(public.puede_leer_pais('00000000-0000-0000-0000-0000000000c1'), true, 'Invitado activo lee');
select is(public.es_administrador(), false, 'Invitado no es Administrador');

-- ---------------------------------------------------------------------
-- Cuenta desactivada (RF03): token valido, acceso nulo
-- ---------------------------------------------------------------------
select set_config('request.jwt.claims', '{"sub":"10000000-0000-0000-0000-000000000005","role":"authenticated"}', true);

select is(public.puede_leer_pais('00000000-0000-0000-0000-0000000000c1'), false, 'cuenta desactivada no lee ni su propio pais');
select is((select id from public.perfil_actual()), null::uuid, 'cuenta desactivada no tiene perfil actual');

-- ---------------------------------------------------------------------
-- Usuario autenticado sin perfil (creado en auth pero no en perfiles)
-- ---------------------------------------------------------------------
select set_config('request.jwt.claims', '{"sub":"10000000-0000-0000-0000-000000000006","role":"authenticated"}', true);

select is(public.puede_leer_pais('00000000-0000-0000-0000-0000000000c1'), false, 'usuario sin perfil no lee');

select * from finish();
rollback;
