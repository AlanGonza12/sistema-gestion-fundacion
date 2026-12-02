-- =====================================================================
-- 03 · Politicas RLS de las tablas de acceso
--
-- PROPIEDAD: Pareja 2 (Bastian Salas).
-- Requerimientos: RF03, RF04, RF06, RNF3, RNF26, RNF38, RNF44.
--
-- Escritas ANTES que las politicas de 0012. Verifican quien puede leer y
-- escribir `paises`, `perfiles` y `cobertura_temporal`:
--
--   paises              todos leen (el sitio publico muestra cifras por
--                       pais); solo el Administrador escribe (RF04).
--   perfiles            cada cuenta lee la suya; el Administrador lee y
--                       escribe todas (RF03).
--   cobertura_temporal  el Coordinador lee las suyas; el Administrador
--                       lee y escribe todas (RF06). Nadie las borra.
--
-- Ninguna de las tres admite DELETE por ningun rol (RNF26): se desactiva
-- o se revoca, nunca se elimina.
-- =====================================================================
begin;
select plan(22);

truncate public.paises, public.perfiles, public.cobertura_temporal cascade;

insert into public.paises (id, codigo, nombre, codigo_telefonico, zona_horaria, activo) values
  ('00000000-0000-0000-0000-0000000000c1', 'CL', 'Chile',     '+56',  'America/Santiago', true),
  ('00000000-0000-0000-0000-0000000000a2', 'AR', 'Argentina', '+54',  'America/Argentina/Buenos_Aires', true),
  ('00000000-0000-0000-0000-0000000000e3', 'UY', 'Uruguay',   '+598', 'America/Montevideo', true),
  ('00000000-0000-0000-0000-0000000000d4', 'PY', 'Paraguay',  '+595', 'America/Asuncion', false);

insert into auth.users (id, instance_id, aud, role, email, encrypted_password,
                        email_confirmed_at, created_at, updated_at,
                        raw_app_meta_data, raw_user_meta_data) values
  ('10000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'admin@fge.test',    '', now(), now(), now(), '{}', '{}'),
  ('10000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'coord.cl@fge.test', '', now(), now(), now(), '{}', '{}'),
  ('10000000-0000-0000-0000-000000000003', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'coord.ar@fge.test', '', now(), now(), now(), '{}', '{}'),
  ('10000000-0000-0000-0000-000000000004', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'invitado@ext.test', '', now(), now(), now(), '{}', '{}');

insert into public.perfiles (id, rol, pais_id, nombre, correo) values
  ('10000000-0000-0000-0000-000000000001', 'administrador', null,                                   'Admin',           'admin@fge.test'),
  ('10000000-0000-0000-0000-000000000002', 'coordinador',   '00000000-0000-0000-0000-0000000000c1', 'Coord Chile',     'coord.cl@fge.test'),
  ('10000000-0000-0000-0000-000000000003', 'coordinador',   '00000000-0000-0000-0000-0000000000a2', 'Coord Argentina', 'coord.ar@fge.test'),
  ('10000000-0000-0000-0000-000000000004', 'invitado',      null,                                   'Invitado',        'invitado@ext.test');

insert into public.cobertura_temporal (id, coordinador_id, pais_id, motivo, desde, hasta, otorgada_por) values
  ('20000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-0000000000a2', 'Vacaciones', current_date - 1, current_date + 1, '10000000-0000-0000-0000-000000000001'),
  ('20000000-0000-0000-0000-000000000002', '10000000-0000-0000-0000-000000000003', '00000000-0000-0000-0000-0000000000c1', 'Licencia',   current_date - 1, current_date + 1, '10000000-0000-0000-0000-000000000001');

-- RLS habilitado en las tres tablas
select is((select relrowsecurity from pg_class where oid = 'public.paises'::regclass), true, 'paises tiene RLS');
select is((select relrowsecurity from pg_class where oid = 'public.perfiles'::regclass), true, 'perfiles tiene RLS');
select is((select relrowsecurity from pg_class where oid = 'public.cobertura_temporal'::regclass), true, 'cobertura_temporal tiene RLS');

-- ---------------------------------------------------------------------
-- anon: lee paises activos, no escribe nada, no ve perfiles
-- ---------------------------------------------------------------------
set local role anon;
select set_config('request.jwt.claims', '', true);

select is((select count(*) from public.paises), 3::bigint, 'anon lee solo los paises activos');
select is((select count(*) from public.perfiles), 0::bigint, 'anon no lee perfiles');
select is((select count(*) from public.cobertura_temporal), 0::bigint, 'anon no lee coberturas');
select throws_ok(
  $$ insert into public.paises (codigo, nombre, codigo_telefonico, zona_horaria) values ('BO','Bolivia','+591','America/La_Paz') $$,
  '42501', null, 'anon no inserta paises'
);

-- ---------------------------------------------------------------------
-- Coordinador de Chile
-- ---------------------------------------------------------------------
reset role;
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"10000000-0000-0000-0000-000000000002","role":"authenticated"}', true);

select is((select count(*) from public.paises), 4::bigint, 'Coordinador lee todos los paises, incluidos inactivos');
select is((select count(*) from public.perfiles), 1::bigint, 'Coordinador lee solo su propio perfil');
select is((select id from public.perfiles), '10000000-0000-0000-0000-000000000002'::uuid, 'el perfil que lee es el suyo');
select is((select count(*) from public.cobertura_temporal), 1::bigint, 'Coordinador lee solo sus coberturas');

-- Escrituras del Coordinador: RLS las filtra en silencio (0 filas), asi
-- que se ejecuta el update y se comprueba que nada cambio.
update public.paises set nombre = 'X' where codigo = 'CL';
update public.perfiles set nombre = 'Hackeado' where id = '10000000-0000-0000-0000-000000000003';
update public.perfiles set rol = 'administrador' where id = '10000000-0000-0000-0000-000000000002';

reset role;
select is((select nombre from public.paises where codigo = 'CL'), 'Chile', 'Coordinador no modifica paises');
select is((select nombre from public.perfiles where id = '10000000-0000-0000-0000-000000000003'), 'Coord Argentina', 'Coordinador no modifica el perfil de otro');
select is((select rol from public.perfiles where id = '10000000-0000-0000-0000-000000000002'), 'coordinador'::public.rol_usuario, 'RF68: Coordinador no se cambia el rol a si mismo');

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"10000000-0000-0000-0000-000000000002","role":"authenticated"}', true);

select throws_ok(
  $$ insert into public.cobertura_temporal (coordinador_id, pais_id, motivo, desde, hasta, otorgada_por)
     values ('10000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-0000000000e3', 'auto', current_date, current_date + 5, '10000000-0000-0000-0000-000000000002') $$,
  '42501', null, 'RF06: Coordinador no se otorga coberturas'
);

-- ---------------------------------------------------------------------
-- Invitado: lee paises y su perfil, nada mas
-- ---------------------------------------------------------------------
select set_config('request.jwt.claims', '{"sub":"10000000-0000-0000-0000-000000000004","role":"authenticated"}', true);

select is((select count(*) from public.perfiles), 1::bigint, 'Invitado lee solo su perfil');
select is((select count(*) from public.cobertura_temporal), 0::bigint, 'Invitado no lee coberturas');

-- ---------------------------------------------------------------------
-- Administrador: lee y escribe todo; tampoco borra
-- ---------------------------------------------------------------------
select set_config('request.jwt.claims', '{"sub":"10000000-0000-0000-0000-000000000001","role":"authenticated"}', true);

select is((select count(*) from public.perfiles), 4::bigint, 'Administrador lee todos los perfiles');
select is((select count(*) from public.cobertura_temporal), 2::bigint, 'Administrador lee todas las coberturas');
select lives_ok(
  $$ insert into public.cobertura_temporal (coordinador_id, pais_id, motivo, desde, hasta, otorgada_por)
     values ('10000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-0000000000e3', 'Cobertura', current_date, current_date + 5, '10000000-0000-0000-0000-000000000001') $$,
  'Administrador otorga coberturas (RF06)'
);
select lives_ok(
  $$ update public.paises set activo = true where codigo = 'PY' $$,
  'Administrador modifica paises (RF04)'
);
select throws_ok(
  $$ delete from public.paises where codigo = 'PY' $$,
  '42501', null, 'RNF26: ni el Administrador borra paises'
);

select * from finish();
rollback;
