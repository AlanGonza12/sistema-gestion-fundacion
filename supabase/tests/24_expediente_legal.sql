-- =====================================================================
-- 24 · Expediente legal de Organizaciones (antes 18: colisionaba con 18_concurrencia_y_actas)
--
-- PROPIEDAD: Pareja 1.
-- Requerimientos: RF29, RF30, RF31, RF32, RF77 · HU12.
--
-- Valida:
-- - configuración privada del bucket legal;
-- - coherencia entre estado y archivo;
-- - lectura exclusiva para Coordinador / Administrador;
-- - bloqueo del Invitado;
-- - auditoría automática de descargas.
-- =====================================================================

begin;

select plan(15);

-- ---------------------------------------------------------------------
-- Fixture base
-- ---------------------------------------------------------------------

-- Reutilizamos una Organización real cargada por el seed.
create temporary table fixture_legal as
select
  id as organizacion_id,
  pais_id
from public.organizaciones
order by id
limit 1;

-- Reutilizamos también el único Administrador existente.
-- El proyecto exige una sola cuenta Administrador.
create temporary table fixture_admin as
select
  id as admin_id
from public.perfiles
where rol = 'administrador'
limit 1;

-- Limpiamos únicamente el expediente de la Organización usada por este test.
delete from public.documentos_legales
where expediente_id in (
  select id
  from public.expedientes_legales
  where organizacion_id = (
    select organizacion_id
    from fixture_legal
  )
);

delete from public.expedientes_legales
where organizacion_id = (
  select organizacion_id
  from fixture_legal
);

-- ---------------------------------------------------------------------
-- Usuarios exclusivos del test
-- ---------------------------------------------------------------------

-- No creamos otro Administrador.
-- Solo agregamos Coordinador e Invitado controlados por este test.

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
    '18000000-0000-0000-0000-000000000002',
    '00000000-0000-0000-0000-000000000000',
    'authenticated',
    'authenticated',
    'legal.coord@fge.test',
    '',
    now(),
    now(),
    now(),
    '{}',
    '{}'
  ),
  (
    '18000000-0000-0000-0000-000000000003',
    '00000000-0000-0000-0000-000000000000',
    'authenticated',
    'authenticated',
    'legal.invitado@fge.test',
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
  correo
)
values
  (
    '18000000-0000-0000-0000-000000000002',
    'coordinador',
    (select pais_id from fixture_legal),
    'Coordinador Legal',
    'legal.coord@fge.test'
  ),
  (
    '18000000-0000-0000-0000-000000000003',
    'invitado',
    null,
    'Invitado Legal',
    'legal.invitado@fge.test'
  );

-- ---------------------------------------------------------------------
-- Expediente
-- ---------------------------------------------------------------------

insert into public.expedientes_legales (
  id,
  organizacion_id,
  pais_id,
  personalidad_juridica,
  tipo_personalidad,
  numero_registro,
  fecha_constitucion,
  vigencia_directiva
)
select
  '18000000-0000-0000-0000-000000000100',
  organizacion_id,
  pais_id,
  'si',
  'Fundación',
  '12345678-9',
  date '2020-01-10',
  date '2027-01-10'
from fixture_legal;

-- ---------------------------------------------------------------------
-- Los tres documentos definidos en HU12
-- ---------------------------------------------------------------------

insert into public.documentos_legales (
  id,
  expediente_id,
  tipo,
  estado,
  ruta_storage
)
values
  (
    '18000000-0000-0000-0000-000000000201',
    '18000000-0000-0000-0000-000000000100',
    'identidad_representante',
    'cargado',
    'fixture/identidad-representante.pdf'
  ),
  (
    '18000000-0000-0000-0000-000000000202',
    '18000000-0000-0000-0000-000000000100',
    'identificacion_legal',
    'pendiente',
    null
  ),
  (
    '18000000-0000-0000-0000-000000000203',
    '18000000-0000-0000-0000-000000000100',
    'estatutos',
    'no_aplica',
    null
  );

-- Los INSERT anteriores pueden generar auditoría por los triggers normales.
-- La comprobación específica de RF77 empieza desde cero.
truncate public.auditoria;

-- =====================================================================
-- 1–3 · Storage legal
-- =====================================================================

select is(
  (
    select public
    from storage.buckets
    where id = 'legal'
  ),
  false,
  'RF30: el bucket legal debe ser privado'
);

select is(
  (
    select file_size_limit::bigint
    from storage.buckets
    where id = 'legal'
  ),
  10485760::bigint,
  'RF30: el bucket legal limita cada archivo a 10 MB'
);

select is(
  (
    select allowed_mime_types
    from storage.buckets
    where id = 'legal'
  ),
  array['application/pdf']::text[],
  'RF30: el bucket legal acepta exclusivamente application/pdf'
);

-- =====================================================================
-- 4–5 · RF31 / RF32
-- Coherencia estado ↔ archivo
-- =====================================================================

select throws_ok(
  $$
    update public.documentos_legales
       set estado = 'cargado',
           ruta_storage = null
     where id = '18000000-0000-0000-0000-000000000202'
  $$,
  '23514',
  null,
  'RF32: Cargado sin archivo asociado debe ser rechazado'
);

select throws_ok(
  $$
    update public.documentos_legales
       set estado = 'pendiente',
           ruta_storage = 'fixture/archivo-que-no-corresponde.pdf'
     where id = '18000000-0000-0000-0000-000000000202'
  $$,
  '23514',
  null,
  'RF32: Pendiente no puede conservar una ruta de archivo'
);

-- =====================================================================
-- 6–7 · Coordinador
-- =====================================================================

set local role authenticated;

select set_config(
  'request.jwt.claims',
  '{"sub":"18000000-0000-0000-0000-000000000002","role":"authenticated"}',
  true
);

select set_config(
  'request.headers',
  '{"x-forwarded-for":"200.10.20.30, 10.0.0.1"}',
  true
);

select is(
  (
    select count(*)::int
    from public.expedientes_legales
    where id =
      '18000000-0000-0000-0000-000000000100'
  ),
  1,
  'HU12: un Coordinador puede consultar el expediente legal'
);

select is(
  (
    select count(*)::int
    from public.documentos_legales
    where expediente_id =
      '18000000-0000-0000-0000-000000000100'
  ),
  3,
  'HU12: un Coordinador puede consultar los tres documentos legales'
);

-- =====================================================================
-- 8 · RF77
-- Preparación de descarga
-- =====================================================================

select is(
  (
    select ruta_storage
    from public.preparar_descarga_documento_legal(
      '18000000-0000-0000-0000-000000000201'
    )
  ),
  'fixture/identidad-representante.pdf',
  'RF77: el Coordinador autorizado puede preparar la descarga'
);

-- El Coordinador no debe consultar directamente auditoría.
-- Regresamos al rol del test para comprobar el registro.
reset role;

-- =====================================================================
-- 9–11 · RF77
-- Auditoría de descarga
-- =====================================================================

select is(
  (
    select count(*)::int
    from public.auditoria
    where operacion = 'descarga'
      and tabla = 'documentos_legales'
      and registro_id =
        '18000000-0000-0000-0000-000000000201'
  ),
  1,
  'RF77: cada descarga del documento legal genera un registro de auditoría'
);

select is(
  (
    select usuario_id
    from public.auditoria
    where operacion = 'descarga'
      and tabla = 'documentos_legales'
      and registro_id =
        '18000000-0000-0000-0000-000000000201'
  ),
  '18000000-0000-0000-0000-000000000002'::uuid,
  'RF77: la auditoría identifica al usuario que descargó el documento'
);

select is(
  (
    select rol::text
    from public.auditoria
    where operacion = 'descarga'
      and tabla = 'documentos_legales'
      and registro_id =
        '18000000-0000-0000-0000-000000000201'
  ),
  'coordinador',
  'RF77: la auditoría registra el rol del usuario que realizó la descarga'
);

-- =====================================================================
-- 12 · Administrador
-- =====================================================================

-- Resolvemos primero el id del Administrador mientras seguimos con
-- privilegios del runner del test. Luego cambiamos al rol authenticated.
select set_config(
  'request.jwt.claims',
  json_build_object(
    'sub',
    (
      select admin_id::text
      from fixture_admin
    ),
    'role',
    'authenticated'
  )::text,
  true
);

set local role authenticated;

select is(
  (
    select count(*)::int
    from public.expedientes_legales
    where id =
      '18000000-0000-0000-0000-000000000100'
  ),
  1,
  'Matriz de visibilidad: el Administrador puede consultar el expediente legal'
);

-- =====================================================================
-- 13–15 · Invitado
-- =====================================================================

select set_config(
  'request.jwt.claims',
  '{"sub":"18000000-0000-0000-0000-000000000003","role":"authenticated"}',
  true
);

select is(
  (
    select count(*)::int
    from public.expedientes_legales
    where id =
      '18000000-0000-0000-0000-000000000100'
  ),
  0,
  'Matriz de visibilidad: el Invitado no puede consultar expedientes legales'
);

select is(
  (
    select count(*)::int
    from public.documentos_legales
    where expediente_id =
      '18000000-0000-0000-0000-000000000100'
  ),
  0,
  'Matriz de visibilidad: el Invitado no puede consultar documentos legales'
);

select throws_ok(
  $$
    select *
    from public.preparar_descarga_documento_legal(
      '18000000-0000-0000-0000-000000000201'
    )
  $$,
  null::char(5),
  null::text,
  'RF77: un Invitado no puede preparar la descarga de un documento legal'
);

-- =====================================================================
-- Fin
-- =====================================================================

reset role;

select * from finish();

rollback;