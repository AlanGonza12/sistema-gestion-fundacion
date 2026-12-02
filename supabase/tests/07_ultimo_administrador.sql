-- =====================================================================
-- 07 · Cuenta unica de Administrador: la ultima activa no se desactiva
--
-- PROPIEDAD: Pareja 2 (Bastian Salas).
-- Requerimientos: RF68 · HU06.
--
-- Complementa a 03 (que prueba que no puede haber dos Administradores y
-- que un Coordinador no cambia su propio rol) con el otro extremo del
-- Gate 0: nunca puede quedar cero.
-- =====================================================================
begin;
select plan(4);

truncate public.paises, public.perfiles, public.cobertura_temporal cascade;

insert into auth.users (id, instance_id, aud, role, email, encrypted_password,
                        email_confirmed_at, created_at, updated_at,
                        raw_app_meta_data, raw_user_meta_data) values
  ('10000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'admin@fge.test',  '', now(), now(), now(), '{}', '{}'),
  ('10000000-0000-0000-0000-000000000009', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'admin2@fge.test', '', now(), now(), now(), '{}', '{}');

insert into public.perfiles (id, rol, pais_id, nombre, correo, activo) values
  ('10000000-0000-0000-0000-000000000001', 'administrador', null, 'Admin',          'admin@fge.test',  true),
  ('10000000-0000-0000-0000-000000000009', 'administrador', null, 'Admin inactivo', 'admin2@fge.test', false);

-- El Administrador actua sobre su propia cuenta.
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"10000000-0000-0000-0000-000000000001","role":"authenticated"}', true);

select throws_ok(
  $$ update public.perfiles set activo = false where id = '10000000-0000-0000-0000-000000000001' $$,
  '23514',
  'RF68: no se puede desactivar ni cambiar el rol de la ultima cuenta activa de Administrador',
  'RF68: la ultima cuenta activa de Administrador no se puede desactivar');

select throws_ok(
  $$ update public.perfiles set rol = 'coordinador', pais_id = null where id = '10000000-0000-0000-0000-000000000001' $$,
  '23514',
  'RF68: no se puede desactivar ni cambiar el rol de la ultima cuenta activa de Administrador',
  'RF68: la ultima cuenta activa de Administrador no puede cambiar de rol');

-- Sigue pudiendo editar lo demas.
select lives_ok(
  $$ update public.perfiles set nombre = 'Administradora' where id = '10000000-0000-0000-0000-000000000001' $$,
  'RF68: el Administrador si puede editar otros datos de su cuenta');

-- La regla vive en la base, no en la politica: tampoco la salta una
-- conexion privilegiada. El traspaso de la cuenta se resuelve por
-- procedimiento (acta de entrega), no desactivando la ultima.
reset role;
select throws_ok(
  $$ update public.perfiles set activo = false where id = '10000000-0000-0000-0000-000000000001' $$,
  '23514',
  'RF68: no se puede desactivar ni cambiar el rol de la ultima cuenta activa de Administrador',
  'RF68: ni una conexion privilegiada deja la plataforma sin Administrador');

select * from finish();
rollback;
