-- =====================================================================
-- 21 · Creación transaccional de Acta
-- =====================================================================

begin;

select plan(9);

truncate
  public.paises,
  public.perfiles,
  public.cobertura_temporal
cascade;

-- ---------------------------------------------------------------------
-- País
-- ---------------------------------------------------------------------

insert into public.paises (
  id,
  codigo,
  nombre,
  codigo_telefonico,
  zona_horaria
)
values (
  '00000000-0000-0000-0000-0000000000c1',
  'CL',
  'Chile',
  '+56',
  'America/Santiago'
);

-- ---------------------------------------------------------------------
-- Usuario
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
values (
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
);

insert into public.perfiles (
  id,
  rol,
  pais_id,
  nombre,
  correo,
  activo
)
values (
  '10000000-0000-0000-0000-000000000002',
  'coordinador',
  '00000000-0000-0000-0000-0000000000c1',
  'Coord Chile',
  'coord.cl@fge.test',
  true
);

-- ---------------------------------------------------------------------
-- Organización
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
values (
  '30000000-0000-0000-0000-000000000001',
  'Organización de prueba',
  'Representante',
  '{"numero":"1","tipo":"movil","titular":"organizacion"}'::jsonb,
  '{"posee":false}'::jsonb,
  '{"posee":false}'::jsonb,
  '00000000-0000-0000-0000-0000000000c1',
  'Metropolitana',
  'Santiago',
  'Dirección',
  'comedor_solidario_merendero',
  'Familias',
  10,
  'Descripción'
);

-- ---------------------------------------------------------------------
-- Dos Planes para comprobar relación Acción → Plan
-- ---------------------------------------------------------------------

insert into public.planes (
  id,
  organizacion_id,
  programa_id,
  pais_id,
  nombre,
  situacion,
  objetivo_general,
  objetivos_especificos,
  resultado_esperado,
  responsable_id,
  fecha_inicio,
  fecha_termino
)
values
  (
    '50000000-0000-0000-0000-000000000001',
    '30000000-0000-0000-0000-000000000001',
    (
      select id
      from public.programas
      order by nombre
      limit 1
    ),
    '00000000-0000-0000-0000-0000000000c1',
    'Plan principal',
    'Situación',
    'Objetivo',
    'Objetivos específicos',
    'Resultado',
    '10000000-0000-0000-0000-000000000002',
    current_date,
    current_date + 30
  ),
  (
    '50000000-0000-0000-0000-000000000002',
    '30000000-0000-0000-0000-000000000001',
    (
      select id
      from public.programas
      order by nombre
      limit 1
    ),
    '00000000-0000-0000-0000-0000000000c1',
    'Plan secundario',
    'Situación',
    'Objetivo',
    'Objetivos específicos',
    'Resultado',
    '10000000-0000-0000-0000-000000000002',
    current_date,
    current_date + 30
  );

insert into public.acciones (
  id,
  plan_id,
  pais_id,
  nombre,
  responsable_id,
  fecha_inicio,
  fecha_termino
)
values
  (
    '60000000-0000-0000-0000-000000000001',
    '50000000-0000-0000-0000-000000000001',
    '00000000-0000-0000-0000-0000000000c1',
    'Acción del Plan principal',
    '10000000-0000-0000-0000-000000000002',
    current_date,
    current_date + 10
  ),
  (
    '60000000-0000-0000-0000-000000000002',
    '50000000-0000-0000-0000-000000000002',
    '00000000-0000-0000-0000-0000000000c1',
    'Acción de otro Plan',
    '10000000-0000-0000-0000-000000000002',
    current_date,
    current_date + 10
  );

-- ---------------------------------------------------------------------
-- Sesión Coordinador Chile
-- ---------------------------------------------------------------------

select set_config(
  'request.jwt.claims',
  '{"sub":"10000000-0000-0000-0000-000000000002","role":"authenticated"}',
  true
);

set local role authenticated;

-- 1. Crea Acta completa
select lives_ok(
  $$
    select *
    from public.crear_acta_completa(
      '50000000-0000-0000-0000-000000000001',
      '60000000-0000-0000-0000-000000000001',
      public.fecha_local_pais(
        '00000000-0000-0000-0000-0000000000c1'
      ),
      'Reunión de seguimiento',
      'Notas de la reunión',
      array[
        '10000000-0000-0000-0000-000000000002'::uuid
      ],
      array[
        'Presidenta de la organización'
      ],
      jsonb_build_array(
        jsonb_build_object(
          'accion_id',
          '60000000-0000-0000-0000-000000000001',
          'descripcion',
          'Enviar documentación pendiente',
          'responsable',
          'Coord Chile',
          'contacto',
          'coord.cl@fge.test',
          'fecha_limite',
          (
            public.fecha_local_pais(
              '00000000-0000-0000-0000-0000000000c1'
            ) + 5
          )::text,
          'estado',
          'pendiente'
        )
      )
    )
  $$,
  'Se crea el Acta completa'
);

-- 2. Acta persistida
select is(
  (
    select count(*)::integer
    from public.actas
    where objetivo = 'Reunión de seguimiento'
  ),
  1,
  'El Acta quedó persistida'
);

-- 3. Dos asistentes
select is(
  (
    select count(*)::integer
    from public.acta_asistentes aa
    join public.actas a
      on a.id = aa.acta_id
    where a.objetivo = 'Reunión de seguimiento'
  ),
  2,
  'Los asistentes internos y externos quedaron vinculados'
);

-- 4. Compromiso persistido
select is(
  (
    select count(*)::integer
    from public.compromisos c
    join public.actas a
      on a.id = c.acta_id
    where a.objetivo = 'Reunión de seguimiento'
  ),
  1,
  'El Compromiso quedó vinculado al Acta'
);

-- 5. Fecha futura rechazada
select throws_ok(
  $$
    select *
    from public.crear_acta_completa(
      '50000000-0000-0000-0000-000000000001',
      null,
      '2099-12-31',
      'Acta futura inválida',
      null,
      array[
        '10000000-0000-0000-0000-000000000002'::uuid
      ],
      '{}'::text[],
      '[]'::jsonb
    )
  $$,
  '23514',
  null,
  'La fecha futura se rechaza también en la base'
);

-- 6. Acción de otro Plan rechazada
select throws_ok(
  $$
    select *
    from public.crear_acta_completa(
      '50000000-0000-0000-0000-000000000001',
      '60000000-0000-0000-0000-000000000002',
      public.fecha_local_pais(
        '00000000-0000-0000-0000-0000000000c1'
      ),
      'Acta con Acción incorrecta',
      null,
      array[
        '10000000-0000-0000-0000-000000000002'::uuid
      ],
      '{}'::text[],
      '[]'::jsonb
    )
  $$,
  '23503',
  null,
  'No permite asociar una Acción de otro Plan'
);

-- 7. Sin asistentes se rechaza
select throws_ok(
  $$
    select *
    from public.crear_acta_completa(
      '50000000-0000-0000-0000-000000000001',
      null,
      public.fecha_local_pais(
        '00000000-0000-0000-0000-0000000000c1'
      ),
      'Acta sin asistentes',
      null,
      '{}'::uuid[],
      '{}'::text[],
      '[]'::jsonb
    )
  $$,
  '23514',
  null,
  'El Acta exige al menos un asistente'
);

-- 8. Un compromiso inválido hace fallar la operación
select throws_ok(
  $$
    select *
    from public.crear_acta_completa(
      '50000000-0000-0000-0000-000000000001',
      null,
      public.fecha_local_pais(
        '00000000-0000-0000-0000-0000000000c1'
      ),
      'Debe revertirse',
      null,
      array[
        '10000000-0000-0000-0000-000000000002'::uuid
      ],
      '{}'::text[],
      jsonb_build_array(
        jsonb_build_object(
          'descripcion',
          'x',
          'responsable',
          'Coord Chile',
          'contacto',
          'coord.cl@fge.test',
          'fecha_limite',
          (
            public.fecha_local_pais(
              '00000000-0000-0000-0000-0000000000c1'
            ) + 5
          )::text
        )
      )
    )
  $$,
  '23514',
  null,
  'Un Compromiso inválido hace fallar la creación completa'
);

-- 9. No quedó Acta parcial
select is(
  (
    select count(*)::integer
    from public.actas
    where objetivo = 'Debe revertirse'
  ),
  0,
  'La operación fallida no deja un Acta parcial'
);

select * from finish();

rollback;