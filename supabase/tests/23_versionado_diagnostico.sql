-- =====================================================================
-- 23 · Versionado del diagnostico en la base (migracion 0033)
--
-- PROPIEDAD: Pareja 2 (Bastian Salas).
-- Requerimientos: RF27, RF76 · RNF38 · HU11.
--
-- Al guardar una version nueva, la anterior sigue consultable con su fecha
-- y su autor (pruebas del sprint 2). Se ejercita con sesion de Coordinador
-- sobre la tabla real.
-- =====================================================================
begin;
select plan(6);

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
   '00000000-0000-0000-0000-0000000000c1', 'Metropolitana', 'Santiago', 'Calle 1', 'comedor_solidario_merendero', 'Familias', 10, 'D');

-- Primera version, guardada hace una semana por el Coordinador de Chile.
insert into public.diagnosticos (id, organizacion_id, pais_id, espacio_fisico, mision, raciones, periodicidad,
  actualizado_por, actualizado_en)
values ('40000000-0000-0000-0000-000000000001', '30000000-0000-0000-0000-0000000000c1',
  '00000000-0000-0000-0000-0000000000c1', true, 'Mision original', 80, 'diaria',
  '10000000-0000-0000-0000-000000000002', now() - interval '7 days');

-- Cuenta las filas que un UPDATE afecta de verdad.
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

select set_config('request.jwt.claims', '{"sub":"10000000-0000-0000-0000-000000000002","role":"authenticated"}', true);
set local role authenticated;

update public.diagnosticos
   set mision = 'Mision nueva', actualizado_en = '2000-01-01'
 where id = '40000000-0000-0000-0000-000000000001';

select is(
  (select datos ->> 'mision' from public.diagnostico_versiones
    where diagnostico_id = '40000000-0000-0000-0000-000000000001'),
  'Mision original',
  'RF76: la version anterior queda en el historial con su contenido');

select is(
  (select creado_por from public.diagnostico_versiones
    where diagnostico_id = '40000000-0000-0000-0000-000000000001'),
  '10000000-0000-0000-0000-000000000002'::uuid,
  'RF76: la version anterior conserva a su autor');

select cmp_ok(
  (select creado_en from public.diagnostico_versiones
    where diagnostico_id = '40000000-0000-0000-0000-000000000001'),
  '<', now() - interval '6 days',
  'RF76: la version anterior conserva su fecha original, no la de hoy');

select cmp_ok(
  (select actualizado_en from public.diagnosticos where id = '40000000-0000-0000-0000-000000000001'),
  '>=', now() - interval '1 minute',
  'la fecha de actualizacion la fija la base: el valor enviado por el cliente se ignora');

-- Coordinador de Argentina: no edita el diagnostico chileno ni deja rastro.
select set_config('request.jwt.claims', '{"sub":"10000000-0000-0000-0000-000000000003","role":"authenticated"}', true);

select is(
  pg_temp.filas_afectadas($$ update public.diagnosticos set mision = 'Intrusa'
                             where id = '40000000-0000-0000-0000-000000000001' $$),
  0,
  'RNF38: el Coordinador de Argentina no modifica el diagnostico chileno');

select is(
  (select count(*)::int from public.diagnostico_versiones
    where diagnostico_id = '40000000-0000-0000-0000-000000000001'),
  1,
  'un UPDATE rechazado no agrega versiones al historial');

reset role;

select * from finish();
rollback;
