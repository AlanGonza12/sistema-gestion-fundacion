-- =====================================================================
-- 09 · Las funciones de bloqueo no estan al alcance del navegador
--
-- PROPIEDAD: Pareja 3 (Bastian Zamora y Sofia), integrado por la Pareja 2.
-- Requerimientos: RNF4, RNF7 · apoyo a RF01.
--
-- Fija lo que garantiza la migracion 0020: quien navega el sitio no puede
-- bloquear una cuenta ajena ni fabricar eventos de seguridad, y un cambio
-- de rol queda registrado.
-- =====================================================================
begin;
select plan(7);

truncate public.paises, public.perfiles, public.cobertura_temporal cascade;
truncate public.seguridad_eventos_auth;

insert into public.paises (id, codigo, nombre, codigo_telefonico, zona_horaria) values
  ('00000000-0000-0000-0000-0000000000c1', 'CL', 'Chile', '+56', 'America/Santiago');

insert into auth.users (id, instance_id, aud, role, email, encrypted_password,
                        email_confirmed_at, created_at, updated_at,
                        raw_app_meta_data, raw_user_meta_data) values
  ('10000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'admin@fge.test',    '', now(), now(), now(), '{}', '{}'),
  ('10000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'coord.cl@fge.test', '', now(), now(), now(), '{}', '{}');

insert into public.perfiles (id, rol, pais_id, nombre, correo) values
  ('10000000-0000-0000-0000-000000000001', 'administrador', null,                                   'Admin',       'admin@fge.test'),
  ('10000000-0000-0000-0000-000000000002', 'coordinador',   '00000000-0000-0000-0000-0000000000c1', 'Coord Chile', 'coord.cl@fge.test');

-- ---------------------------------------------------------------------
-- RNF4: ni anon ni una cuenta con sesion pueden tocar el bloqueo.
-- ---------------------------------------------------------------------
select ok(
  not has_function_privilege('anon', 'public.registrar_login_fallido(text, text, text)', 'execute'),
  'RNF4: anon no puede registrar intentos fallidos de una cuenta ajena');

select ok(
  not has_function_privilege('authenticated', 'public.registrar_login_fallido(text, text, text)', 'execute'),
  'RNF4: una cuenta con sesion tampoco puede bloquear a otra');

select ok(
  not has_function_privilege('anon', 'public.registrar_login_exitoso(text, uuid, text, text)', 'execute'),
  'RNF7: anon no puede fabricar un inicio de sesion exitoso');

select ok(
  not has_function_privilege('anon', 'public.estado_bloqueo_login(text)', 'execute'),
  'RNF4: anon no puede sondear el estado de bloqueo de una cuenta');

select ok(
  has_function_privilege('service_role', 'public.registrar_login_fallido(text, text, text)', 'execute'),
  'La Edge Function auth-login sigue pudiendo registrarlos con service_role');

-- ---------------------------------------------------------------------
-- RNF7: los cambios de rol quedan en el log de seguridad.
-- ---------------------------------------------------------------------
update public.perfiles
   set rol = 'invitado', pais_id = null
 where id = '10000000-0000-0000-0000-000000000002';

select is(
  (select count(*)::int from public.seguridad_eventos_auth
    where tipo = 'cambio_rol' and user_id = '10000000-0000-0000-0000-000000000002'),
  1, 'RNF7: un cambio de rol queda registrado en el log de seguridad');

-- Cambiar otro dato no genera un evento de cambio de rol.
update public.perfiles set nombre = 'Coordinadora Chile'
 where id = '10000000-0000-0000-0000-000000000002';

select is(
  (select count(*)::int from public.seguridad_eventos_auth where tipo = 'cambio_rol'),
  1, 'RNF7: editar el nombre no se registra como cambio de rol');

select * from finish();
rollback;
