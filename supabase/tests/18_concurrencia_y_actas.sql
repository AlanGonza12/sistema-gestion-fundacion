-- =====================================================================
-- 18 · Concurrencia optimista y politicas de actas y compromisos
--      (migracion 0028)
--
-- PROPIEDAD: Pareja 2 (Bastian Salas).
-- Requerimientos: RF41-RF45, RF82 · RNF3, RNF22, RNF38 · HU16, HU17.
--
-- Concurrencia: la version sube sola en cada UPDATE y un UPDATE con la
-- version vieja afecta 0 filas, que es lo que el cliente usa para avisar
-- que otro guardo antes.
--
-- Politicas: se ejercitan sobre las tablas reales con `set local role`,
-- no sobre las funciones (ver 10_rls_gestion.sql).
-- =====================================================================
begin;
select plan(22);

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

-- ---------------------------------------------------------------------
-- Rama de Chile creada por el sistema: organizacion > plan > accion >
-- acta (con un asistente) > compromiso.
-- ---------------------------------------------------------------------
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
-- La fecha del acta se compara con el dia local del pais (RNF30): current_date
-- es UTC y por la noche en Chile ya es manana, lo que la volvia futura.

insert into public.actas (id, plan_id, pais_id, fecha, objetivo)
values ('80000000-0000-0000-0000-000000000001', '50000000-0000-0000-0000-000000000001',
  '00000000-0000-0000-0000-0000000000c1', public.fecha_local_pais('00000000-0000-0000-0000-0000000000c1'), 'Objetivo');

insert into public.acta_asistentes (id, acta_id, nombre_externo)
values ('81000000-0000-0000-0000-000000000001', '80000000-0000-0000-0000-000000000001', 'Vecina');

insert into public.compromisos (id, acta_id, pais_id, descripcion, responsable, contacto, fecha_limite)
values ('70000000-0000-0000-0000-000000000001', '80000000-0000-0000-0000-000000000001',
  '00000000-0000-0000-0000-0000000000c1', 'Compromiso', 'R', 'r@x.test', current_date + 5);


-- Cuenta las filas que un UPDATE afecta de verdad. Un UPDATE que RLS o la
-- version dejan sin efecto no da error: afecta 0 filas.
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

-- ---------------------------------------------------------------------
-- RNF22 · la version sube sola, con el cliente intentando fijarla
-- ---------------------------------------------------------------------
select is((select version from public.organizaciones where id = '30000000-0000-0000-0000-0000000000c1'), 1,
  'una organizacion nueva parte en version 1');

update public.organizaciones set nombre = 'Comedor Chile 2' where id = '30000000-0000-0000-0000-0000000000c1';
select is((select version from public.organizaciones where id = '30000000-0000-0000-0000-0000000000c1'), 2,
  'editar una organizacion sube su version');

update public.organizaciones set nombre = 'Comedor Chile 3', version = 99
 where id = '30000000-0000-0000-0000-0000000000c1';
select is((select version from public.organizaciones where id = '30000000-0000-0000-0000-0000000000c1'), 3,
  'la version la fija el servidor: el valor que envie el cliente se ignora');

update public.planes set nombre = 'Plan 2' where id = '50000000-0000-0000-0000-000000000001';
select is((select version from public.planes where id = '50000000-0000-0000-0000-000000000001'), 2,
  'editar un plan sube su version');

update public.acciones set nombre = 'Accion 2' where id = '60000000-0000-0000-0000-000000000001';
select is((select version from public.acciones where id = '60000000-0000-0000-0000-000000000001'), 2,
  'editar una accion sube su version');

update public.compromisos set descripcion = 'Compromiso 2' where id = '70000000-0000-0000-0000-000000000001';
select is((select version from public.compromisos where id = '70000000-0000-0000-0000-000000000001'), 2,
  'editar un compromiso sube su version');

select is(
  pg_temp.filas_afectadas('update public.compromisos set descripcion = ''Pisa al primero''
      where id = ''70000000-0000-0000-0000-000000000001'' and version = 1'),
  0,
  'RNF22: guardar con la version que se leyo antes del cambio ajeno no afecta ninguna fila');

select is((select descripcion from public.compromisos where id = '70000000-0000-0000-0000-000000000001'),
  'Compromiso 2',
  'RNF22: el cambio del primero que guardo sigue intacto');

select is(
  pg_temp.filas_afectadas('update public.compromisos set descripcion = ''Compromiso 3''
      where id = ''70000000-0000-0000-0000-000000000001'' and version = 2'),
  1,
  'RNF22: guardar con la version vigente si funciona');

-- ---------------------------------------------------------------------
-- Coordinador de Chile: escribe en su pais
-- ---------------------------------------------------------------------
select set_config('request.jwt.claims', '{"sub":"10000000-0000-0000-0000-000000000002","role":"authenticated"}', true);
set local role authenticated;

select lives_ok(
  $$ insert into public.actas (id, plan_id, pais_id, fecha, objetivo)
     values ('80000000-0000-0000-0000-000000000002', '50000000-0000-0000-0000-000000000001',
       '00000000-0000-0000-0000-0000000000c1', public.fecha_local_pais('00000000-0000-0000-0000-0000000000c1'), 'Nueva') $$,
  'el Coordinador de Chile crea un acta en un plan de su pais');

select lives_ok(
  $$ insert into public.acta_asistentes (acta_id, nombre_externo)
     values ('80000000-0000-0000-0000-000000000002', 'Presidenta de la junta') $$,
  'el Coordinador de Chile agrega asistentes a esa acta');

select lives_ok(
  $$ insert into public.compromisos (acta_id, pais_id, descripcion, responsable, contacto, fecha_limite)
     values ('80000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-0000000000c1',
       'Otro', 'R', 'r@x.test', current_date + 7) $$,
  'el Coordinador de Chile crea un compromiso');

select is(
  pg_temp.filas_afectadas('update public.compromisos set estado = ''cumplido''
      where id = ''70000000-0000-0000-0000-000000000001'''),
  1,
  'el Coordinador de Chile marca Cumplido un compromiso de su pais');

select throws_ok(
  $$ delete from public.compromisos where id = '70000000-0000-0000-0000-000000000001' $$,
  '42501', null,
  'RNF26: un compromiso no se borra fisicamente');

-- ---------------------------------------------------------------------
-- Coordinador de Argentina: lee Chile, no escribe en Chile
-- ---------------------------------------------------------------------
select set_config('request.jwt.claims', '{"sub":"10000000-0000-0000-0000-000000000003","role":"authenticated"}', true);

select cmp_ok(
  (select count(*)::int from public.compromisos where acta_id = '80000000-0000-0000-0000-000000000001'), '=', 1,
  'la lectura es multipais: el Coordinador de Argentina ve el compromiso chileno');

select throws_ok(
  $$ insert into public.actas (plan_id, pais_id, fecha, objetivo)
     values ('50000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-0000000000a2', public.fecha_local_pais('00000000-0000-0000-0000-0000000000c1'), 'Intrusa') $$,
  '42501', null,
  'RNF38: el Coordinador de Argentina no crea actas en un plan chileno');

select throws_ok(
  $$ insert into public.acta_asistentes (acta_id, nombre_externo)
     values ('80000000-0000-0000-0000-000000000001', 'Intruso') $$,
  '42501', null,
  'RNF38: el Coordinador de Argentina no agrega asistentes a un acta chilena');

select is(
  pg_temp.filas_afectadas('update public.compromisos set descripcion = ''Pisado desde Argentina''
      where id = ''70000000-0000-0000-0000-000000000001'''),
  0,
  'RNF38: editar un compromiso chileno desde Argentina no afecta ninguna fila');

-- ---------------------------------------------------------------------
-- Invitado: no ve actas, compromisos ni asistentes, y no escribe
-- ---------------------------------------------------------------------
select set_config('request.jwt.claims', '{"sub":"10000000-0000-0000-0000-000000000004","role":"authenticated"}', true);

select is(
  (select count(*)::int from public.actas) + (select count(*)::int from public.compromisos)
    + (select count(*)::int from public.acta_asistentes),
  0,
  'RF70: el Invitado no ve actas, compromisos ni asistentes');

select throws_ok(
  $$ insert into public.compromisos (acta_id, pais_id, descripcion, responsable, contacto, fecha_limite)
     values ('80000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-0000000000c1',
       'Del invitado', 'R', 'r@x.test', current_date + 7) $$,
  '42501', null,
  'RNF3: el Invitado no crea compromisos');

-- ---------------------------------------------------------------------
-- Administrador: alcance global
-- ---------------------------------------------------------------------
select set_config('request.jwt.claims', '{"sub":"10000000-0000-0000-0000-000000000001","role":"authenticated"}', true);

select lives_ok(
  $$ insert into public.compromisos (acta_id, pais_id, descripcion, responsable, contacto, fecha_limite)
     values ('80000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-0000000000c1',
       'Del administrador', 'R', 'r@x.test', current_date + 7) $$,
  'el Administrador crea compromisos en cualquier pais');

select cmp_ok(
  (select count(*)::int from public.acta_asistentes), '>=', 2,
  'el Administrador lee los asistentes de todas las actas');

reset role;

select * from finish();
rollback;
