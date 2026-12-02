-- =====================================================================
-- 27 · Nombres del personal interno (migracion 0037)
--
-- PROPIEDAD: Pareja 2 (Bastian Salas) · S3-T10.
-- Requerimientos: RF47, RF98 · RF70.
-- =====================================================================
begin;
select plan(4);

truncate public.paises, public.perfiles, public.cobertura_temporal cascade;

insert into public.paises (id, codigo, nombre, codigo_telefonico, zona_horaria) values
  ('00000000-0000-0000-0000-0000000000c1', 'CL', 'Chile', '+56', 'America/Santiago');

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

-- Coordinador: ve el nombre del Administrador, que la politica de perfiles le oculta.
select set_config('request.jwt.claims', '{"sub":"10000000-0000-0000-0000-000000000002","role":"authenticated"}', true);
set local role authenticated;

select is(
  (select count(*)::int from public.perfiles where id = '10000000-0000-0000-0000-000000000001'),
  0,
  'la politica de perfiles sigue ocultando el perfil ajeno completo');

select results_eq(
  $$ select nombre from public.nombres_personal(array[
       '10000000-0000-0000-0000-000000000001',
       '10000000-0000-0000-0000-000000000004']::uuid[]) $$,
  $$ values ('Admin'::text) $$,
  'RF47: el Coordinador obtiene el nombre del personal, y no el de un Invitado');

select results_eq(
  $$ select * from public.nombres_personal(array['10000000-0000-0000-0000-000000000001']::uuid[]) $$,
  $$ values ('10000000-0000-0000-0000-000000000001'::uuid, 'Admin'::text) $$,
  'la funcion entrega solo id y nombre: ni correo, ni rol, ni estado');

-- Invitado: no consulta autores.
select set_config('request.jwt.claims', '{"sub":"10000000-0000-0000-0000-000000000004","role":"authenticated"}', true);

select throws_ok(
  $$ select * from public.nombres_personal(array['10000000-0000-0000-0000-000000000002']::uuid[]) $$,
  '42501', null,
  'RF70: el Invitado no consulta autores');

reset role;

select * from finish();
rollback;
