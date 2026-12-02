-- =====================================================================
-- 22 · Integridad de actas y compromisos (migracion 0032)
--
-- PROPIEDAD: Pareja 2 (Bastian Salas).
-- Requerimientos: RF43, RF45, RF81 · RNF30, RNF38.
--
-- Se ejercita con INSERT y UPDATE directos sobre las tablas, con sesion de
-- Coordinador (`set local role`): es justo el camino que se saltaba la
-- validacion de crear_acta_completa().
-- =====================================================================
begin;
select plan(11);

truncate public.paises, public.perfiles, public.cobertura_temporal cascade;

-- Un pais en UTC+14: su "hoy" va un dia por delante del servidor durante
-- buena parte del dia, lo que permite ver que la regla usa el dia local.
insert into public.paises (id, codigo, nombre, codigo_telefonico, zona_horaria) values
  ('00000000-0000-0000-0000-0000000000c1', 'CL', 'Chile',      '+56',  'America/Santiago'),
  ('00000000-0000-0000-0000-0000000000e1', 'KI', 'Kiribati',   '+686', 'Pacific/Kiritimati');

insert into auth.users (id, instance_id, aud, role, email, encrypted_password,
                        email_confirmed_at, created_at, updated_at,
                        raw_app_meta_data, raw_user_meta_data) values
  ('10000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'admin@fge.test',    '', now(), now(), now(), '{}', '{}'),
  ('10000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'coord.cl@fge.test', '', now(), now(), now(), '{}', '{}');

insert into public.perfiles (id, rol, pais_id, nombre, correo) values
  ('10000000-0000-0000-0000-000000000001', 'administrador', null,                                   'Admin',       'admin@fge.test'),
  ('10000000-0000-0000-0000-000000000002', 'coordinador',   '00000000-0000-0000-0000-0000000000c1', 'Coord Chile', 'coord.cl@fge.test');

insert into public.organizaciones (id, nombre, representante, telefono, correo, redes_sociales,
  pais_id, region, comuna, direccion, tipo, publico_objetivo, beneficiarios_atendidos, descripcion) values
  ('30000000-0000-0000-0000-0000000000c1', 'Comedor Chile', 'R',
   '{"numero":"1","tipo":"movil","titular":"organizacion"}'::jsonb, '{"posee":false}'::jsonb, '{"posee":false}'::jsonb,
   '00000000-0000-0000-0000-0000000000c1', 'Metropolitana', 'Santiago', 'Calle 1', 'comedor_solidario_merendero', 'Familias', 10, 'D'),
  ('30000000-0000-0000-0000-0000000000e1', 'Comedor Kiribati', 'R',
   '{"numero":"2","tipo":"movil","titular":"organizacion"}'::jsonb, '{"posee":false}'::jsonb, '{"posee":false}'::jsonb,
   '00000000-0000-0000-0000-0000000000e1', 'Line', 'Kiritimati', 'Calle 2', 'comedor_solidario_merendero', 'Familias', 10, 'D');

-- Dos Planes chilenos (A y B) y uno en Kiribati, con una Accion cada uno.
insert into public.planes (id, organizacion_id, programa_id, pais_id, nombre, situacion,
  objetivo_general, objetivos_especificos, resultado_esperado, responsable_id, fecha_inicio, fecha_termino)
select v.id, v.org, (select id from public.programas order by nombre limit 1), v.pais,
  'Plan', 'S', 'O', 'O', 'R', '10000000-0000-0000-0000-000000000002', current_date, current_date + 30
from (values
  ('50000000-0000-0000-0000-00000000000a'::uuid, '30000000-0000-0000-0000-0000000000c1'::uuid, '00000000-0000-0000-0000-0000000000c1'::uuid),
  ('50000000-0000-0000-0000-00000000000b'::uuid, '30000000-0000-0000-0000-0000000000c1'::uuid, '00000000-0000-0000-0000-0000000000c1'::uuid),
  ('50000000-0000-0000-0000-0000000000e1'::uuid, '30000000-0000-0000-0000-0000000000e1'::uuid, '00000000-0000-0000-0000-0000000000e1'::uuid)
) as v(id, org, pais);

insert into public.acciones (id, plan_id, pais_id, nombre, responsable_id, fecha_inicio, fecha_termino) values
  ('60000000-0000-0000-0000-00000000000a', '50000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-0000000000c1',
   'Accion A', '10000000-0000-0000-0000-000000000002', current_date, current_date + 10),
  ('60000000-0000-0000-0000-00000000000b', '50000000-0000-0000-0000-00000000000b', '00000000-0000-0000-0000-0000000000c1',
   'Accion B', '10000000-0000-0000-0000-000000000002', current_date, current_date + 10);

-- ---------------------------------------------------------------------
-- RF81 · fecha no futura, con sesion de Coordinador de Chile
-- ---------------------------------------------------------------------
select set_config('request.jwt.claims', '{"sub":"10000000-0000-0000-0000-000000000002","role":"authenticated"}', true);
set local role authenticated;

select throws_ok(
  $$ insert into public.actas (plan_id, pais_id, fecha, objetivo)
     values ('50000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-0000000000c1',
       public.fecha_local_pais('00000000-0000-0000-0000-0000000000c1') + 1, 'Futura') $$,
  '23514', 'La fecha del acta no puede ser futura',
  'RF81: un INSERT directo con fecha de manana se rechaza');

select lives_ok(
  $$ insert into public.actas (id, plan_id, pais_id, fecha, objetivo)
     values ('80000000-0000-0000-0000-00000000000a', '50000000-0000-0000-0000-00000000000a',
       '00000000-0000-0000-0000-0000000000c1',
       public.fecha_local_pais('00000000-0000-0000-0000-0000000000c1'), 'Hoy') $$,
  'RF81: la fecha de hoy en Chile se acepta');

select throws_ok(
  $$ update public.actas
        set fecha = public.fecha_local_pais('00000000-0000-0000-0000-0000000000c1') + 3
      where id = '80000000-0000-0000-0000-00000000000a' $$,
  '23514', 'La fecha del acta no puede ser futura',
  'RF81: editar el acta hacia una fecha futura se rechaza');

select lives_ok(
  $$ update public.actas set notas = 'Agregadas despues' where id = '80000000-0000-0000-0000-00000000000a' $$,
  'editar otro campo del acta no vuelve a validar la fecha');

-- ---------------------------------------------------------------------
-- RF43, RF45 · coherencia acta-accion del compromiso
-- ---------------------------------------------------------------------
select lives_ok(
  $$ insert into public.compromisos (id, acta_id, accion_id, pais_id, descripcion, responsable, contacto, fecha_limite)
     values ('70000000-0000-0000-0000-00000000000a', '80000000-0000-0000-0000-00000000000a',
       '60000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-0000000000c1',
       'Mismo Plan', 'R', 'r@x.test', current_date + 5) $$,
  'un compromiso con acta y accion del mismo Plan se acepta');

select throws_ok(
  $$ insert into public.compromisos (acta_id, accion_id, pais_id, descripcion, responsable, contacto, fecha_limite)
     values ('80000000-0000-0000-0000-00000000000a', '60000000-0000-0000-0000-00000000000b',
       '00000000-0000-0000-0000-0000000000c1', 'Cruzado', 'R', 'r@x.test', current_date + 5) $$,
  '23514', 'La Acción del Compromiso no pertenece al Plan del Acta',
  'RF45: un compromiso del acta del Plan A no se vincula a una accion del Plan B');

select throws_ok(
  $$ update public.compromisos set accion_id = '60000000-0000-0000-0000-00000000000b'
      where id = '70000000-0000-0000-0000-00000000000a' $$,
  '23514', 'La Acción del Compromiso no pertenece al Plan del Acta',
  'RF45: tampoco se puede mover despues a una accion de otro Plan');

select lives_ok(
  $$ insert into public.compromisos (accion_id, pais_id, descripcion, responsable, contacto, fecha_limite)
     values ('60000000-0000-0000-0000-00000000000b', '00000000-0000-0000-0000-0000000000c1',
       'Solo accion', 'R', 'r@x.test', current_date + 5) $$,
  'un compromiso que cuelga solo de una accion no requiere acta');

select lives_ok(
  $$ update public.compromisos set estado = 'cumplido' where id = '70000000-0000-0000-0000-00000000000a' $$,
  'marcar Cumplido no se ve afectado por la regla de origen');

-- ---------------------------------------------------------------------
-- El "hoy" es el del pais del acta, no el del servidor
-- ---------------------------------------------------------------------
reset role;
select set_config('request.jwt.claims', '{"sub":"10000000-0000-0000-0000-000000000001","role":"authenticated"}', true);
set local role authenticated;

select lives_ok(
  $$ insert into public.actas (plan_id, pais_id, fecha, objetivo)
     values ('50000000-0000-0000-0000-0000000000e1', '00000000-0000-0000-0000-0000000000e1',
       public.fecha_local_pais('00000000-0000-0000-0000-0000000000e1'), 'Hoy en Kiribati') $$,
  'RNF30: el dia local de un pais adelantado al servidor se acepta');

select throws_ok(
  $$ insert into public.actas (plan_id, pais_id, fecha, objetivo)
     values ('50000000-0000-0000-0000-0000000000e1', '00000000-0000-0000-0000-0000000000c1',
       public.fecha_local_pais('00000000-0000-0000-0000-0000000000e1') + 1, 'Declara Chile') $$,
  '23514', 'La fecha del acta no puede ser futura',
  'RNF30: se compara contra el pais real del Plan, no contra el declarado');

reset role;

select * from finish();
rollback;
