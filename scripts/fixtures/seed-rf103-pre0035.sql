-- Fixture histórico de datos ficticios, extraído de 905f64b:supabase/seed.sql.
-- Solo para test-migracion-rf103: esquema anterior a 0035; no es el seed vigente.

-- Datos semilla para desarrollo local.
-- 3 paises, 22 organizaciones (CL 4, AR 16, UY 2), sin planes ni acciones.

do $$
declare
  v_pais_cl uuid;
  v_pais_ar uuid;
  v_pais_uy uuid;
  
  v_admin_id uuid := gen_random_uuid();
  v_coord_cl_id uuid := gen_random_uuid();
  v_coord_ar_id uuid := gen_random_uuid();
  v_coord_uy_id uuid := gen_random_uuid();
  v_invitado_id uuid := gen_random_uuid();
  -- Contrasena comun de las cuentas de desarrollo. Solo existe en el stack
  -- local: el seed nunca se aplica a un proyecto real.
  v_password text := extensions.crypt('fge2026', extensions.gen_salt('bf'));
  
  v_prog_id uuid;
  v_org_id uuid;
  v_pais_id uuid;
  
  i int;
begin
  -- 1. Paises
  insert into public.paises (codigo, nombre, codigo_telefonico, zona_horaria) values
    ('CL', 'Chile', '+56', 'America/Santiago') returning id into v_pais_cl;
  insert into public.paises (codigo, nombre, codigo_telefonico, zona_horaria) values
    ('AR', 'Argentina', '+54', 'America/Argentina/Buenos_Aires') returning id into v_pais_ar;
  insert into public.paises (codigo, nombre, codigo_telefonico, zona_horaria) values
    ('UY', 'Uruguay', '+598', 'America/Montevideo') returning id into v_pais_uy;

  -- 2. Usuarios en auth.users (mock para auth de supabase local). Llevan
  --    contrasena real para poder probar el login de los tres roles con
  --    cuenta (Gate 0). Se agrega una Invitada tecnica: el flujo completo
  --    de Invitado (solicitud, enlace de un solo uso, 24 h) es de Fase 5.
  --    GoTrue no tolera NULL en las columnas de tokens al buscar un usuario
  --    ("converting NULL to string is unsupported"); van como cadena vacia.
  insert into auth.users (
    id, instance_id, aud, role, email, encrypted_password, email_confirmed_at,
    last_sign_in_at, raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
    confirmation_token, recovery_token, email_change_token_new, email_change,
    email_change_token_current, phone_change, phone_change_token, reauthentication_token
  ) values
    (v_admin_id, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'admin@fge.org', v_password, now(), now(), '{"rol":"administrador"}'::jsonb, '{}'::jsonb, now(), now(), '', '', '', '', '', '', '', ''),
    (v_coord_cl_id, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'coord.cl@fge.org', v_password, now(), now(), ('{"rol":"coordinador","pais_id":"'||v_pais_cl||'"}')::jsonb, '{}'::jsonb, now(), now(), '', '', '', '', '', '', '', ''),
    (v_coord_ar_id, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'coord.ar@fge.org', v_password, now(), now(), ('{"rol":"coordinador","pais_id":"'||v_pais_ar||'"}')::jsonb, '{}'::jsonb, now(), now(), '', '', '', '', '', '', '', ''),
    (v_coord_uy_id, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'coord.uy@fge.org', v_password, now(), now(), ('{"rol":"coordinador","pais_id":"'||v_pais_uy||'"}')::jsonb, '{}'::jsonb, now(), now(), '', '', '', '', '', '', '', ''),
    (v_invitado_id, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'invitado@fge.org', v_password, now(), now(), '{"rol":"invitado"}'::jsonb, '{}'::jsonb, now(), now(), '', '', '', '', '', '', '', '');

  -- 3. Perfiles
  insert into public.perfiles (id, rol, pais_id, nombre, correo) values
    (v_admin_id, 'administrador', null, 'Administrador Global', 'admin@fge.org'),
    (v_coord_cl_id, 'coordinador', v_pais_cl, 'Coordinador Chile', 'coord.cl@fge.org'),
    (v_coord_ar_id, 'coordinador', v_pais_ar, 'Coordinador Argentina', 'coord.ar@fge.org'),
    (v_coord_uy_id, 'coordinador', v_pais_uy, 'Coordinador Uruguay', 'coord.uy@fge.org'),
    (v_invitado_id, 'invitado', null, 'Invitada Desarrollo', 'invitado@fge.org');

  -- 4. Los seis Programas Institucionales se cargan en la migracion 0024,
  -- para que tambien lleguen a los entornos online. El seed solo recupera
  -- el Programa que se vincula a las Organizaciones de prueba.
  select id into v_prog_id
  from public.programas
  where nombre = 'Programa de Formalización';

  -- 5. Organizaciones actuales por pais: Chile 4, Argentina 16, Uruguay 2.
  -- Los nombres siguen siendo de prueba hasta contar con el listado oficial.
  for i in 1..22 loop
    if i <= 4 then
      v_pais_id := v_pais_cl;
    elsif i <= 20 then
      v_pais_id := v_pais_ar;
    else
      v_pais_id := v_pais_uy;
    end if;

    -- Organizacion
    insert into public.organizaciones (
      nombre, representante, telefono, correo, redes_sociales, pais_id, region, comuna, direccion, 
      tipo, publico_objetivo, beneficiarios_atendidos, descripcion
    ) values (
      case
        when i <= 4 then 'Organización de prueba Chile ' || i
        when i <= 20 then 'Organización de prueba Argentina ' || (i - 4)
        else 'Organización de prueba Uruguay ' || (i - 20)
      end,
      'Representante ' || i, 
      '{"numero": "+123456789", "tipo": "movil", "titular": "organizacion"}', 
      '{"posee": false}', 
      '{"posee": false}', 
      v_pais_id, 'Región de Prueba', 'Comuna de Prueba', 'Calle Falsa 123',
      'comedor_solidario_merendero', 'Población vulnerable', 100 + i, 'Organización comunitaria activa.'
    ) returning id into v_org_id;

    -- RF103 (0044): la relacion Organizacion–Programa se expresa con Planes;
    -- las tablas puente ya no existen. Los casos con Planes y lineas viven
    -- en scripts/seed-volumen.sql.

  end loop;

end $$;
