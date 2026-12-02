-- =====================================================================
-- 30 · La ruta del archivo de una evidencia queda ligada a su origen
--      (migracion 0039)
--
-- PROPIEDAD: Pareja 2 (Bastian Salas) · S3-T09.
-- Requerimientos: RF46, RF84 · RNF38.
--
-- Reproduce el hallazgo de la revision del PR #11: un Coordinador de
-- Argentina registra una evidencia publicable de su pais apuntando al
-- archivo privado de una evidencia chilena, para que el Invitado lo lea.
-- Cada capa se prueba por separado: el trigger rechaza la ruta, y si una
-- fila asi existiera de todos modos (datos previos a 0039), la politica de
-- Storage no abre el archivo.
-- =====================================================================
begin;
-- 0059: este ensayo comprueba permisos de metadatos; 43 cubre el binario.
select set_config('storage.operation', 'object.list', true);
select plan(8);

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

-- Una Organizacion por pais, cada una con su Plan y su Accion.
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
select v.id, v.org, (select id from public.programas order by nombre limit 1), v.pais,
  'Plan', 'S', 'O', 'O', 'R', v.responsable, current_date, current_date + 30
from (values
  ('50000000-0000-0000-0000-0000000000c1'::uuid, '30000000-0000-0000-0000-0000000000c1'::uuid,
   '00000000-0000-0000-0000-0000000000c1'::uuid, '10000000-0000-0000-0000-000000000002'::uuid),
  ('50000000-0000-0000-0000-0000000000a2'::uuid, '30000000-0000-0000-0000-0000000000a2'::uuid,
   '00000000-0000-0000-0000-0000000000a2'::uuid, '10000000-0000-0000-0000-000000000003'::uuid)
) as v(id, org, pais, responsable);

insert into public.acciones (id, plan_id, pais_id, nombre, responsable_id, fecha_inicio, fecha_termino) values
  ('60000000-0000-0000-0000-0000000000c1', '50000000-0000-0000-0000-0000000000c1', '00000000-0000-0000-0000-0000000000c1',
   'Accion Chile', '10000000-0000-0000-0000-000000000002', current_date, current_date + 10),
  ('60000000-0000-0000-0000-0000000000a2', '50000000-0000-0000-0000-0000000000a2', '00000000-0000-0000-0000-0000000000a2',
   'Accion Argentina', '10000000-0000-0000-0000-000000000003', current_date, current_date + 10);

-- Rutas del contrato.
create function pg_temp.ruta_cl(p_archivo text) returns text language sql immutable as $$
  select '00000000-0000-0000-0000-0000000000c1/30000000-0000-0000-0000-0000000000c1/evidencias/' || p_archivo || '.webp';
$$;
create function pg_temp.ruta_ar(p_archivo text) returns text language sql immutable as $$
  select '00000000-0000-0000-0000-0000000000a2/30000000-0000-0000-0000-0000000000a2/evidencias/' || p_archivo || '.webp';
$$;

-- Evidencia privada chilena con su archivo, y un archivo chileno suelto
-- (para probar la politica de Storage sin el indice unico de por medio).
insert into public.evidencias (id, pais_id, origen_tipo, origen_id, descripcion, nombre_archivo,
  ruta_storage, mime_type, tamano_bytes, publicable, subida_por)
values ('a0000000-0000-0000-0000-0000000000c1', '00000000-0000-0000-0000-0000000000c1', 'accion',
  '60000000-0000-0000-0000-0000000000c1', 'Privada de Chile', 'p.webp',
  pg_temp.ruta_cl('b0000000-0000-0000-0000-000000000001'), 'image/webp', 100, false,
  '10000000-0000-0000-0000-000000000002');

insert into storage.objects (bucket_id, name) values
  ('evidencias', pg_temp.ruta_cl('b0000000-0000-0000-0000-000000000001')),
  ('evidencias', pg_temp.ruta_cl('b0000000-0000-0000-0000-000000000002'));

-- Alta de evidencia de la Accion argentina, publicable, con la ruta indicada.
create function pg_temp.alta_ar(p_id uuid, p_ruta text) returns void language sql as $$
  insert into public.evidencias (id, pais_id, origen_tipo, origen_id, descripcion, nombre_archivo,
    ruta_storage, mime_type, tamano_bytes, publicable, subida_por)
  values (p_id, '00000000-0000-0000-0000-0000000000a2', 'accion', '60000000-0000-0000-0000-0000000000a2',
    'Publica de Argentina', 'x.webp', p_ruta, 'image/webp', 100, true, '10000000-0000-0000-0000-000000000003');
$$;

-- ---------------------------------------------------------------------
-- Capa 1: el trigger rechaza la ruta ajena
-- ---------------------------------------------------------------------
select set_config('request.jwt.claims', '{"sub":"10000000-0000-0000-0000-000000000003","role":"authenticated"}', true);
set local role authenticated;

select throws_ok(
  $$ select pg_temp.alta_ar(gen_random_uuid(), pg_temp.ruta_cl('b0000000-0000-0000-0000-000000000001')) $$,
  '23514', null,
  'RNF38: una evidencia argentina no puede apuntar al archivo privado de una evidencia chilena');

select throws_ok(
  $$ select pg_temp.alta_ar(gen_random_uuid(),
       '00000000-0000-0000-0000-0000000000a2/30000000-0000-0000-0000-0000000000c1/evidencias/b0000000-0000-0000-0000-000000000003.webp') $$,
  '23514', null,
  'RNF38: la carpeta de Organizacion tiene que ser la del origen, aunque el pais coincida');

select throws_ok(
  $$ select pg_temp.alta_ar(gen_random_uuid(), 'cualquier/ruta.webp') $$,
  '23514', null,
  'una ruta fuera del contrato se rechaza');

select lives_ok(
  $$ select pg_temp.alta_ar('a0000000-0000-0000-0000-0000000000a2', pg_temp.ruta_ar('b0000000-0000-0000-0000-000000000004')) $$,
  'una evidencia con la ruta de su propio origen se registra');

select throws_ok(
  $$ update public.evidencias set ruta_storage = pg_temp.ruta_cl('b0000000-0000-0000-0000-000000000001')
      where id = 'a0000000-0000-0000-0000-0000000000a2' $$,
  '23514', null,
  'RNF38: tampoco se puede cambiar despues la ruta hacia un archivo ajeno');

-- Coordinador de Chile: no puede publicar el archivo de otra evidencia.
select set_config('request.jwt.claims', '{"sub":"10000000-0000-0000-0000-000000000002","role":"authenticated"}', true);

select throws_ok(
  $$ insert into public.evidencias (pais_id, origen_tipo, origen_id, descripcion, nombre_archivo,
       ruta_storage, mime_type, tamano_bytes, publicable, subida_por)
     values ('00000000-0000-0000-0000-0000000000c1', 'accion', '60000000-0000-0000-0000-0000000000c1',
       'Copia publica', 'p.webp', pg_temp.ruta_cl('b0000000-0000-0000-0000-000000000001'), 'image/webp', 100, true,
       '10000000-0000-0000-0000-000000000002') $$,
  '23505', null,
  'RF84: un archivo pertenece a una sola evidencia; no se reutiliza para publicarlo');

-- ---------------------------------------------------------------------
-- Capa 2: aunque la fila maliciosa exista, Storage no abre el archivo
-- ---------------------------------------------------------------------
reset role;

-- Se omiten los triggers para simular una fila anterior a 0039.
set local session_replication_role = replica;
insert into public.evidencias (pais_id, origen_tipo, origen_id, descripcion, nombre_archivo,
  ruta_storage, mime_type, tamano_bytes, publicable, subida_por)
values ('00000000-0000-0000-0000-0000000000a2', 'accion', '60000000-0000-0000-0000-0000000000a2',
  'Maliciosa', 'm.webp', pg_temp.ruta_cl('b0000000-0000-0000-0000-000000000002'), 'image/webp', 100, true,
  '10000000-0000-0000-0000-000000000003');
set local session_replication_role = origin;

select set_config('request.jwt.claims', '{"sub":"10000000-0000-0000-0000-000000000004","role":"authenticated"}', true);
set local role authenticated;

select is(
  (select count(*)::int from public.evidencias where descripcion = 'Maliciosa'),
  1,
  'el Invitado ve la fila maliciosa, que es publicable: el escenario queda montado');

select is(
  (select count(*)::int from storage.objects
    where bucket_id = 'evidencias' and name like '00000000-0000-0000-0000-0000000000c1/%'),
  0,
  'RF84: el Invitado no lee ningun archivo chileno privado, ni siquiera a traves de una evidencia ajena publicable');

reset role;

select * from finish();
rollback;
