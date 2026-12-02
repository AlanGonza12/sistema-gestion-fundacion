-- =====================================================================
-- 26 · Politicas de Storage del bucket `evidencias` (migracion 0036)
--
-- PROPIEDAD: Pareja 2 (Bastian Salas) · S3-T09.
-- Requerimientos: RF46, RF84 · RNF21, RNF26, RNF38, RNF39.
--
-- Se ejercita storage.objects directamente con la sesion de cada rol. La
-- RLS de la tabla `evidencias` no protege el binario: esta prueba comprueba
-- que el bucket aplique las mismas reglas. El borrado directo lo bloquea un
-- trigger de Supabase salvo que se active `storage.allow_delete_query`, que
-- es lo que hace la API de Storage; aqui se activa para llegar a la politica.
-- =====================================================================
begin;
-- 0059: este ensayo comprueba permisos de metadatos; 43 cubre el binario.
select set_config('storage.operation', 'object.list', true);
select plan(13);

truncate public.paises, public.perfiles, public.cobertura_temporal cascade;
select set_config('storage.allow_delete_query', 'true', true);
delete from storage.objects where bucket_id = 'evidencias';

insert into public.paises (id, codigo, nombre, codigo_telefonico, zona_horaria) values
  ('00000000-0000-0000-0000-0000000000c1', 'CL', 'Chile',     '+56', 'America/Santiago'),
  ('00000000-0000-0000-0000-0000000000a2', 'AR', 'Argentina', '+54', 'America/Argentina/Buenos_Aires');

insert into auth.users (id, instance_id, aud, role, email, encrypted_password,
                        email_confirmed_at, created_at, updated_at,
                        raw_app_meta_data, raw_user_meta_data) values
  ('10000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'coord.cl@fge.test', '', now(), now(), now(), '{}', '{}'),
  ('10000000-0000-0000-0000-000000000003', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'coord.ar@fge.test', '', now(), now(), now(), '{}', '{}'),
  ('10000000-0000-0000-0000-000000000004', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'invitado@ext.test', '', now(), now(), now(), '{}', '{}');

insert into public.perfiles (id, rol, pais_id, nombre, correo) values
  ('10000000-0000-0000-0000-000000000002', 'coordinador', '00000000-0000-0000-0000-0000000000c1', 'Coord Chile',     'coord.cl@fge.test'),
  ('10000000-0000-0000-0000-000000000003', 'coordinador', '00000000-0000-0000-0000-0000000000a2', 'Coord Argentina', 'coord.ar@fge.test'),
  ('10000000-0000-0000-0000-000000000004', 'invitado',    null,                                   'Invitado',        'invitado@ext.test');

insert into public.organizaciones (id, nombre, representante, telefono, correo, redes_sociales,
  pais_id, region, comuna, direccion, tipo, publico_objetivo, beneficiarios_atendidos, descripcion) values
  ('30000000-0000-0000-0000-0000000000c1', 'Comedor Chile', 'R',
   '{"numero":"1","tipo":"movil","titular":"organizacion"}'::jsonb, '{"posee":false}'::jsonb, '{"posee":false}'::jsonb,
   '00000000-0000-0000-0000-0000000000c1', 'Metropolitana', 'Santiago', 'Calle 1', 'comedor_solidario_merendero', 'Familias', 10, 'D'),
  ('30000000-0000-0000-0000-0000000000a2', 'Comedor Argentina', 'R',
   '{"numero":"2","tipo":"movil","titular":"organizacion"}'::jsonb, '{"posee":false}'::jsonb, '{"posee":false}'::jsonb,
   '00000000-0000-0000-0000-0000000000a2', 'Buenos Aires', 'La Plata', 'Calle 2', 'comedor_solidario_merendero', 'Familias', 20, 'D');

insert into public.planes (id, organizacion_id, programa_id, pais_id, nombre, situacion,
  objetivo_general, objetivos_especificos, resultado_esperado, responsable_id, fecha_inicio, fecha_termino)
values ('50000000-0000-0000-0000-000000000001', '30000000-0000-0000-0000-0000000000c1',
  (select id from public.programas order by nombre limit 1), '00000000-0000-0000-0000-0000000000c1',
  'Plan', 'S', 'O', 'O', 'R', '10000000-0000-0000-0000-000000000002', current_date, current_date + 30);

insert into public.acciones (id, plan_id, pais_id, nombre, responsable_id, fecha_inicio, fecha_termino)
values ('60000000-0000-0000-0000-000000000001', '50000000-0000-0000-0000-000000000001',
  '00000000-0000-0000-0000-0000000000c1', 'Accion', '10000000-0000-0000-0000-000000000002',
  current_date, current_date + 10);

-- Rutas del contrato: <pais_id>/<organizacion_id>/evidencias/<uuid>.<ext>
create function pg_temp.ruta(p_pais text, p_org text, p_archivo text) returns text
language sql immutable as $$
  select p_pais || '/' || p_org || '/evidencias/' || p_archivo || '.webp';
$$;

create function pg_temp.chile(p_archivo text) returns text
language sql immutable as $$
  select pg_temp.ruta('00000000-0000-0000-0000-0000000000c1', '30000000-0000-0000-0000-0000000000c1', p_archivo);
$$;

-- Cuatro objetos chilenos: el de una evidencia publicable, el de una
-- privada y dos huerfanos (cargas interrumpidas, sin evidencia confirmada).
insert into public.evidencias (id, pais_id, origen_tipo, origen_id, descripcion, nombre_archivo,
  ruta_storage, mime_type, tamano_bytes, publicable, subida_por) values
  ('a0000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-0000000000c1', 'accion',
   '60000000-0000-0000-0000-000000000001', 'Entrega publica', 'e1.webp',
   pg_temp.chile('b0000000-0000-0000-0000-000000000001'), 'image/webp', 100, true, '10000000-0000-0000-0000-000000000002'),
  ('a0000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-0000000000c1', 'accion',
   '60000000-0000-0000-0000-000000000001', 'Con ninos', 'e2.webp',
   pg_temp.chile('b0000000-0000-0000-0000-000000000002'), 'image/webp', 100, false, '10000000-0000-0000-0000-000000000002');

insert into storage.objects (bucket_id, name) values
  ('evidencias', pg_temp.chile('b0000000-0000-0000-0000-000000000001')),
  ('evidencias', pg_temp.chile('b0000000-0000-0000-0000-000000000002')),
  ('evidencias', pg_temp.chile('b0000000-0000-0000-0000-000000000003')),
  ('evidencias', pg_temp.chile('b0000000-0000-0000-0000-000000000004'));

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

create function pg_temp.subir(p_nombre text) returns void
language sql as $$
  insert into storage.objects (bucket_id, name) values ('evidencias', p_nombre);
$$;

-- ---------------------------------------------------------------------
-- Invitado: solo el binario de lo publicable
-- ---------------------------------------------------------------------
select set_config('request.jwt.claims', '{"sub":"10000000-0000-0000-0000-000000000004","role":"authenticated"}', true);
set local role authenticated;

select results_eq(
  $$ select name from storage.objects where bucket_id = 'evidencias' $$,
  $$ select pg_temp.chile('b0000000-0000-0000-0000-000000000001') $$,
  'RF84: el Invitado solo alcanza el archivo de la evidencia publicable');

select throws_ok(
  $$ select pg_temp.subir(pg_temp.chile('c0000000-0000-0000-0000-000000000001')) $$,
  '42501', null,
  'RNF3: el Invitado no sube archivos');

-- ---------------------------------------------------------------------
-- Coordinador de Argentina: lee lo registrado de Chile, no sube ni borra ahi
-- ---------------------------------------------------------------------
select set_config('request.jwt.claims', '{"sub":"10000000-0000-0000-0000-000000000003","role":"authenticated"}', true);

select results_eq(
  $$ select name from storage.objects where bucket_id = 'evidencias' order by name $$,
  $$ values (pg_temp.chile('b0000000-0000-0000-0000-000000000001')),
            (pg_temp.chile('b0000000-0000-0000-0000-000000000002')) $$,
  'el personal interno lee los archivos de evidencias registradas; un huerfano no se sirve');

select throws_ok(
  $$ select pg_temp.subir(pg_temp.chile('c0000000-0000-0000-0000-000000000002')) $$,
  '42501', null,
  'RNF38: el Coordinador de Argentina no sube archivos a una Organizacion chilena');

select is(
  pg_temp.filas_afectadas(format('delete from storage.objects where name = %L',
    pg_temp.chile('b0000000-0000-0000-0000-000000000004'))),
  0,
  'RNF38: el Coordinador de Argentina no limpia objetos de Chile');

-- ---------------------------------------------------------------------
-- Coordinador de Chile
-- ---------------------------------------------------------------------
select set_config('request.jwt.claims', '{"sub":"10000000-0000-0000-0000-000000000002","role":"authenticated"}', true);

select lives_ok(
  $$ select pg_temp.subir(pg_temp.chile('c0000000-0000-0000-0000-000000000003')) $$,
  'RF46: el Coordinador de Chile sube un archivo con la ruta del contrato');

select throws_ok(
  $$ select pg_temp.subir(pg_temp.ruta('00000000-0000-0000-0000-0000000000a2',
       '30000000-0000-0000-0000-0000000000c1', 'c0000000-0000-0000-0000-000000000004')) $$,
  '42501', null,
  'RNF38: la Organizacion de la ruta tiene que ser del pais de la ruta');

select throws_ok(
  $$ select pg_temp.subir(pg_temp.ruta('00000000-0000-0000-0000-0000000000a2',
       '30000000-0000-0000-0000-0000000000a2', 'c0000000-0000-0000-0000-000000000005')) $$,
  '42501', null,
  'RNF38: el Coordinador de Chile no sube a una Organizacion argentina');

select throws_ok(
  $$ select pg_temp.subir('00000000-0000-0000-0000-0000000000c1/30000000-0000-0000-0000-0000000000c1/foto.webp') $$,
  '42501', null,
  'una ruta fuera del contrato se rechaza');

select throws_ok(
  $$ select pg_temp.subir(pg_temp.chile('b0000000-0000-0000-0000-000000000002')) $$,
  '23505', null,
  'RNF26: no se puede volver a subir sobre el archivo de una evidencia registrada');

select is(
  pg_temp.filas_afectadas(format('update storage.objects set metadata = %L::jsonb where name = %L',
    '{}', pg_temp.chile('b0000000-0000-0000-0000-000000000002'))),
  0,
  'RNF26: el archivo de una evidencia registrada no se sobrescribe');

select is(
  pg_temp.filas_afectadas(format('delete from storage.objects where name = %L',
    pg_temp.chile('b0000000-0000-0000-0000-000000000002'))),
  0,
  'RNF26: el archivo de una evidencia registrada no se borra');

select is(
  pg_temp.filas_afectadas(format('delete from storage.objects where name = %L',
    pg_temp.chile('b0000000-0000-0000-0000-000000000004'))),
  1,
  'RNF21: el Coordinador de Chile limpia el objeto de una carga interrumpida');

reset role;

select * from finish();
rollback;
