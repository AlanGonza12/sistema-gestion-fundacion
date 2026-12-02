-- =====================================================================
-- 33 · Acceso territorial sobre Planes y Acciones (S4-T09)
--
-- PROPIEDAD: Pareja 2 (Bastian Salas).
-- Requerimientos: RF05a, RF05b, RF06, RF07, RF66, RNF3, RNF15, RNF38 ·
--                 HU04, HU07, HU21.
--
-- La 02 prueba puede_escribir_pais() como funcion. Esta prueba lo mismo
-- sobre las tablas que alimentan el Dashboard y el seguimiento de la Fase 4,
-- con INSERT y UPDATE reales bajo `set local role authenticated`, porque un
-- UPDATE bloqueado por RLS afecta 0 filas sin error y solo contando filas
-- se distingue de uno exitoso.
--
-- Casos:
--   - Lectura multipais de Administrador y Coordinador (RF05a, RF05b).
--   - Limites de la cobertura en fecha local: el ultimo dia (`hasta`) y el
--     primero (`desde`) cuentan; el dia siguiente al vencimiento ya no.
--   - Una cobertura vencida no retira la escritura del pais propio.
--   - Identificadores manipulados: cambiar pais_id o plan_id, o crear un
--     Plan con pais_id propio y organizacion ajena, no salta el aislamiento.
--   - Invitado y borrado fisico.
-- =====================================================================
begin;
select plan(21);

truncate public.paises, public.perfiles, public.cobertura_temporal cascade;

insert into public.paises (id, codigo, nombre, codigo_telefonico, zona_horaria) values
  ('00000000-0000-0000-0000-0000000000c1', 'CL', 'Chile',     '+56',  'America/Santiago'),
  ('00000000-0000-0000-0000-0000000000a2', 'AR', 'Argentina', '+54',  'America/Argentina/Buenos_Aires'),
  ('00000000-0000-0000-0000-0000000000e3', 'UY', 'Uruguay',   '+598', 'America/Montevideo');

insert into auth.users (id, instance_id, aud, role, email, encrypted_password,
                        email_confirmed_at, created_at, updated_at,
                        raw_app_meta_data, raw_user_meta_data) values
  ('10000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'admin@fge.test',    '', now(), now(), now(), '{}', '{}'),
  ('10000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'coord.cl@fge.test', '', now(), now(), now(), '{}', '{}'),
  ('10000000-0000-0000-0000-000000000003', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'coord.ar@fge.test', '', now(), now(), now(), '{}', '{}'),
  ('10000000-0000-0000-0000-000000000004', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'coord.uy@fge.test', '', now(), now(), now(), '{}', '{}'),
  ('10000000-0000-0000-0000-000000000005', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'invitado@ext.test', '', now(), now(), now(), '{}', '{}');

insert into public.perfiles (id, rol, pais_id, nombre, correo, activo) values
  ('10000000-0000-0000-0000-000000000001', 'administrador', null,                                   'Admin',     'admin@fge.test',    true),
  ('10000000-0000-0000-0000-000000000002', 'coordinador',   '00000000-0000-0000-0000-0000000000c1', 'Coord CL',  'coord.cl@fge.test', true),
  ('10000000-0000-0000-0000-000000000003', 'coordinador',   '00000000-0000-0000-0000-0000000000a2', 'Coord AR',  'coord.ar@fge.test', true),
  ('10000000-0000-0000-0000-000000000004', 'coordinador',   '00000000-0000-0000-0000-0000000000e3', 'Coord UY',  'coord.uy@fge.test', true),
  ('10000000-0000-0000-0000-000000000005', 'invitado',      null,                                   'Invitado',  'invitado@ext.test', true);

-- Coberturas, en fecha local del pais cubierto (RNF30):
--   Coord CL sobre AR: termina HOY (ultimo dia, debe valer).
--   Coord CL sobre UY: termino AYER (vencida).
--   Coord AR sobre UY: empieza HOY (primer dia, debe valer).
insert into public.cobertura_temporal (coordinador_id, pais_id, motivo, desde, hasta, otorgada_por) values
  ('10000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-0000000000a2', 'Ultimo dia',
     public.fecha_local_pais('00000000-0000-0000-0000-0000000000a2') - 5,
     public.fecha_local_pais('00000000-0000-0000-0000-0000000000a2'),
     '10000000-0000-0000-0000-000000000001'),
  ('10000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-0000000000e3', 'Vencida ayer',
     public.fecha_local_pais('00000000-0000-0000-0000-0000000000e3') - 5,
     public.fecha_local_pais('00000000-0000-0000-0000-0000000000e3') - 1,
     '10000000-0000-0000-0000-000000000001'),
  ('10000000-0000-0000-0000-000000000003', '00000000-0000-0000-0000-0000000000e3', 'Primer dia',
     public.fecha_local_pais('00000000-0000-0000-0000-0000000000e3'),
     public.fecha_local_pais('00000000-0000-0000-0000-0000000000e3') + 5,
     '10000000-0000-0000-0000-000000000001');

insert into public.programas
  (id, nombre, objetivo_general, objetivos_especificos, descripcion, resultados_esperados)
values
  ('30000000-0000-0000-0000-000000000001', 'Programa prueba 33', 'Objetivo', 'Objetivos', 'Descripcion', 'Resultados');

insert into public.organizaciones
  (id, nombre, representante, telefono, correo, redes_sociales, pais_id,
   region, comuna, direccion, tipo, publico_objetivo,
   beneficiarios_atendidos, descripcion)
select o.id, o.nombre, 'Representante',
   '{"numero":"1","tipo":"movil","titular":"organizacion"}', '{"posee":false}', '{"posee":false}',
   o.pais, 'Region', 'Comuna', 'Direccion', 'centro_comunitario', 'Publico', 1, 'Descripcion'
from (values
  ('40000000-0000-0000-0000-0000000000c1'::uuid, 'Org CL', '00000000-0000-0000-0000-0000000000c1'::uuid),
  ('40000000-0000-0000-0000-0000000000a2'::uuid, 'Org AR', '00000000-0000-0000-0000-0000000000a2'::uuid),
  ('40000000-0000-0000-0000-0000000000e3'::uuid, 'Org UY', '00000000-0000-0000-0000-0000000000e3'::uuid)
) as o(id, nombre, pais);

-- Un Plan y una Accion por pais. Sufijo del UUID = pais (c1, a2, e3).
insert into public.planes
  (id, organizacion_id, programa_id, pais_id, responsable_id, nombre, situacion,
   objetivo_general, objetivos_especificos, resultado_esperado, fecha_inicio, fecha_termino)
select p.id, p.org, '30000000-0000-0000-0000-000000000001', p.pais, p.resp, 'Plan', 'Situacion',
   'Objetivo', 'Objetivos', 'Resultado', current_date, current_date + 60
from (values
  ('50000000-0000-0000-0000-0000000000c1'::uuid, '40000000-0000-0000-0000-0000000000c1'::uuid, '00000000-0000-0000-0000-0000000000c1'::uuid, '10000000-0000-0000-0000-000000000002'::uuid),
  ('50000000-0000-0000-0000-0000000000a2'::uuid, '40000000-0000-0000-0000-0000000000a2'::uuid, '00000000-0000-0000-0000-0000000000a2'::uuid, '10000000-0000-0000-0000-000000000003'::uuid),
  ('50000000-0000-0000-0000-0000000000e3'::uuid, '40000000-0000-0000-0000-0000000000e3'::uuid, '00000000-0000-0000-0000-0000000000e3'::uuid, '10000000-0000-0000-0000-000000000004'::uuid)
) as p(id, org, pais, resp);

insert into public.acciones (id, plan_id, pais_id, responsable_id, nombre, fecha_inicio, fecha_termino)
select a.id, a.plan_id, a.pais, a.resp, 'Accion', current_date, current_date + 10
from (values
  ('60000000-0000-0000-0000-0000000000c1'::uuid, '50000000-0000-0000-0000-0000000000c1'::uuid, '00000000-0000-0000-0000-0000000000c1'::uuid, '10000000-0000-0000-0000-000000000002'::uuid),
  ('60000000-0000-0000-0000-0000000000a2'::uuid, '50000000-0000-0000-0000-0000000000a2'::uuid, '00000000-0000-0000-0000-0000000000a2'::uuid, '10000000-0000-0000-0000-000000000003'::uuid),
  ('60000000-0000-0000-0000-0000000000e3'::uuid, '50000000-0000-0000-0000-0000000000e3'::uuid, '00000000-0000-0000-0000-0000000000e3'::uuid, '10000000-0000-0000-0000-000000000004'::uuid)
) as a(id, plan_id, pais, resp);

-- ---------------------------------------------------------------------
-- Administrador (RF05a): lee y escribe en los tres paises
-- ---------------------------------------------------------------------
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"10000000-0000-0000-0000-000000000001","role":"authenticated"}', true);

select is((select count(*)::integer from public.acciones), 3, 'Administrador lee Acciones de los tres paises');

with c as (update public.acciones set nombre = 'Admin edita' returning 1)
select is((select count(*)::integer from c), 3, 'Administrador edita Acciones de los tres paises');

-- ---------------------------------------------------------------------
-- Coordinador de Chile (RF05b, RF06, RNF38)
-- ---------------------------------------------------------------------
select set_config('request.jwt.claims', '{"sub":"10000000-0000-0000-0000-000000000002","role":"authenticated"}', true);

select is((select count(*)::integer from public.planes), 3, 'Coordinador conserva lectura multipais de Planes');
select is((select count(*)::integer from public.acciones), 3, 'Coordinador conserva lectura multipais de Acciones');

with c as (update public.acciones set nombre = 'CL propio' where id = '60000000-0000-0000-0000-0000000000c1' returning 1)
select is((select count(*)::integer from c), 1, 'Escribe en su pais aunque tenga una cobertura vencida');

with c as (update public.acciones set nombre = 'CL en AR' where id = '60000000-0000-0000-0000-0000000000a2' returning 1)
select is((select count(*)::integer from c), 1, 'RF06: el ultimo dia de la cobertura (hasta = hoy local) todavia habilita escribir');

with c as (update public.acciones set nombre = 'CL en UY' where id = '60000000-0000-0000-0000-0000000000e3' returning 1)
select is((select count(*)::integer from c), 0, 'RF06: al dia siguiente del vencimiento la cobertura ya no habilita escribir');

with c as (update public.planes set nombre = 'CL en UY' where id = '50000000-0000-0000-0000-0000000000e3' returning 1)
select is((select count(*)::integer from c), 0, 'Tampoco edita un Plan del pais con cobertura vencida');

-- Identificadores manipulados: una peticion directa con el pais o el
-- padre cambiados no debe colar datos en un pais sin permiso.
select throws_ok(
  $$ insert into public.planes
       (organizacion_id, programa_id, pais_id, responsable_id, nombre, situacion,
        objetivo_general, objetivos_especificos, resultado_esperado, fecha_inicio, fecha_termino)
     values ('40000000-0000-0000-0000-0000000000e3', '30000000-0000-0000-0000-000000000001',
             '00000000-0000-0000-0000-0000000000c1', '10000000-0000-0000-0000-000000000002',
             'Plan colado', 'S', 'O', 'O', 'R', current_date, current_date + 10) $$,
  '42501',
  null,
  'Plan con pais_id propio y Organizacion de otro pais es rechazado (el pais se hereda)'
);

select throws_ok(
  $$ insert into public.acciones (plan_id, pais_id, responsable_id, nombre, fecha_inicio, fecha_termino)
     values ('50000000-0000-0000-0000-0000000000e3', '00000000-0000-0000-0000-0000000000c1',
             '10000000-0000-0000-0000-000000000002', 'Accion colada', current_date, current_date + 5) $$,
  '42501',
  null,
  'Accion con pais_id propio y Plan de otro pais es rechazada'
);

select throws_ok(
  $$ update public.acciones set plan_id = '50000000-0000-0000-0000-0000000000e3'
     where id = '60000000-0000-0000-0000-0000000000c1' $$,
  '42501',
  null,
  'Mover una Accion propia a un Plan de otro pais es rechazado'
);

update public.acciones set pais_id = '00000000-0000-0000-0000-0000000000e3'
where id = '60000000-0000-0000-0000-0000000000c1';
select is(
  (select pais_id from public.acciones where id = '60000000-0000-0000-0000-0000000000c1'),
  '00000000-0000-0000-0000-0000000000c1'::uuid,
  'Cambiar pais_id a mano no traslada la Accion: el pais sigue siendo el del Plan'
);

-- El borrado es logico (eliminado_en); authenticated no tiene DELETE.
select throws_ok(
  $$ delete from public.acciones where id = '60000000-0000-0000-0000-0000000000c1' $$,
  '42501',
  null,
  'Ni en su propio pais puede borrar fisicamente una Accion'
);

-- ---------------------------------------------------------------------
-- Coordinador de Argentina: cobertura que empieza hoy
-- ---------------------------------------------------------------------
select set_config('request.jwt.claims', '{"sub":"10000000-0000-0000-0000-000000000003","role":"authenticated"}', true);

with c as (update public.acciones set nombre = 'AR en UY' where id = '60000000-0000-0000-0000-0000000000e3' returning 1)
select is((select count(*)::integer from c), 1, 'RF06: el primer dia de la cobertura (desde = hoy local) ya habilita escribir');

with c as (update public.acciones set nombre = 'AR en CL' where id = '60000000-0000-0000-0000-0000000000c1' returning 1)
select is((select count(*)::integer from c), 0, 'Sin cobertura sobre Chile no edita sus Acciones');

-- ---------------------------------------------------------------------
-- Coordinador de Uruguay: sin cobertura, solo su pais
-- ---------------------------------------------------------------------
select set_config('request.jwt.claims', '{"sub":"10000000-0000-0000-0000-000000000004","role":"authenticated"}', true);

with c as (update public.planes set nombre = 'UY propio' where id = '50000000-0000-0000-0000-0000000000e3' returning 1)
select is((select count(*)::integer from c), 1, 'Coordinador de Uruguay edita su Plan');

with c as (update public.planes set nombre = 'UY en CL' where id = '50000000-0000-0000-0000-0000000000c1' returning 1)
select is((select count(*)::integer from c), 0, 'Coordinador de Uruguay no edita un Plan de Chile');

-- ---------------------------------------------------------------------
-- Invitado (RNF3): no escribe en ningun pais
-- ---------------------------------------------------------------------
select set_config('request.jwt.claims', '{"sub":"10000000-0000-0000-0000-000000000005","role":"authenticated"}', true);

with c as (update public.acciones set nombre = 'Invitado' returning 1)
select is((select count(*)::integer from c), 0, 'Invitado no edita Acciones');

select throws_ok(
  $$ insert into public.acciones (plan_id, pais_id, responsable_id, nombre, fecha_inicio, fecha_termino)
     values ('50000000-0000-0000-0000-0000000000c1', '00000000-0000-0000-0000-0000000000c1',
             '10000000-0000-0000-0000-000000000002', 'Accion invitado', current_date, current_date + 5) $$,
  '42501',
  null,
  'Invitado no crea Acciones'
);

-- ---------------------------------------------------------------------
-- Estado final, leido sin RLS: confirma que los 0 de arriba no
-- escribieron nada por otra via.
-- ---------------------------------------------------------------------
reset role;

select is(
  (select nombre from public.acciones where id = '60000000-0000-0000-0000-0000000000c1'),
  'CL propio',
  'La Accion de Chile solo conserva cambios autorizados'
);

select is(
  (select nombre from public.planes where id = '50000000-0000-0000-0000-0000000000c1'),
  'Plan',
  'El Plan de Chile no fue alterado por otros paises'
);

select * from finish();
rollback;
