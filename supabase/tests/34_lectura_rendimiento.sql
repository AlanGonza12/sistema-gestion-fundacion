-- Regresión 0045: lectura multipaís y revocación del mismo JWT.
begin;
select plan(18);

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


set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"10000000-0000-0000-0000-000000000002","role":"authenticated"}', true);
select is((select count(*)::int from public.organizaciones), 3, 'Coordinador activo lee tres países: organizaciones');
select is((select count(*)::int from public.planes), 3, 'Coordinador activo lee tres países: planes');
select is((select count(*)::int from public.acciones), 3, 'Coordinador activo lee tres países: acciones');
reset role;

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"10000000-0000-0000-0000-000000000005","role":"authenticated"}', true);
select is((select count(*)::int from public.organizaciones), 3, 'Invitado activo lee: organizaciones');
select is((select count(*)::int from public.planes), 3, 'Invitado activo lee: planes');
select is((select count(*)::int from public.acciones), 3, 'Invitado activo lee: acciones');
reset role;
update public.perfiles set activo=false where id='10000000-0000-0000-0000-000000000002';

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"10000000-0000-0000-0000-000000000002","role":"authenticated"}', true);
select is((select count(*)::int from public.organizaciones), 0, 'Mismo JWT desactivado no lee: organizaciones');
select is((select count(*)::int from public.planes), 0, 'Mismo JWT desactivado no lee: planes');
select is((select count(*)::int from public.acciones), 0, 'Mismo JWT desactivado no lee: acciones');
reset role;

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"99999999-0000-0000-0000-000000000099","role":"authenticated"}', true);
select is((select count(*)::int from public.organizaciones), 0, 'Sin perfil no lee: organizaciones');
select is((select count(*)::int from public.planes), 0, 'Sin perfil no lee: planes');
select is((select count(*)::int from public.acciones), 0, 'Sin perfil no lee: acciones');
reset role;

set local role authenticated;
select set_config('request.jwt.claims', '{"role":"authenticated"}', true);
select is((select count(*)::int from public.organizaciones), 0, 'Sin identidad no lee: organizaciones');
select is((select count(*)::int from public.planes), 0, 'Sin identidad no lee: planes');
select is((select count(*)::int from public.acciones), 0, 'Sin identidad no lee: acciones');
reset role;
update public.perfiles set activo=true where id='10000000-0000-0000-0000-000000000002';

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"10000000-0000-0000-0000-000000000002","role":"authenticated"}', true);
select is((select count(*)::int from public.organizaciones), 3, 'Reactivación sin caché: organizaciones');
select is((select count(*)::int from public.planes), 3, 'Reactivación sin caché: planes');
select is((select count(*)::int from public.acciones), 3, 'Reactivación sin caché: acciones');
reset role;
select * from finish();
rollback;
