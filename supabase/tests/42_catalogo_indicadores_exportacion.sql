-- =====================================================================
-- 36 · Auditoría de exportación de reportes (RF63, RF64, RNF17)
--
-- PROPIEDAD: Pareja 1 (Alan).
-- Requerimientos: RF63, RF64, RF91 · Gate 5.
-- =====================================================================
begin;
select plan(4);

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

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"10000000-0000-0000-0000-000000000002","role":"authenticated"}', true);
select lives_ok($$select public.registrar_exportacion_reporte('{"fechaInicio":"2026-01-01","fechaTermino":"2026-12-31","indicadoresIds":["numero_beneficiarios","numero_raciones"]}'::jsonb,'interno')$$,'acepta claves RF85 reales');
select throws_ok($$select public.registrar_exportacion_reporte('{"fechaInicio":"2026-01-01","fechaTermino":"2026-12-31","indicadoresIds":["inventado"]}'::jsonb,'interno')$$,'22023',null,'rechaza indicador ajeno al catálogo');
select throws_ok($$select public.registrar_exportacion_reporte('{"fechaInicio":"2026-01-01","fechaTermino":"2026-12-31","indicadoresIds":[null]}'::jsonb,'interno')$$,'22023',null,'rechaza elemento nulo');
reset role;
select is((select datos_nuevos->'filtros'->'indicadoresIds' from public.auditoria where tabla='reportes' limit 1),'["numero_beneficiarios","numero_raciones"]'::jsonb,'auditoría conserva exactamente los filtros RF85');
select * from finish();
rollback;
