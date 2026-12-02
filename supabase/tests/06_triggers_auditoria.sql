-- =====================================================================
-- 06 · El trigger de auditoria esta instalado sobre las tablas reales
--
-- PROPIEDAD: Pareja 2 (Bastian Salas).
-- Requerimientos: RF64, RF66, RF96, RF97 · HU05.
--
-- La prueba 04 valida la funcion sobre una tabla temporal. Esta valida lo
-- que exige el Gate 0: que las operaciones de RF64 sobre perfiles, paises
-- y cobertura_temporal quedan registradas con usuario, rol, pais, IP y
-- registro afectado, y que extender y revocar una cobertura (RF66) dejan
-- rastro.
-- =====================================================================
begin;
select plan(12);

truncate public.paises, public.perfiles, public.cobertura_temporal cascade;

-- La auditoria tambien: el seed y `npm run seed:auth` dejan registros de
-- paises y perfiles que harian ambiguas las comprobaciones de abajo.
truncate public.auditoria;

insert into public.paises (id, codigo, nombre, codigo_telefonico, zona_horaria) values
  ('00000000-0000-0000-0000-0000000000c1', 'CL', 'Chile',     '+56', 'America/Santiago'),
  ('00000000-0000-0000-0000-0000000000a2', 'AR', 'Argentina', '+54', 'America/Argentina/Buenos_Aires');

insert into auth.users (id, instance_id, aud, role, email, encrypted_password,
                        email_confirmed_at, created_at, updated_at,
                        raw_app_meta_data, raw_user_meta_data) values
  ('10000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'admin@fge.test',    '', now(), now(), now(), '{}', '{}'),
  ('10000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'coord.cl@fge.test', '', now(), now(), now(), '{}', '{}');

insert into public.perfiles (id, rol, pais_id, nombre, correo) values
  ('10000000-0000-0000-0000-000000000001', 'administrador', null,                                   'Admin',       'admin@fge.test'),
  ('10000000-0000-0000-0000-000000000002', 'coordinador',   '00000000-0000-0000-0000-0000000000c1', 'Coord Chile', 'coord.cl@fge.test');

-- Lo anterior lo hizo el sistema (sin sesion). Desde aqui actua el
-- Administrador con una IP de origen, como llegaria desde PostgREST.
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"10000000-0000-0000-0000-000000000001","role":"authenticated"}', true);
select set_config('request.headers', '{"x-forwarded-for":"200.1.2.3, 10.0.0.1"}', true);

-- 1. Otorgamiento de cobertura (RF64, RF66).
insert into public.cobertura_temporal (id, coordinador_id, pais_id, motivo, desde, hasta, otorgada_por) values
  ('20000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-0000000000a2', 'Licencia titular',
     public.fecha_local_pais('00000000-0000-0000-0000-0000000000a2'),
     public.fecha_local_pais('00000000-0000-0000-0000-0000000000a2') + 5,
     '10000000-0000-0000-0000-000000000001');

select is(
  (select count(*)::int from public.auditoria where tabla = 'cobertura_temporal' and operacion = 'INSERT'
     and registro_id = '20000000-0000-0000-0000-000000000001'),
  1, 'RF64: el otorgamiento de una cobertura queda auditado');

select is(
  (select usuario_id from public.auditoria where tabla = 'cobertura_temporal' and operacion = 'INSERT'),
  '10000000-0000-0000-0000-000000000001'::uuid, 'RF64: registra el usuario responsable');

select is(
  (select rol::text from public.auditoria where tabla = 'cobertura_temporal' and operacion = 'INSERT'),
  'administrador', 'RF64: registra el rol del responsable');

select is(
  (select pais_id from public.auditoria where tabla = 'cobertura_temporal' and operacion = 'INSERT'),
  '00000000-0000-0000-0000-0000000000a2'::uuid, 'RF64: registra el pais del registro afectado');

select is(
  (select ip from public.auditoria where tabla = 'cobertura_temporal' and operacion = 'INSERT'),
  '200.1.2.3'::inet, 'RF64: registra la IP de origen (primer valor de x-forwarded-for)');

select ok(
  (select creado_en from public.auditoria where tabla = 'cobertura_temporal' and operacion = 'INSERT')
    between now() - interval '1 minute' and now(),
  'RF64: registra fecha y hora con zona');

-- 2. Extension: conserva la fecha anterior y queda auditada (RF66).
update public.cobertura_temporal
   set hasta_anterior = hasta, hasta = hasta + 10
 where id = '20000000-0000-0000-0000-000000000001';

select is(
  (select (datos_nuevos->>'hasta_anterior')::date from public.auditoria
    where tabla = 'cobertura_temporal' and operacion = 'UPDATE'
      and datos_anteriores->>'hasta_anterior' is null),
  public.fecha_local_pais('00000000-0000-0000-0000-0000000000a2') + 5,
  'RF66: la extension queda auditada con la fecha de termino anterior');

-- 3. Revocacion anticipada auditada (RF66).
update public.cobertura_temporal
   set revocada_en = now()
 where id = '20000000-0000-0000-0000-000000000001';

select is(
  (select count(*)::int from public.auditoria
    where tabla = 'cobertura_temporal' and operacion = 'UPDATE'
      and datos_anteriores->>'revocada_en' is null
      and datos_nuevos->>'revocada_en' is not null),
  1, 'RF66: la revocacion anticipada queda auditada');

-- 4. Cuentas: desactivacion de un Coordinador (RF64).
update public.perfiles set activo = false where id = '10000000-0000-0000-0000-000000000002';

select is(
  (select count(*)::int from public.auditoria
    where tabla = 'perfiles' and operacion = 'UPDATE'
      and registro_id = '10000000-0000-0000-0000-000000000002'
      and (datos_nuevos->>'activo')::boolean = false),
  1, 'RF64: la desactivacion de una cuenta queda auditada');

-- 5. Paises: creacion y modificacion (RF64).
insert into public.paises (id, codigo, nombre, codigo_telefonico, zona_horaria) values
  ('00000000-0000-0000-0000-0000000000e3', 'UY', 'Uruguay', '+598', 'America/Montevideo');
update public.paises set nombre = 'Uruguay (ROU)' where id = '00000000-0000-0000-0000-0000000000e3';

select is(
  (select count(*)::int from public.auditoria
    where tabla = 'paises' and registro_id = '00000000-0000-0000-0000-0000000000e3'),
  2, 'RF64: creacion y modificacion de un pais quedan auditadas');

-- 6. IP invalida no aborta la operacion auditada: se registra NULL.
select set_config('request.headers', '{"x-forwarded-for":"no-es-una-ip"}', true);
update public.paises set nombre = 'Uruguay' where id = '00000000-0000-0000-0000-0000000000e3';

select is(
  (select ip from public.auditoria where tabla = 'paises' and operacion = 'UPDATE'
    and datos_nuevos->>'nombre' = 'Uruguay'),
  null::inet, 'RF64: una IP no valida se registra como NULL sin bloquear la escritura');

-- 7. RF97: leer no genera registros.
reset role;
select is(
  (select count(*)::int from public.auditoria where operacion not in ('INSERT','UPDATE','DELETE')),
  0, 'RF97: las consultas de listados no se registran');

select * from finish();
rollback;
