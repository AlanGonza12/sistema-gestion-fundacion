-- =====================================================================
-- 32 · El acceso al archivo de una evidencia queda auditado (migracion 0043)
--
-- PROPIEDAD: Pareja 2 (Bastian Salas).
-- Requerimientos: RF84, RF97 · RNF38 · Gate 3.
--
-- Gate 3: "abrir un documento personal autorizado registra el acceso; una
-- consulta de listado no lo hace". Se prueba con la sesion de cada rol.
-- =====================================================================
begin;
select plan(9);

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

-- Una evidencia privada con personas (consentida) y una publicable.
insert into public.evidencias (id, pais_id, origen_tipo, origen_id, descripcion, nombre_archivo,
  ruta_storage, mime_type, tamano_bytes, publicable, subida_por) values
  ('a0000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-0000000000c1', 'accion',
   '60000000-0000-0000-0000-000000000001', 'Privada', 'p.webp',
   '00000000-0000-0000-0000-0000000000c1/30000000-0000-0000-0000-0000000000c1/evidencias/a0000000-0000-0000-0000-000000000001.webp',
   'image/webp', 100, false, '10000000-0000-0000-0000-000000000002'),
  ('a0000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-0000000000c1', 'accion',
   '60000000-0000-0000-0000-000000000001', 'Publica', 'q.webp',
   '00000000-0000-0000-0000-0000000000c1/30000000-0000-0000-0000-0000000000c1/evidencias/a0000000-0000-0000-0000-000000000002.webp',
   'image/webp', 100, false, '10000000-0000-0000-0000-000000000002');

insert into public.consentimientos (evidencia_id, declaracion, incluye_menores, declarado_por) values
  ('a0000000-0000-0000-0000-000000000002', 'Cuento con el consentimiento', false, '10000000-0000-0000-0000-000000000002');
update public.evidencias set publicable = true where id = 'a0000000-0000-0000-0000-000000000002';

truncate public.auditoria;

create function pg_temp.accesos(p_evidencia uuid) returns integer language sql as $$
  select count(*)::int from public.auditoria
   where tabla = 'evidencias' and operacion = 'acceso' and registro_id = p_evidencia;
$$;

-- ---------------------------------------------------------------------
-- Coordinador de Chile
-- ---------------------------------------------------------------------
select set_config('request.jwt.claims', '{"sub":"10000000-0000-0000-0000-000000000002","role":"authenticated"}', true);
set local role authenticated;

select is(
  (select count(*)::int from public.evidencias),
  2,
  'la consulta del listado devuelve las evidencias');

select is(
  (select ruta_storage from public.preparar_acceso_evidencia('a0000000-0000-0000-0000-000000000001')),
  '00000000-0000-0000-0000-0000000000c1/30000000-0000-0000-0000-0000000000c1/evidencias/a0000000-0000-0000-0000-000000000001.webp',
  'el Coordinador obtiene la ruta del archivo privado para firmarlo');

reset role;

select is(pg_temp.accesos('a0000000-0000-0000-0000-000000000001'), 1,
  'RF97: abrir el archivo deja un registro de acceso');

select is(
  (select usuario_id from public.auditoria where operacion = 'acceso' limit 1),
  '10000000-0000-0000-0000-000000000002'::uuid,
  'RF97: el registro identifica a quien abrio el archivo');

select is(pg_temp.accesos('a0000000-0000-0000-0000-000000000002'), 0,
  'RF97: listar no audita: la otra evidencia no tiene registro');

-- ---------------------------------------------------------------------
-- Invitado
-- ---------------------------------------------------------------------
select set_config('request.jwt.claims', '{"sub":"10000000-0000-0000-0000-000000000004","role":"authenticated"}', true);
set local role authenticated;

select throws_ok(
  $$ select * from public.preparar_acceso_evidencia('a0000000-0000-0000-0000-000000000001') $$,
  '42501', null,
  'RF84: el Invitado no obtiene la ruta de un archivo privado');

select lives_ok(
  $$ select * from public.preparar_acceso_evidencia('a0000000-0000-0000-0000-000000000002') $$,
  'RF84: el Invitado abre el archivo de una evidencia publicable');

reset role;

select is(pg_temp.accesos('a0000000-0000-0000-0000-000000000002'), 1,
  'RF97: tambien queda registrado el acceso del Invitado a lo publicable');

select ok(
  has_function_privilege('authenticated', 'public.pais_de_origen_evidencia(public.origen_evidencia, uuid)', 'execute'),
  'la Action de alta puede resolver el pais del origen de la evidencia');

select * from finish();
rollback;
