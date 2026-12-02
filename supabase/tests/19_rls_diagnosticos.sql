-- =====================================================================
-- 19 · RLS Diagnosticos (0027, historial cerrado en 0033)
-- =====================================================================

begin;

select plan(7);

truncate
  public.paises,
  public.perfiles,
  public.organizaciones,
  public.diagnosticos
cascade;

-- ---------------------------------------------------------------------
-- Países
-- ---------------------------------------------------------------------

insert into public.paises (
  id,
  codigo,
  nombre,
  codigo_telefonico,
  zona_horaria
)
values
  (
    '00000000-0000-0000-0000-0000000000c1',
    'CL',
    'Chile',
    '+56',
    'America/Santiago'
  ),
  (
    '00000000-0000-0000-0000-0000000000a2',
    'AR',
    'Argentina',
    '+54',
    'America/Argentina/Buenos_Aires'
  );

-- ---------------------------------------------------------------------
-- Usuarios Auth
-- ---------------------------------------------------------------------

insert into auth.users (
  id,
  instance_id,
  aud,
  role,
  email,
  encrypted_password,
  email_confirmed_at,
  created_at,
  updated_at,
  raw_app_meta_data,
  raw_user_meta_data
)
values
  (
    '10000000-0000-0000-0000-000000000002',
    '00000000-0000-0000-0000-000000000000',
    'authenticated',
    'authenticated',
    'coord.cl@fge.test',
    '',
    now(),
    now(),
    now(),
    '{}',
    '{}'
  ),
  (
    '10000000-0000-0000-0000-000000000003',
    '00000000-0000-0000-0000-000000000000',
    'authenticated',
    'authenticated',
    'coord.ar@fge.test',
    '',
    now(),
    now(),
    now(),
    '{}',
    '{}'
  );

-- ---------------------------------------------------------------------
-- Perfiles
-- ---------------------------------------------------------------------

insert into public.perfiles (
  id,
  rol,
  pais_id,
  nombre,
  correo
)
values
  (
    '10000000-0000-0000-0000-000000000002',
    'coordinador',
    '00000000-0000-0000-0000-0000000000c1',
    'Coord Chile',
    'coord.cl@fge.test'
  ),
  (
    '10000000-0000-0000-0000-000000000003',
    'coordinador',
    '00000000-0000-0000-0000-0000000000a2',
    'Coord Argentina',
    'coord.ar@fge.test'
  );

-- ---------------------------------------------------------------------
-- Organizaciones
-- ---------------------------------------------------------------------

insert into public.organizaciones (
  id,
  nombre,
  representante,
  telefono,
  correo,
  redes_sociales,
  pais_id,
  region,
  comuna,
  direccion,
  tipo,
  publico_objetivo,
  beneficiarios_atendidos,
  descripcion
)
values
  (
    '30000000-0000-0000-0000-000000000001',
    'Org Chile',
    'R',
    '{"numero":"1","tipo":"movil","titular":"organizacion"}'::jsonb,
    '{"posee":false}'::jsonb,
    '{"posee":false}'::jsonb,
    '00000000-0000-0000-0000-0000000000c1',
    'RM',
    'Santiago',
    'Dir 1',
    'comedor_solidario_merendero',
    'Familias',
    10,
    'Desc'
  ),
  (
    '30000000-0000-0000-0000-000000000002',
    'Org AR',
    'R',
    '{"numero":"1","tipo":"movil","titular":"organizacion"}'::jsonb,
    '{"posee":false}'::jsonb,
    '{"posee":false}'::jsonb,
    '00000000-0000-0000-0000-0000000000a2',
    'BA',
    'BA',
    'Dir 2',
    'comedor_solidario_merendero',
    'Familias',
    10,
    'Desc'
  );

-- ---------------------------------------------------------------------
-- Datos iniciales como postgres
-- ---------------------------------------------------------------------

set local role postgres;

insert into public.diagnosticos (
  id,
  organizacion_id,
  pais_id,
  espacio_fisico,
  periodicidad
)
values
  (
    '40000000-0000-0000-0000-000000000001',
    '30000000-0000-0000-0000-000000000001',
    '00000000-0000-0000-0000-0000000000c1',
    true,
    'mensual'
  ),
  (
    '40000000-0000-0000-0000-000000000002',
    '30000000-0000-0000-0000-000000000002',
    '00000000-0000-0000-0000-0000000000a2',
    true,
    'mensual'
  );

insert into public.diagnostico_versiones (
  diagnostico_id,
  datos,
  creado_por
)
values
  (
    '40000000-0000-0000-0000-000000000001',
    '{"espacio_fisico":true,"raciones":100,"periodicidad":"mensual"}'::jsonb,
    '10000000-0000-0000-0000-000000000002'
  ),
  (
    '40000000-0000-0000-0000-000000000002',
    '{"espacio_fisico":true,"raciones":100,"periodicidad":"mensual"}'::jsonb,
    '10000000-0000-0000-0000-000000000003'
  );

-- ---------------------------------------------------------------------
-- Sesión como Coordinador Chile
-- ---------------------------------------------------------------------

select set_config(
  'request.jwt.claims',
  '{"sub":"10000000-0000-0000-0000-000000000002","role":"authenticated"}',
  true
);

set local role authenticated;

-- 1. Lectura multipaís:
-- un Coordinador activo puede consultar diagnósticos de todos los países.
select results_eq(
  $$
    select id
    from public.diagnosticos
    order by id
  $$,
  $$
    values
      ('40000000-0000-0000-0000-000000000001'::uuid),
      ('40000000-0000-0000-0000-000000000002'::uuid)
  $$,
  'Coord Chile puede consultar diagnosticos de Chile y Argentina'
);

-- 2. La lectura del historial de diagnósticos también es multipaís.
select results_eq(
  $$
    select diagnostico_id
    from public.diagnostico_versiones
    order by diagnostico_id
  $$,
  $$
    values
      ('40000000-0000-0000-0000-000000000001'::uuid),
      ('40000000-0000-0000-0000-000000000002'::uuid)
  $$,
  'Coord Chile puede consultar versiones de diagnosticos de Chile y Argentina'
);

-- 3. Puede actualizar diagnóstico de Chile
select lives_ok(
  $$
    update public.diagnosticos
    set periodicidad = 'semanal'
    where id = '40000000-0000-0000-0000-000000000001'
  $$,
  'Coord Chile puede actualizar diagnosticos de Chile'
);

-- 4. No puede insertar diagnóstico para Argentina
select throws_ok(
  $$
    insert into public.diagnosticos (
      id,
      organizacion_id,
      pais_id,
      espacio_fisico,
      periodicidad
    )
    values (
      '40000000-0000-0000-0000-000000000003',
      '30000000-0000-0000-0000-000000000002',
      '00000000-0000-0000-0000-0000000000a2',
      true,
      'mensual'
    )
  $$,
  'new row violates row-level security policy for table "diagnosticos"',
  'Coord Chile NO puede insertar diagnosticos para Argentina'
);

-- 5. El historial no se escribe a mano (0033): lo escribe el trigger.
select throws_ok(
  $$
    insert into public.diagnostico_versiones (
      diagnostico_id,
      datos,
      creado_por
    )
    values (
      '40000000-0000-0000-0000-000000000001',
      '{"espacio_fisico":true,"raciones":150,"periodicidad":"semanal"}'::jsonb,
      '10000000-0000-0000-0000-000000000002'
    )
  $$,
  '42501',
  'permission denied for table diagnostico_versiones',
  'Coord Chile NO puede fabricar versiones del historial'
);

-- 6. La actualizacion de la prueba 3 dejo su version anterior (RF76).
select is(
  (
    select count(*)::int
    from public.diagnostico_versiones
    where diagnostico_id = '40000000-0000-0000-0000-000000000001'
  ),
  2,
  'Actualizar el diagnostico de Chile agrega la version anterior al historial'
);

-- 7. Delete está denegado
select throws_ok(
  $$
    delete from public.diagnosticos
    where id = '40000000-0000-0000-0000-000000000001'
  $$,
  '42501',
  'permission denied for table diagnosticos',
  'Delete denegado en diagnosticos'
);

select * from finish();

rollback;