-- =====================================================================
-- 14 · RLS real sobre las tablas de gestion
--
-- Evita el falso positivo de probar solo puede_escribir_pais(): estas
-- pruebas ejecutan INSERT, UPDATE y DELETE contra tablas reales.
-- =====================================================================
begin;
select plan(11);

select is(
  (
    select count(*)::integer
    from pg_class c
    join pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'public'
      and c.relname in (
        'paises', 'perfiles', 'cobertura_temporal', 'programas', 'lineas_accion',
        'organizaciones',
        'diagnosticos', 'diagnostico_versiones', 'expedientes_legales',
        'documentos_legales', 'planes', 'acciones', 'actas', 'acta_asistentes',
        'compromisos', 'evidencias', 'consentimientos', 'indicadores',
        'accion_indicador', 'donaciones', 'donacion_respaldos',
        'solicitudes_cotizacion', 'solicitudes_invitado', 'accesos_invitado',
        'auditoria', 'login_intentos', 'seguridad_eventos_auth'
      )
      and not c.relrowsecurity
  ),
  0,
  'las 27 tablas publicas tienen RLS habilitado'
);

truncate public.paises, public.perfiles, public.cobertura_temporal cascade;

insert into public.paises (id, codigo, nombre, codigo_telefonico, zona_horaria) values
  ('00000000-0000-0000-0000-0000000000c1', 'CL', 'Chile', '+56', 'America/Santiago'),
  ('00000000-0000-0000-0000-0000000000a2', 'AR', 'Argentina', '+54', 'America/Argentina/Buenos_Aires');

insert into auth.users (id, instance_id, aud, role, email, encrypted_password,
                        email_confirmed_at, created_at, updated_at,
                        raw_app_meta_data, raw_user_meta_data) values
  ('10000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'admin@fge.test', '', now(), now(), now(), '{}', '{}'),
  ('10000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'coord@fge.test', '', now(), now(), now(), '{}', '{}'),
  ('10000000-0000-0000-0000-000000000003', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'invite@fge.test', '', now(), now(), now(), '{}', '{}'),
  ('10000000-0000-0000-0000-000000000004', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'inactive@fge.test', '', now(), now(), now(), '{}', '{}');

insert into public.perfiles (id, rol, pais_id, nombre, correo, activo) values
  ('10000000-0000-0000-0000-000000000001', 'administrador', null, 'Admin', 'admin@fge.test', true),
  ('10000000-0000-0000-0000-000000000002', 'coordinador', '00000000-0000-0000-0000-0000000000c1', 'Coord', 'coord@fge.test', true),
  ('10000000-0000-0000-0000-000000000003', 'invitado', null, 'Invite', 'invite@fge.test', true),
  ('10000000-0000-0000-0000-000000000004', 'coordinador', '00000000-0000-0000-0000-0000000000c1', 'Inactive', 'inactive@fge.test', false);

insert into public.programas
  (id, nombre, objetivo_general, objetivos_especificos, descripcion, resultados_esperados)
values
  ('30000000-0000-0000-0000-000000000001', 'Programa prueba', 'Objetivo', 'Objetivos', 'Descripcion', 'Resultados');

insert into public.organizaciones
  (id, nombre, representante, telefono, correo, redes_sociales, pais_id,
   region, comuna, direccion, tipo, publico_objetivo,
   beneficiarios_atendidos, descripcion)
values
  ('40000000-0000-0000-0000-000000000001', 'Org Chile', 'Representante',
   '{"numero":"1","tipo":"movil","titular":"organizacion"}', '{"posee":false}', '{"posee":false}',
   '00000000-0000-0000-0000-0000000000c1', 'Region', 'Comuna', 'Direccion',
   'centro_comunitario', 'Publico', 1, 'Descripcion'),
  ('40000000-0000-0000-0000-000000000002', 'Org Argentina', 'Representante',
   '{"numero":"2","tipo":"movil","titular":"organizacion"}', '{"posee":false}', '{"posee":false}',
   '00000000-0000-0000-0000-0000000000a2', 'Region', 'Comuna', 'Direccion',
   'centro_comunitario', 'Publico', 1, 'Descripcion');

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"10000000-0000-0000-0000-000000000002","role":"authenticated"}', true);

select is((select count(*) from public.organizaciones), 2::bigint, 'Coordinador conserva lectura multipais');

update public.organizaciones set descripcion = 'Chile editado'
where id = '40000000-0000-0000-0000-000000000001';
reset role;
select is((select descripcion from public.organizaciones where id = '40000000-0000-0000-0000-000000000001'), 'Chile editado', 'Coordinador escribe en su pais');

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"10000000-0000-0000-0000-000000000002","role":"authenticated"}', true);
update public.organizaciones set descripcion = 'Argentina alterada'
where id = '40000000-0000-0000-0000-000000000002';
reset role;
select is((select descripcion from public.organizaciones where id = '40000000-0000-0000-0000-000000000002'), 'Descripcion', 'Coordinador no modifica otro pais');

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"10000000-0000-0000-0000-000000000002","role":"authenticated"}', true);
select throws_ok(
  $$ insert into public.organizaciones
    (nombre, representante, telefono, correo, redes_sociales, pais_id, region,
     comuna, direccion, tipo, publico_objetivo, beneficiarios_atendidos, descripcion)
    values ('Intrusa', 'R', '{"numero":"3"}', '{"posee":false}', '{"posee":false}',
      '00000000-0000-0000-0000-0000000000a2', 'R', 'C', 'D',
      'centro_comunitario', 'P', 1, 'D') $$,
  '42501', null, 'Coordinador no inserta en otro pais'
);

select throws_ok(
  $$ delete from public.organizaciones where id = '40000000-0000-0000-0000-000000000001' $$,
  '42501', null, 'las organizaciones no se eliminan fisicamente'
);

update public.programas set descripcion = 'Alterado'
where id = '30000000-0000-0000-0000-000000000001';
reset role;
select is((select descripcion from public.programas where id = '30000000-0000-0000-0000-000000000001'), 'Descripcion', 'Coordinador no modifica programas');

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"10000000-0000-0000-0000-000000000002","role":"authenticated"}', true);
select throws_ok(
  $$ insert into public.programas
    (nombre, objetivo_general, objetivos_especificos, descripcion, resultados_esperados)
    values ('Programa intruso', 'O', 'O', 'D', 'R') $$,
  '42501', null, 'solo el Administrador crea programas'
);

select set_config('request.jwt.claims', '{"sub":"10000000-0000-0000-0000-000000000003","role":"authenticated"}', true);
select throws_ok(
  $$ insert into public.organizaciones
    (nombre, representante, telefono, correo, redes_sociales, pais_id, region,
     comuna, direccion, tipo, publico_objetivo, beneficiarios_atendidos, descripcion)
    values ('Invitado', 'R', '{"numero":"4"}', '{"posee":false}', '{"posee":false}',
      '00000000-0000-0000-0000-0000000000c1', 'R', 'C', 'D',
      'centro_comunitario', 'P', 1, 'D') $$,
  '42501', null, 'Invitado no escribe organizaciones'
);

select set_config('request.jwt.claims', '{"sub":"10000000-0000-0000-0000-000000000004","role":"authenticated"}', true);
select is((select count(*) from public.organizaciones), 0::bigint, 'cuenta desactivada no lee gestion');

reset role;
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"10000000-0000-0000-0000-000000000001","role":"authenticated"}', true);
select lives_ok(
  $$ update public.programas set descripcion = 'Admin editado'
     where id = '30000000-0000-0000-0000-000000000001' $$,
  'Administrador modifica programas'
);

select * from finish();
rollback;
