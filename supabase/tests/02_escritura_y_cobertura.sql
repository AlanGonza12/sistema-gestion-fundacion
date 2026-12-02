-- =====================================================================
-- 02 · Aislamiento por pais en escritura y cobertura temporal
--
-- PROPIEDAD: Pareja 2 (Bastian Salas).
-- Requerimientos: RF05a, RF05b, RF06, RF07, RF66, RF67, RNF3, RNF38,
--                 RNF44 · HU04.
--
-- Aqui vive el aislamiento por pais. Casos del Gate 0:
--   - Coordinador de Chile escribe en Chile y NO en Argentina.
--   - Con cobertura vigente sobre Argentina, escribe.
--   - Con cobertura vencida, vuelve a no escribir. Con una futura tampoco.
--   - Extendida (nuevo `hasta`) vuelve a escribir; revocada deja de hacerlo.
--   - Invitado no escribe en ningun pais.
--
-- Las fechas de las coberturas se calculan con fecha_local_pais() para
-- que la prueba no dependa de la zona horaria de la maquina que la corre.
-- =====================================================================
begin;
select plan(17);

-- ---------------------------------------------------------------------
-- Datos de prueba. UUID fijos para que los mensajes de fallo se lean.
--
-- Las pruebas no dependen del seed: se vacian las tablas de acceso al
-- inicio. Todo ocurre dentro de la transaccion, que termina en rollback.
-- ---------------------------------------------------------------------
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
  ('10000000-0000-0000-0000-000000000004', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'invitado@ext.test', '', now(), now(), now(), '{}', '{}'),
  ('10000000-0000-0000-0000-000000000005', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'inactivo@fge.test', '', now(), now(), now(), '{}', '{}');

insert into public.perfiles (id, rol, pais_id, nombre, correo, activo) values
  ('10000000-0000-0000-0000-000000000001', 'administrador', null,                                   'Admin',           'admin@fge.test',    true),
  ('10000000-0000-0000-0000-000000000002', 'coordinador',   '00000000-0000-0000-0000-0000000000c1', 'Coord Chile',     'coord.cl@fge.test', true),
  ('10000000-0000-0000-0000-000000000003', 'coordinador',   '00000000-0000-0000-0000-0000000000a2', 'Coord Argentina', 'coord.ar@fge.test', true),
  ('10000000-0000-0000-0000-000000000004', 'invitado',      null,                                   'Invitado',        'invitado@ext.test', true),
  ('10000000-0000-0000-0000-000000000005', 'coordinador',   '00000000-0000-0000-0000-0000000000c1', 'Inactivo',        'inactivo@fge.test', false);

-- Coberturas del Coordinador de Chile, otorgadas por el Administrador.
--   AR: vigente hoy (desde ayer hasta manana, en fecha local de Argentina)
--   UY: vencida ayer (se extendera mas adelante en la prueba)
-- Cobertura del Coordinador de Argentina:
--   CL: futura (empieza manana)
insert into public.cobertura_temporal (id, coordinador_id, pais_id, motivo, desde, hasta, otorgada_por) values
  ('20000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-0000000000a2', 'Vacaciones titular',
     public.fecha_local_pais('00000000-0000-0000-0000-0000000000a2') - 1,
     public.fecha_local_pais('00000000-0000-0000-0000-0000000000a2') + 1,
     '10000000-0000-0000-0000-000000000001'),
  ('20000000-0000-0000-0000-000000000002', '10000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-0000000000e3', 'Licencia titular',
     public.fecha_local_pais('00000000-0000-0000-0000-0000000000e3') - 10,
     public.fecha_local_pais('00000000-0000-0000-0000-0000000000e3') - 1,
     '10000000-0000-0000-0000-000000000001'),
  ('20000000-0000-0000-0000-000000000003', '10000000-0000-0000-0000-000000000003', '00000000-0000-0000-0000-0000000000c1', 'Cobertura programada',
     public.fecha_local_pais('00000000-0000-0000-0000-0000000000c1') + 1,
     public.fecha_local_pais('00000000-0000-0000-0000-0000000000c1') + 5,
     '10000000-0000-0000-0000-000000000001');

-- ---------------------------------------------------------------------
-- Restricciones del contrato (0001)
-- ---------------------------------------------------------------------
select throws_ok(
  $$ insert into public.cobertura_temporal (coordinador_id, pais_id, motivo, desde, hasta, otorgada_por)
     values ('10000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-0000000000a2', 'x',
             '2026-10-10', '2026-10-01', '10000000-0000-0000-0000-000000000001') $$,
  '23514',
  null,
  'RF06: la fecha de termino no puede ser anterior a la de inicio'
);

select throws_ok(
  $$ update public.cobertura_temporal
     set hasta_anterior = hasta, hasta = hasta - 3
     where id = '20000000-0000-0000-0000-000000000001' $$,
  '23514',
  null,
  'RF66: una extension solo mueve la fecha de termino hacia adelante'
);

-- ---------------------------------------------------------------------
-- Administrador: escribe en todo (RF05a)
-- ---------------------------------------------------------------------
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"10000000-0000-0000-0000-000000000001","role":"authenticated"}', true);

select is(public.puede_escribir_pais('00000000-0000-0000-0000-0000000000c1'), true, 'Administrador escribe en Chile');
select is(public.puede_escribir_pais('00000000-0000-0000-0000-0000000000a2'), true, 'Administrador escribe en Argentina');
select is(public.puede_escribir_pais('00000000-0000-0000-0000-0000000000e3'), true, 'Administrador escribe en Uruguay');

-- ---------------------------------------------------------------------
-- Coordinador de Chile (RF05b, RNF38)
-- ---------------------------------------------------------------------
select set_config('request.jwt.claims', '{"sub":"10000000-0000-0000-0000-000000000002","role":"authenticated"}', true);

select is(public.puede_escribir_pais('00000000-0000-0000-0000-0000000000c1'), true,  'Coordinador de Chile escribe en Chile');
select is(public.puede_escribir_pais('00000000-0000-0000-0000-0000000000a2'), true,  'con cobertura VIGENTE escribe en Argentina');
select is(public.puede_escribir_pais('00000000-0000-0000-0000-0000000000e3'), false, 'con cobertura VENCIDA no escribe en Uruguay');

select is(public.tiene_cobertura_vigente('00000000-0000-0000-0000-0000000000a2'), true,  'la cobertura sobre Argentina esta vigente');
select is(public.tiene_cobertura_vigente('00000000-0000-0000-0000-0000000000e3'), false, 'la cobertura sobre Uruguay esta vencida');

-- Extension (RF66): el Administrador mueve `hasta` de la cobertura vigente
-- sobre Argentina, conservando el valor previo.
reset role;
update public.cobertura_temporal
   set hasta_anterior = hasta,
       hasta = public.fecha_local_pais('00000000-0000-0000-0000-0000000000a2') + 7
 where id = '20000000-0000-0000-0000-000000000001';

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"10000000-0000-0000-0000-000000000002","role":"authenticated"}', true);

select is(public.puede_escribir_pais('00000000-0000-0000-0000-0000000000a2'), true, 'RF66: cobertura vigente EXTENDIDA sigue permitiendo escribir');

select is(
  (select hasta_anterior from public.cobertura_temporal where id = '20000000-0000-0000-0000-000000000001'),
  public.fecha_local_pais('00000000-0000-0000-0000-0000000000a2') + 1,
  'RF66: la fecha de termino anterior queda conservada'
);

-- Revocacion anticipada (RF66): la vigente sobre Argentina deja de servir de inmediato.
reset role;
update public.cobertura_temporal
   set revocada_en = now()
 where id = '20000000-0000-0000-0000-000000000001';

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"10000000-0000-0000-0000-000000000002","role":"authenticated"}', true);

select is(public.puede_escribir_pais('00000000-0000-0000-0000-0000000000a2'), false, 'RF66: cobertura REVOCADA deja de permitir escribir de inmediato');

-- ---------------------------------------------------------------------
-- Coordinador de Argentina: cobertura FUTURA sobre Chile no vale aun
-- ---------------------------------------------------------------------
select set_config('request.jwt.claims', '{"sub":"10000000-0000-0000-0000-000000000003","role":"authenticated"}', true);

select is(public.puede_escribir_pais('00000000-0000-0000-0000-0000000000a2'), true,  'Coordinador de Argentina escribe en Argentina');
select is(public.puede_escribir_pais('00000000-0000-0000-0000-0000000000c1'), false, 'cobertura FUTURA no habilita escritura hoy');

-- ---------------------------------------------------------------------
-- Invitado (RNF3) y cuenta desactivada (RF03)
-- ---------------------------------------------------------------------
select set_config('request.jwt.claims', '{"sub":"10000000-0000-0000-0000-000000000004","role":"authenticated"}', true);
select is(public.puede_escribir_pais('00000000-0000-0000-0000-0000000000c1'), false, 'Invitado no escribe en ningun pais');

select set_config('request.jwt.claims', '{"sub":"10000000-0000-0000-0000-000000000005","role":"authenticated"}', true);
select is(public.puede_escribir_pais('00000000-0000-0000-0000-0000000000c1'), false, 'cuenta desactivada no escribe ni en su propio pais');

select * from finish();
rollback;
