-- =====================================================================
-- 16 · El pais de un registro lo decide su padre (migracion 0025)
--
-- PROPIEDAD: Pareja 2 (Bastian Salas).
-- Requerimientos: RF05 · RNF3, RNF38 · Gate 1.
--
-- Reproduce la peticion directa que 0025 cierra: un Coordinador de Chile
-- envia pais_id de Chile para colgar un Plan de una Organizacion
-- argentina. Se prueba sobre las tablas reales con sesion de Coordinador,
-- no sobre la funcion, porque el defecto estaba en que la politica
-- confiaba en una columna que elegia el cliente.
-- =====================================================================
begin;
select plan(10);

truncate public.paises, public.perfiles, public.cobertura_temporal cascade;

insert into public.paises (id, codigo, nombre, codigo_telefonico, zona_horaria) values
  ('00000000-0000-0000-0000-0000000000c1', 'CL', 'Chile',     '+56', 'America/Santiago'),
  ('00000000-0000-0000-0000-0000000000a2', 'AR', 'Argentina', '+54', 'America/Argentina/Buenos_Aires');

insert into auth.users (id, instance_id, aud, role, email, encrypted_password,
                        email_confirmed_at, created_at, updated_at,
                        raw_app_meta_data, raw_user_meta_data) values
  ('10000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'coord.cl@fge.test', '', now(), now(), now(), '{}', '{}'),
  ('10000000-0000-0000-0000-000000000003', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'coord.ar@fge.test', '', now(), now(), now(), '{}', '{}');

insert into public.perfiles (id, rol, pais_id, nombre, correo) values
  ('10000000-0000-0000-0000-000000000002', 'coordinador', '00000000-0000-0000-0000-0000000000c1', 'Coord Chile',     'coord.cl@fge.test'),
  ('10000000-0000-0000-0000-000000000003', 'coordinador', '00000000-0000-0000-0000-0000000000a2', 'Coord Argentina', 'coord.ar@fge.test');

insert into public.organizaciones (id, nombre, representante, telefono, correo, redes_sociales,
  pais_id, region, comuna, direccion, tipo, publico_objetivo, beneficiarios_atendidos, descripcion) values
  ('30000000-0000-0000-0000-0000000000c1', 'Comedor Chile', 'R',
   '{"numero":"1","tipo":"movil","titular":"organizacion"}'::jsonb, '{"posee":false}'::jsonb, '{"posee":false}'::jsonb,
   '00000000-0000-0000-0000-0000000000c1', 'Metropolitana', 'Santiago', 'Calle 1', 'comedor_solidario_merendero', 'Familias', 10, 'D'),
  ('30000000-0000-0000-0000-0000000000a2', 'Comedor Argentina', 'R',
   '{"numero":"2","tipo":"movil","titular":"organizacion"}'::jsonb, '{"posee":false}'::jsonb, '{"posee":false}'::jsonb,
   '00000000-0000-0000-0000-0000000000a2', 'Buenos Aires', 'La Plata', 'Calle 2', 'comedor_solidario_merendero', 'Familias', 20, 'D');

-- Alta de Plan con el pais que "declara" el cliente, para no repetirla.
create function pg_temp.alta_plan(p_id uuid, p_organizacion uuid, p_pais_declarado uuid, p_responsable uuid)
returns void language sql as $$
  insert into public.planes (id, organizacion_id, programa_id, pais_id, nombre, situacion,
    objetivo_general, objetivos_especificos, resultado_esperado, responsable_id, fecha_inicio, fecha_termino)
  values (p_id, p_organizacion, (select id from public.programas order by nombre limit 1), p_pais_declarado,
    'Plan', 'S', 'O', 'O', 'R', p_responsable, current_date, current_date + 30);
$$;

-- ---------------------------------------------------------------------
-- Coordinador de Chile
-- ---------------------------------------------------------------------
select set_config('request.jwt.claims', '{"sub":"10000000-0000-0000-0000-000000000002","role":"authenticated"}', true);
set local role authenticated;

select throws_ok(
  $$ select pg_temp.alta_plan('50000000-0000-0000-0000-000000000001',
       '30000000-0000-0000-0000-0000000000a2', '00000000-0000-0000-0000-0000000000c1',
       '10000000-0000-0000-0000-000000000002') $$,
  '42501', null,
  'RNF38: declarar pais_id de Chile no permite colgar un Plan de una Organizacion argentina');

select lives_ok(
  $$ select pg_temp.alta_plan('50000000-0000-0000-0000-000000000002',
       '30000000-0000-0000-0000-0000000000c1', '00000000-0000-0000-0000-0000000000a2',
       '10000000-0000-0000-0000-000000000002') $$,
  'el Coordinador de Chile crea un Plan para su Organizacion aunque declare otro pais');

select is(
  (select pais_id from public.planes where id = '50000000-0000-0000-0000-000000000002'),
  '00000000-0000-0000-0000-0000000000c1'::uuid,
  'el Plan queda en el pais de su Organizacion, no en el declarado');

update public.planes set pais_id = '00000000-0000-0000-0000-0000000000a2'
 where id = '50000000-0000-0000-0000-000000000002';
select is(
  (select pais_id from public.planes where id = '50000000-0000-0000-0000-000000000002'),
  '00000000-0000-0000-0000-0000000000c1'::uuid,
  'editar pais_id a mano no mueve el Plan de pais');

select throws_ok(
  $$ update public.planes set organizacion_id = '30000000-0000-0000-0000-0000000000a2'
      where id = '50000000-0000-0000-0000-000000000002' $$,
  '42501', null,
  'RNF38: mover el Plan a una Organizacion argentina se rechaza');

select lives_ok(
  $$ insert into public.acciones (id, plan_id, pais_id, nombre, responsable_id, fecha_inicio, fecha_termino)
     values ('60000000-0000-0000-0000-000000000001', '50000000-0000-0000-0000-000000000002',
       '00000000-0000-0000-0000-0000000000a2', 'Accion', '10000000-0000-0000-0000-000000000002',
       current_date, current_date + 10) $$,
  'el Coordinador de Chile crea una Accion en su Plan aunque declare otro pais');

select is(
  (select pais_id from public.acciones where id = '60000000-0000-0000-0000-000000000001'),
  '00000000-0000-0000-0000-0000000000c1'::uuid,
  'la Accion hereda el pais de su Plan');

-- ---------------------------------------------------------------------
-- Coordinador de Argentina: tampoco puede colgar nada de un Plan chileno.
-- ---------------------------------------------------------------------
select set_config('request.jwt.claims', '{"sub":"10000000-0000-0000-0000-000000000003","role":"authenticated"}', true);

select throws_ok(
  $$ insert into public.acciones (plan_id, pais_id, nombre, responsable_id, fecha_inicio, fecha_termino)
     values ('50000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-0000000000a2',
       'Intrusa', '10000000-0000-0000-0000-000000000003', current_date, current_date + 10) $$,
  '42501', null,
  'RNF38: declarar pais_id de Argentina no permite agregar Acciones a un Plan chileno');

-- ---------------------------------------------------------------------
-- Tablas sin politica todavia (Fase 2): el trigger ya fija el pais.
-- ---------------------------------------------------------------------
reset role;

insert into public.compromisos (id, accion_id, pais_id, descripcion, responsable, contacto, fecha_limite)
values ('70000000-0000-0000-0000-000000000001', '60000000-0000-0000-0000-000000000001',
  '00000000-0000-0000-0000-0000000000a2', 'C', 'R', 'r@x.test', current_date + 5);
select is(
  (select pais_id from public.compromisos where id = '70000000-0000-0000-0000-000000000001'),
  '00000000-0000-0000-0000-0000000000c1'::uuid,
  'el Compromiso hereda el pais de su Accion');

-- Si la Organizacion cambia de pais, toda su rama la sigue.
update public.organizaciones set pais_id = '00000000-0000-0000-0000-0000000000a2'
 where id = '30000000-0000-0000-0000-0000000000c1';
select is(
  (select array_agg(distinct pais_id) from (
     select pais_id from public.planes where id = '50000000-0000-0000-0000-000000000002'
     union all select pais_id from public.acciones where id = '60000000-0000-0000-0000-000000000001'
     union all select pais_id from public.compromisos where id = '70000000-0000-0000-0000-000000000001'
   ) t),
  array['00000000-0000-0000-0000-0000000000a2'::uuid],
  'al cambiar la Organizacion de pais, su Plan, Accion y Compromiso la siguen');

select * from finish();
rollback;
