-- =====================================================================
-- 36 · Auditoría de exportación de reportes (RF63, RF64, RNF17)
--
-- PROPIEDAD: Pareja 1 (Alan).
-- Requerimientos: RF63, RF64, RF91 · Gate 5.
-- =====================================================================
begin;
select plan(19);

truncate public.paises, public.perfiles, public.cobertura_temporal cascade;
truncate public.auditoria;

insert into public.paises (id, codigo, nombre, codigo_telefonico, zona_horaria) values
  ('00000000-0000-0000-0000-0000000000c1', 'CL', 'Chile', '+56', 'America/Santiago');

insert into auth.users (id, instance_id, aud, role, email, encrypted_password,
                        email_confirmed_at, created_at, updated_at,
                        raw_app_meta_data, raw_user_meta_data) values
  ('10000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'coord.cl@fge.test', '', now(), now(), now(), '{}', '{}'),
  ('10000000-0000-0000-0000-000000000004', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'invitado@ext.test', '', now(), now(), now(), '{}', '{}');

insert into public.perfiles (id, rol, pais_id, nombre, correo) values
  ('10000000-0000-0000-0000-000000000002', 'coordinador', '00000000-0000-0000-0000-0000000000c1', 'Coord Chile', 'coord.cl@fge.test'),
  ('10000000-0000-0000-0000-000000000004', 'invitado',    null,                                   'Invitado',    'invitado@ext.test');

-- 1. Intento sin sesión (anon) es rechazado
select throws_ok(
  $$ select public.registrar_exportacion_reporte('{"fechaInicio":"2026-01-01","fechaTermino":"2026-12-31"}'::jsonb, 'interno') $$,
  '42501', null,
  'Un usuario anónimo no puede auditar exportación de reportes'
);

-- 2. Invitado no puede exportar reporte interno (RF91)
select set_config('request.jwt.claims', '{"sub":"10000000-0000-0000-0000-000000000004","role":"authenticated"}', true);
set local role authenticated;

select throws_ok(
  $$ select public.registrar_exportacion_reporte('{"fechaInicio":"2026-01-01","fechaTermino":"2026-12-31"}'::jsonb, 'interno') $$,
  '42501', null,
  'Un invitado no puede exportar reportes internos (RF91)'
);

-- 3. Sesión Coordinador Chile
select set_config('request.jwt.claims', '{"sub":"10000000-0000-0000-0000-000000000002","role":"authenticated"}', true);

-- Intento de exportar país inexistente es rechazado
select throws_ok(
  $$ select public.registrar_exportacion_reporte('{"fechaInicio":"2026-01-01","fechaTermino":"2026-12-31","paisId":"99999999-9999-9999-9999-999999999999"}'::jsonb, 'interno') $$,
  '23503', null,
  'Un reporte con país inexistente es rechazado con error de FK/integridad'
);

select throws_ok($$ select public.registrar_exportacion_reporte(null::jsonb, 'interno') $$, '22023', null, 'Entrada directa inválida 1 rechazada sin auditar');
select throws_ok($$ select public.registrar_exportacion_reporte('[]'::jsonb, 'interno') $$, '22023', null, 'Entrada directa inválida 2 rechazada sin auditar');
select throws_ok($$ select public.registrar_exportacion_reporte('{}'::jsonb, 'interno') $$, '22023', null, 'Entrada directa inválida 3 rechazada sin auditar');
select throws_ok($$ select public.registrar_exportacion_reporte('{"fechaInicio":"2026-02-30","fechaTermino":"2026-12-31"}'::jsonb, 'interno') $$, '22023', null, 'Entrada directa inválida 4 rechazada sin auditar');
select throws_ok($$ select public.registrar_exportacion_reporte('{"fechaInicio":"2026-12-31","fechaTermino":"2026-01-01"}'::jsonb, 'interno') $$, '22023', null, 'Entrada directa inválida 5 rechazada sin auditar');
select throws_ok($$ select public.registrar_exportacion_reporte('{"fechaInicio":"2026-01-01","fechaTermino":"2026-12-31","paisId":"manipulado"}'::jsonb, 'interno') $$, '22023', null, 'Entrada directa inválida 6 rechazada sin auditar');
select throws_ok($$ select public.registrar_exportacion_reporte('{"fechaInicio":"2026-01-01","fechaTermino":"2026-12-31","indicadoresIds":["manipulado"]}'::jsonb, 'interno') $$, '22023', null, 'Entrada directa inválida 7 rechazada sin auditar');
select throws_ok($$ select public.registrar_exportacion_reporte('{"fechaInicio":"2026-01-01","fechaTermino":"2026-12-31","indicadoresIds":null}'::jsonb, 'interno') $$, '22023', null, 'Entrada directa inválida 8 rechazada sin auditar');
select throws_ok($$ select public.registrar_exportacion_reporte('{"fechaInicio":"2026-01-01","fechaTermino":"2026-12-31","secreto":1}'::jsonb, 'interno') $$, '22023', null, 'Entrada directa inválida 9 rechazada sin auditar');
select throws_ok($$ select public.registrar_exportacion_reporte('{"fechaInicio":"2026-01-01","fechaTermino":"2026-12-31"}'::jsonb, null) $$, '22023', null, 'Entrada directa inválida 10 rechazada sin auditar');
select throws_ok($$ select public.registrar_exportacion_reporte('{"fechaInicio":"2026-01-01","fechaTermino":"2026-12-31"}'::jsonb, 'manipulado') $$, '22023', null, 'Entrada directa inválida 11 rechazada sin auditar');

-- Exportación exitosa de Coordinador
select isnt_empty(
  $$ select public.registrar_exportacion_reporte('{"fechaInicio":"2026-01-01","fechaTermino":"2026-12-31","paisId":"00000000-0000-0000-0000-0000000000c1"}'::jsonb, 'interno') $$,
  'Coordinador registra exportación correctamente y devuelve UUID'
);

reset role;

-- 4. Verificación de la fila en auditoría
select is(
  (select count(*)::integer from public.auditoria where tabla = 'reportes' and operacion = 'exportacion'),
  1,
  'Se registra exactamente un evento de exportación en auditoría'
);

select is(
  (select usuario_id from public.auditoria where tabla = 'reportes' and operacion = 'exportacion' limit 1),
  '10000000-0000-0000-0000-000000000002'::uuid,
  'El registro de auditoría identifica correctamente al usuario que exportó'
);

select is(
  (select datos_nuevos->'filtros'->>'fechaInicio' from public.auditoria where tabla = 'reportes' and operacion = 'exportacion' limit 1),
  '2026-01-01',
  'El registro de auditoría almacena los filtros aplicados en datos_nuevos'
);

-- 5. Inmutabilidad: intento de modificar o borrar la auditoría es bloqueado (RF96)
select throws_ok(
  $$ delete from public.auditoria where tabla = 'reportes' $$,
  'P0001', null,
  'Los registros de auditoría de exportación son inmutables'
);

select * from finish();
rollback;
