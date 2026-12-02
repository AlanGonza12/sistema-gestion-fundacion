-- =====================================================================
-- 25 · Politicas de evidencias, indicadores y donaciones, y pais de la
--      evidencia (migracion 0034)
--
-- PROPIEDAD: Pareja 2 (Bastian Salas).
-- Requerimientos: RF46-RF56, RF83-RF85, RF98 · RF70 · RNF3, RNF26, RNF38.
--
-- Se ejercita sobre las tablas reales con `set local role` y la sesion de
-- cada rol, no sobre las funciones (ver 10_rls_gestion.sql).
-- =====================================================================
begin;
select plan(26);

truncate public.paises, public.perfiles, public.cobertura_temporal cascade;

insert into public.paises (id, codigo, nombre, codigo_telefonico, zona_horaria) values
  ('00000000-0000-0000-0000-0000000000c1', 'CL', 'Chile',     '+56', 'America/Santiago'),
  ('00000000-0000-0000-0000-0000000000a2', 'AR', 'Argentina', '+54', 'America/Argentina/Buenos_Aires');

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

-- Rama de Chile: organizacion > plan > accion, y una donacion.
insert into public.organizaciones (id, nombre, representante, telefono, correo, redes_sociales,
  pais_id, region, comuna, direccion, tipo, publico_objetivo, beneficiarios_atendidos, descripcion) values
  ('30000000-0000-0000-0000-0000000000c1', 'Comedor Chile', 'R',
   '{"numero":"1","tipo":"movil","titular":"organizacion"}'::jsonb, '{"posee":false}'::jsonb, '{"posee":false}'::jsonb,
   '00000000-0000-0000-0000-0000000000c1', 'Metropolitana', 'Santiago', 'Calle 1', 'comedor_solidario_merendero', 'Familias', 10, 'D');

insert into public.planes (id, organizacion_id, programa_id, pais_id, nombre, situacion,
  objetivo_general, objetivos_especificos, resultado_esperado, responsable_id, fecha_inicio, fecha_termino)
values ('50000000-0000-0000-0000-000000000001', '30000000-0000-0000-0000-0000000000c1',
  (select id from public.programas order by nombre limit 1), '00000000-0000-0000-0000-0000000000c1',
  'Plan', 'S', 'O', 'O', 'R', '10000000-0000-0000-0000-000000000002', current_date, current_date + 30);

insert into public.acciones (id, plan_id, pais_id, nombre, responsable_id, fecha_inicio, fecha_termino)
values ('60000000-0000-0000-0000-000000000001', '50000000-0000-0000-0000-000000000001',
  '00000000-0000-0000-0000-0000000000c1', 'Accion', '10000000-0000-0000-0000-000000000002',
  current_date, current_date + 10);

insert into public.donaciones (id, organizacion_id, pais_id, fecha, donante, tipo_donante, tipo, descripcion)
values ('90000000-0000-0000-0000-000000000001', '30000000-0000-0000-0000-0000000000c1',
  '00000000-0000-0000-0000-0000000000c1', current_date, 'Empresa Donante', 'empresa', 'producto', 'Alimentos');

-- Dos evidencias de la Accion: una publicable y otra no.
insert into public.evidencias (id, pais_id, origen_tipo, origen_id, descripcion, nombre_archivo,
  ruta_storage, mime_type, tamano_bytes, publicable, subida_por) values
  ('a0000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-0000000000c1', 'accion',
   '60000000-0000-0000-0000-000000000001', 'Entrega publica', 'e1.webp', '00000000-0000-0000-0000-0000000000c1/30000000-0000-0000-0000-0000000000c1/evidencias/a0000000-0000-0000-0000-000000000001.webp', 'image/webp', 100, false,
   '10000000-0000-0000-0000-000000000002'),
  ('a0000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-0000000000c1', 'accion',
   '60000000-0000-0000-0000-000000000001', 'Con ninos', 'e2.webp', '00000000-0000-0000-0000-0000000000c1/30000000-0000-0000-0000-0000000000c1/evidencias/a0000000-0000-0000-0000-000000000002.webp', 'image/webp', 100, false,
   '10000000-0000-0000-0000-000000000002');

-- Cuenta las filas que un UPDATE o DELETE afecta de verdad.
create function pg_temp.filas_afectadas(p_sql text) returns integer
language plpgsql as $$
declare
  v_filas integer;
begin
  execute p_sql;
  get diagnostics v_filas = row_count;
  return v_filas;
end;
$$;

-- Alta de evidencia para no repetirla en cada caso.
create function pg_temp.alta_evidencia(p_id uuid, p_origen uuid, p_pais uuid, p_autor uuid) returns void
language sql as $$
  insert into public.evidencias (id, pais_id, origen_tipo, origen_id, descripcion, nombre_archivo,
    ruta_storage, mime_type, tamano_bytes, subida_por)
  -- Ruta del contrato (0039) en la Organizacion chilena de la Accion.
  values (p_id, p_pais, 'accion', p_origen, 'Nueva', 'n.webp',
    '00000000-0000-0000-0000-0000000000c1/30000000-0000-0000-0000-0000000000c1/evidencias/' || p_id || '.webp',
    'image/webp', 100, p_autor);
$$;

-- ---------------------------------------------------------------------
-- Coordinador de Chile
-- ---------------------------------------------------------------------
select set_config('request.jwt.claims', '{"sub":"10000000-0000-0000-0000-000000000002","role":"authenticated"}', true);
set local role authenticated;

-- RF84/RF98: una evidencia se vuelve publicable solo despues de registrar
-- el consentimiento que la respalda.
insert into public.consentimientos (evidencia_id, declaracion, incluye_menores, declarado_por)
values ('a0000000-0000-0000-0000-000000000001', 'Cuento con el consentimiento correspondiente.', false,
  '10000000-0000-0000-0000-000000000002');
update public.evidencias set publicable = true
where id = 'a0000000-0000-0000-0000-000000000001';

select lives_ok(
  $$ select pg_temp.alta_evidencia('a0000000-0000-0000-0000-000000000003', '60000000-0000-0000-0000-000000000001',
       '00000000-0000-0000-0000-0000000000a2', '10000000-0000-0000-0000-000000000002') $$,
  'el Coordinador de Chile sube una evidencia de su Accion aunque declare otro pais');

select is(
  (select pais_id from public.evidencias where id = 'a0000000-0000-0000-0000-000000000003'),
  '00000000-0000-0000-0000-0000000000c1'::uuid,
  'RNF38: la evidencia toma el pais de su origen, no el declarado');

select throws_ok(
  $$ select pg_temp.alta_evidencia(gen_random_uuid(), gen_random_uuid(),
       '00000000-0000-0000-0000-0000000000c1', '10000000-0000-0000-0000-000000000002') $$,
  '23503', null,
  'RF47: una evidencia sin registro de origen existente se rechaza');

select throws_ok(
  $$ select pg_temp.alta_evidencia(gen_random_uuid(), '60000000-0000-0000-0000-000000000001',
       '00000000-0000-0000-0000-0000000000c1', '10000000-0000-0000-0000-000000000003') $$,
  '42501', null,
  'RF47: no se puede atribuir la subida a otra persona');

select throws_ok(
  $$ delete from public.evidencias where id = 'a0000000-0000-0000-0000-000000000001' $$,
  '42501', null,
  'RNF26: una evidencia no se borra fisicamente');

select lives_ok(
  $$ insert into public.consentimientos (evidencia_id, declaracion, incluye_menores, declarado_por)
     values ('a0000000-0000-0000-0000-000000000002', 'Cuento con el consentimiento de madre, padre o tutor', true,
       '10000000-0000-0000-0000-000000000002') $$,
  'RF98: el Coordinador de Chile declara el consentimiento en su nombre');

select throws_ok(
  $$ insert into public.consentimientos (evidencia_id, declaracion, declarado_por)
     values ('a0000000-0000-0000-0000-000000000003', 'Declaro', '10000000-0000-0000-0000-000000000001') $$,
  '42501', null,
  'RF98: no se puede declarar el consentimiento en nombre de otra persona');

select throws_ok(
  $$ update public.consentimientos set declaracion = 'Cambiada' $$,
  '42501', null,
  'RF98: la declaracion de consentimiento no se edita');

select lives_ok(
  $$ insert into public.accion_indicador (accion_id, indicador_id, meta)
     values ('60000000-0000-0000-0000-000000000001', 'numero_beneficiarios', 40) $$,
  'RF50: el Coordinador de Chile asocia un indicador con su meta');

select throws_ok(
  $$ insert into public.indicadores (id, nombre, unidad) values ('inventado', 'Inventado', 'u') $$,
  '42501', null,
  'RF49: el catalogo de indicadores es cerrado');

select lives_ok(
  $$ insert into public.donacion_respaldos (donacion_id, tipo_respaldo, ruta_storage, subido_por)
     values ('90000000-0000-0000-0000-000000000001', 'comprobante', 'cl/r.pdf',
       '10000000-0000-0000-0000-000000000002') $$,
  'RF56: el Coordinador de Chile adjunta un respaldo a una donacion de su pais');

select throws_ok(
  $$ update public.donacion_respaldos set ruta_storage = 'otra.pdf' $$,
  '42501', null,
  'un respaldo de donacion no se edita');

select throws_ok(
  $$ delete from public.donaciones where id = '90000000-0000-0000-0000-000000000001' $$,
  '42501', null,
  'RNF26: una donacion no se borra fisicamente');

-- ---------------------------------------------------------------------
-- Coordinador de Argentina: lee Chile, no escribe en Chile
-- ---------------------------------------------------------------------
select set_config('request.jwt.claims', '{"sub":"10000000-0000-0000-0000-000000000003","role":"authenticated"}', true);

select is(
  (select count(*)::int from public.evidencias),
  3,
  'la lectura es multipais: el Coordinador de Argentina ve todas las evidencias chilenas');

select throws_ok(
  $$ select pg_temp.alta_evidencia(gen_random_uuid(), '60000000-0000-0000-0000-000000000001',
       '00000000-0000-0000-0000-0000000000a2', '10000000-0000-0000-0000-000000000003') $$,
  '42501', null,
  'RNF38: el Coordinador de Argentina no sube evidencias a una Accion chilena');

select is(
  pg_temp.filas_afectadas($$ update public.evidencias set publicable = true
                             where id = 'a0000000-0000-0000-0000-000000000002' $$),
  0,
  'RF84: el Coordinador de Argentina no cambia la marca de publicable de una evidencia chilena');

select throws_ok(
  $$ insert into public.accion_indicador (accion_id, indicador_id, meta)
     values ('60000000-0000-0000-0000-000000000001', 'numero_raciones', 10) $$,
  '42501', null,
  'RNF38: el Coordinador de Argentina no asocia indicadores a una Accion chilena');

select is(
  pg_temp.filas_afectadas($$ delete from public.accion_indicador
                             where accion_id = '60000000-0000-0000-0000-000000000001' $$),
  0,
  'RNF38: el Coordinador de Argentina no quita indicadores de una Accion chilena');

select is(
  pg_temp.filas_afectadas($$ update public.donaciones set donante = 'Otro'
                             where id = '90000000-0000-0000-0000-000000000001' $$),
  0,
  'RNF38: el Coordinador de Argentina no edita una donacion chilena');

-- ---------------------------------------------------------------------
-- Invitado: solo lo publicable y las cifras; nada de donantes ni consentimientos
-- ---------------------------------------------------------------------
select set_config('request.jwt.claims', '{"sub":"10000000-0000-0000-0000-000000000004","role":"authenticated"}', true);

select results_eq(
  $$ select id from public.evidencias $$,
  $$ values ('a0000000-0000-0000-0000-000000000001'::uuid) $$,
  'RF84: el Invitado solo ve la evidencia publicable');

select is(
  (select count(*)::int from public.consentimientos),
  0,
  'RF98: el Invitado no ve las declaraciones de consentimiento');

select is(
  (select count(*)::int from public.donaciones) + (select count(*)::int from public.donacion_respaldos),
  0,
  'RF12: el Invitado no ve donaciones ni respaldos, que identifican al donante');

select is(
  (select count(*)::int from public.indicadores),
  5,
  'RF49: el Invitado consulta el catalogo de indicadores');

select is(
  (select meta from public.accion_indicador where accion_id = '60000000-0000-0000-0000-000000000001'),
  40::numeric,
  'RF50: el Invitado consulta las metas, que son cifras agregadas');

select throws_ok(
  $$ select pg_temp.alta_evidencia(gen_random_uuid(), '60000000-0000-0000-0000-000000000001',
       '00000000-0000-0000-0000-0000000000c1', '10000000-0000-0000-0000-000000000004') $$,
  '42501', null,
  'RNF3: el Invitado no sube evidencias');

-- ---------------------------------------------------------------------
-- Si la Organizacion cambia de pais, sus evidencias la siguen
-- ---------------------------------------------------------------------
reset role;

update public.organizaciones set pais_id = '00000000-0000-0000-0000-0000000000a2'
 where id = '30000000-0000-0000-0000-0000000000c1';

select results_eq(
  $$ select distinct pais_id from public.evidencias $$,
  $$ values ('00000000-0000-0000-0000-0000000000a2'::uuid) $$,
  'al cambiar la Organizacion de pais, las evidencias de su Accion la siguen');

select * from finish();
rollback;
