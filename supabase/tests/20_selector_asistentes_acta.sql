-- =====================================================================
-- 20 · Selector de asistentes internos de Actas
-- =====================================================================

begin;

select plan(3);

truncate public.perfiles cascade;

-- ---------------------------------------------------------------------
-- Usuarios Auth de prueba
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
    '10000000-0000-4000-8000-000000000101',
    '00000000-0000-0000-0000-000000000000',
    'authenticated',
    'authenticated',
    'admin.actas@fge.test',
    '',
    now(),
    now(),
    now(),
    '{}',
    '{}'
  ),
  (
    '10000000-0000-4000-8000-000000000102',
    '00000000-0000-0000-0000-000000000000',
    'authenticated',
    'authenticated',
    'coord.actas@fge.test',
    '',
    now(),
    now(),
    now(),
    '{}',
    '{}'
  ),
  (
    '10000000-0000-4000-8000-000000000103',
    '00000000-0000-0000-0000-000000000000',
    'authenticated',
    'authenticated',
    'invitado.actas@fge.test',
    '',
    now(),
    now(),
    now(),
    '{}',
    '{}'
  ),
  (
    '10000000-0000-4000-8000-000000000104',
    '00000000-0000-0000-0000-000000000000',
    'authenticated',
    'authenticated',
    'coord.inactivo@fge.test',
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
  correo,
  activo
)
values
  (
    '10000000-0000-4000-8000-000000000101',
    'administrador',
    null,
    'Administrador FGE',
    'admin.actas@fge.test',
    true
  ),
  (
    '10000000-0000-4000-8000-000000000102',
    'coordinador',
    (
      select id
      from public.paises
      limit 1
    ),
    'Coordinador Activo',
    'coord.actas@fge.test',
    true
  ),
  (
    '10000000-0000-4000-8000-000000000103',
    'invitado',
    null,
    'Invitado',
    'invitado.actas@fge.test',
    true
  ),
  (
    '10000000-0000-4000-8000-000000000104',
    'coordinador',
    (
      select id
      from public.paises
      limit 1
    ),
    'Coordinador Inactivo',
    'coord.inactivo@fge.test',
    false
  );

-- ---------------------------------------------------------------------
-- Coordinador
-- ---------------------------------------------------------------------

select set_config(
  'request.jwt.claims',
  '{"sub":"10000000-0000-4000-8000-000000000102","role":"authenticated"}',
  true
);

set local role authenticated;

select results_eq(
  $$
    select nombre
    from public.listar_usuarios_internos_acta()
  $$,
  $$
    values
      ('Administrador FGE'::text),
      ('Coordinador Activo'::text)
  $$,
  'El Coordinador ve solamente personal interno activo'
);

select results_eq(
  $$
    select correo
    from public.listar_usuarios_internos_acta()
    where nombre = 'Coordinador Activo'
  $$,
  $$
    values ('coord.actas@fge.test'::text)
  $$,
  'El selector entrega los datos necesarios del usuario'
);

-- ---------------------------------------------------------------------
-- Invitado
-- ---------------------------------------------------------------------

reset role;

select set_config(
  'request.jwt.claims',
  '{"sub":"10000000-0000-4000-8000-000000000103","role":"authenticated"}',
  true
);

set local role authenticated;

select throws_ok(
  $$select * from public.listar_usuarios_internos_acta()$$,
  '42501',
  'Solo el personal interno puede consultar asistentes',
  'El Invitado no puede consultar el directorio interno'
);

select * from finish();

rollback;