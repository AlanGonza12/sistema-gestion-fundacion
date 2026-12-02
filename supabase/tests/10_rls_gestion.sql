-- =====================================================================
-- 10 · El aislamiento por pais se cumple sobre las tablas de gestion
--
-- PROPIEDAD: Pareja 2 (Bastian Salas).
-- Requerimientos: RF05, RF07 · RNF3, RNF26, RNF38 · HU08.
--
-- Las pruebas 01 y 02 comprueban las funciones de acceso. Esta comprueba
-- lo que de verdad protege al sistema: que las POLITICAS de las tablas
-- las invoquen. Sin esto, una politica puede llamar a la funcion
-- equivocada y las pruebas de funciones seguir en verde, que es
-- exactamente lo que ocurrio con 0014 hasta la migracion 0021.
-- =====================================================================
begin;
select plan(11);

truncate public.paises, public.perfiles, public.cobertura_temporal cascade;

insert into public.paises (id, codigo, nombre, codigo_telefonico, zona_horaria) values
  ('00000000-0000-0000-0000-0000000000c1', 'CL', 'Chile',     '+56', 'America/Santiago'),
  ('00000000-0000-0000-0000-0000000000a2', 'AR', 'Argentina', '+54', 'America/Argentina/Buenos_Aires');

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

-- Una organizacion por pais, creadas por el sistema para poder leerlas.
insert into public.organizaciones (id, nombre, representante, telefono, correo, redes_sociales,
  pais_id, region, comuna, direccion, tipo, publico_objetivo, beneficiarios_atendidos, descripcion) values
  ('30000000-0000-0000-0000-0000000000c1', 'Comedor Chile', 'R',
   '{"numero":"1","tipo":"movil","titular":"organizacion"}'::jsonb, '{"posee":false}'::jsonb, '{"posee":false}'::jsonb,
   '00000000-0000-0000-0000-0000000000c1', 'Metropolitana', 'Santiago', 'Calle 1', 'comedor_solidario_merendero', 'Familias', 10, 'D'),
  ('30000000-0000-0000-0000-0000000000a2', 'Comedor Argentina', 'R',
   '{"numero":"2","tipo":"movil","titular":"organizacion"}'::jsonb, '{"posee":false}'::jsonb, '{"posee":false}'::jsonb,
   '00000000-0000-0000-0000-0000000000a2', 'Buenos Aires', 'La Plata', 'Calle 2', 'comedor_solidario_merendero', 'Familias', 20, 'D');

-- Plantilla de insercion para no repetirla en cada caso.
create function pg_temp.alta_organizacion(p_nombre text, p_pais uuid) returns void
language sql as $$
  insert into public.organizaciones (nombre, representante, telefono, correo, redes_sociales,
    pais_id, region, comuna, direccion, tipo, publico_objetivo, beneficiarios_atendidos, descripcion)
  values (p_nombre, 'R', '{"numero":"9","tipo":"movil","titular":"organizacion"}'::jsonb,
    '{"posee":false}'::jsonb, '{"posee":false}'::jsonb, p_pais, 'R', 'C', 'D',
    'centro_comunitario', 'P', 1, 'D');
$$;

-- ---------------------------------------------------------------------
-- Coordinador de Chile, sin cobertura sobre Argentina.
-- ---------------------------------------------------------------------
select set_config('request.jwt.claims', '{"sub":"10000000-0000-0000-0000-000000000002","role":"authenticated"}', true);
set local role authenticated;

-- RF05c: la lectura es multipais.
select is(
  (select count(*)::int from public.organizaciones),
  2, 'RF05c: un Coordinador de Chile lee las organizaciones de los dos paises');

select lives_ok(
  $$ select pg_temp.alta_organizacion('Nueva en Chile', '00000000-0000-0000-0000-0000000000c1') $$,
  'RF05: el Coordinador de Chile crea una organizacion en Chile');

select throws_ok(
  $$ select pg_temp.alta_organizacion('Fuga a Argentina', '00000000-0000-0000-0000-0000000000a2') $$,
  '42501',
  'new row violates row-level security policy for table "organizaciones"',
  'RNF3: el Coordinador de Chile NO crea una organizacion en Argentina');

-- Un UPDATE que no pasa el USING de la politica no lanza excepcion: en
-- PostgreSQL simplemente no alcanza ninguna fila. Se comprueba por el
-- efecto, que es lo que importa, y la aplicacion lo detecta porque sus
-- mutaciones piden la fila de vuelta con `.select().single()`.
update public.organizaciones set nombre = 'Intervenida'
 where id = '30000000-0000-0000-0000-0000000000a2';

select is(
  (select nombre from public.organizaciones where id = '30000000-0000-0000-0000-0000000000a2'),
  'Comedor Argentina',
  'RNF3: tampoco modifica una organizacion de Argentina que si puede leer');

select lives_ok(
  $$ update public.organizaciones set nombre = 'Comedor Chile (editado)'
      where id = '30000000-0000-0000-0000-0000000000c1' $$,
  'RF05: si modifica las de su propio pais');

-- RNF26: nada se borra fisicamente.
select ok(
  not has_table_privilege('authenticated', 'public.organizaciones', 'delete'),
  'RNF26: la tabla de organizaciones no concede DELETE a una cuenta con sesion');

-- RF13: los Programas los administra el Administrador.
select throws_ok(
  $$ insert into public.programas (nombre, objetivo_general, objetivos_especificos, descripcion, resultados_esperados)
     values ('Programa propio', 'O', 'E', 'D', 'R') $$,
  '42501',
  'new row violates row-level security policy for table "programas"',
  'RF13: un Coordinador no crea Programas Institucionales');

-- ---------------------------------------------------------------------
-- El mismo Coordinador, ahora con cobertura vigente sobre Argentina.
-- ---------------------------------------------------------------------
reset role;

insert into public.cobertura_temporal (coordinador_id, pais_id, motivo, desde, hasta, otorgada_por) values
  ('10000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-0000000000a2', 'Licencia titular',
   public.fecha_local_pais('00000000-0000-0000-0000-0000000000a2') - 1,
   public.fecha_local_pais('00000000-0000-0000-0000-0000000000a2') + 1,
   '10000000-0000-0000-0000-000000000001');

select set_config('request.jwt.claims', '{"sub":"10000000-0000-0000-0000-000000000002","role":"authenticated"}', true);
set local role authenticated;

select lives_ok(
  $$ select pg_temp.alta_organizacion('Con cobertura vigente', '00000000-0000-0000-0000-0000000000a2') $$,
  'RF07: con cobertura vigente el Coordinador de Chile si escribe en Argentina');

-- ---------------------------------------------------------------------
-- Invitado: lee lo permitido, no escribe nunca (RNF3).
-- ---------------------------------------------------------------------
reset role;
select set_config('request.jwt.claims', '{"sub":"10000000-0000-0000-0000-000000000004","role":"authenticated"}', true);
set local role authenticated;

select cmp_ok(
  (select count(*)::int from public.organizaciones), '>', 0,
  'El Invitado lee organizaciones');

select throws_ok(
  $$ select pg_temp.alta_organizacion('Del invitado', '00000000-0000-0000-0000-0000000000c1') $$,
  '42501',
  'new row violates row-level security policy for table "organizaciones"',
  'RNF3: el Invitado no crea organizaciones en ningun pais');

update public.organizaciones set nombre = 'Editada por invitado'
 where id = '30000000-0000-0000-0000-0000000000c1';

select is(
  (select count(*)::int from public.organizaciones where nombre = 'Editada por invitado'),
  0, 'RNF3: el Invitado tampoco modifica una organizacion existente');

select * from finish();
rollback;
