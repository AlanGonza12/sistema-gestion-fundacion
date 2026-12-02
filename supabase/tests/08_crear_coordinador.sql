-- =====================================================================
-- 08 · Alta de Coordinador desde la plataforma
--
-- PROPIEDAD: Pareja 2 (Bastian Salas).
-- Requerimientos: RF03, RF68 · HU06.
--
-- crear_coordinador() es la unica via para dar de alta una cuenta sin
-- usar service_role. Se prueba quien puede llamarla, que la cuenta nace
-- como Coordinador y que el alta queda auditada (RF64).
-- =====================================================================
begin;
select plan(8);

truncate public.paises, public.perfiles, public.cobertura_temporal cascade;
truncate public.auditoria;

insert into public.paises (id, codigo, nombre, codigo_telefonico, zona_horaria, activo) values
  ('00000000-0000-0000-0000-0000000000c1', 'CL', 'Chile',     '+56', 'America/Santiago', true),
  ('00000000-0000-0000-0000-0000000000a2', 'AR', 'Argentina', '+54', 'America/Argentina/Buenos_Aires', false);

insert into auth.users (id, instance_id, aud, role, email, encrypted_password,
                        email_confirmed_at, created_at, updated_at,
                        raw_app_meta_data, raw_user_meta_data) values
  ('10000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'admin@fge.test',    '', now(), now(), now(), '{}', '{}'),
  ('10000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'coord.cl@fge.test', '', now(), now(), now(), '{}', '{}');

insert into public.perfiles (id, rol, pais_id, nombre, correo) values
  ('10000000-0000-0000-0000-000000000001', 'administrador', null,                                   'Admin',       'admin@fge.test'),
  ('10000000-0000-0000-0000-000000000002', 'coordinador',   '00000000-0000-0000-0000-0000000000c1', 'Coord Chile', 'coord.cl@fge.test');

-- Un Coordinador no crea cuentas.
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"10000000-0000-0000-0000-000000000002","role":"authenticated"}', true);

select throws_ok(
  $$ select public.crear_coordinador('nuevo@fge.test', 'Nueva Coord', '00000000-0000-0000-0000-0000000000c1', 'Secreta123') $$,
  '42501',
  'RF03: solo el Administrador puede crear cuentas de Coordinador',
  'RF03: un Coordinador no puede crear cuentas');

-- El Administrador si.
select set_config('request.jwt.claims', '{"sub":"10000000-0000-0000-0000-000000000001","role":"authenticated"}', true);

select lives_ok(
  $$ select public.crear_coordinador('Nuevo@FGE.test ', 'Nueva Coord', '00000000-0000-0000-0000-0000000000c1', 'Secreta123') $$,
  'RF03: el Administrador crea una cuenta de Coordinador');

-- Las comprobaciones leen auth.users, que el rol authenticated no ve.
reset role;

select is(
  (select rol::text from public.perfiles where correo = 'nuevo@fge.test'),
  'coordinador',
  'RF68: la cuenta nace como Coordinador, con el correo normalizado');

select is(
  (select count(*)::int from auth.users u join auth.identities i on i.user_id = u.id
    where u.email = 'nuevo@fge.test' and u.encrypted_password <> ''),
  1, 'RF03: existe el usuario de Auth con contrasena y su identidad de correo');

select is(
  (select count(*)::int from public.auditoria
    where tabla = 'perfiles' and operacion = 'INSERT'
      and datos_nuevos->>'correo' = 'nuevo@fge.test'
      and usuario_id = '10000000-0000-0000-0000-000000000001'),
  1, 'RF64: el alta queda auditada a nombre del Administrador');

set local role authenticated;

select throws_ok(
  $$ select public.crear_coordinador('nuevo@fge.test', 'Repetida', '00000000-0000-0000-0000-0000000000c1', 'Secreta123') $$,
  '23505',
  'Ya existe una cuenta con ese correo',
  'RF03: no se duplica un correo');

select throws_ok(
  $$ select public.crear_coordinador('otra@fge.test', 'Otra', '00000000-0000-0000-0000-0000000000a2', 'Secreta123') $$,
  '23503',
  'El pais indicado no existe o esta desactivado',
  'RF04: no se asigna un pais desactivado');

select throws_ok(
  $$ select public.crear_coordinador('otra@fge.test', 'Otra', '00000000-0000-0000-0000-0000000000c1', 'corta') $$,
  '22023',
  'La contrasena inicial debe tener al menos 8 caracteres',
  'RNF2: la contrasena inicial tiene un largo minimo');

select * from finish();
rollback;
