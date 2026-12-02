-- Datos semilla para desarrollo local.
-- 3 paises, 22 organizaciones (CL 4, AR 16, UY 2), 5 productos de prueba, sin planes ni acciones.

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

  -- 6. Cinco productos ficticios para desarrollo, una vez creadas las Organizaciones.
  -- Las referencias de solicitudes anteriores se conservan al retirar ejemplos antiguos.
  -- CATALOGO_DEMO_INICIO
  update public.productos_cotizacion pc
  set activo = false, eliminado_en = coalesce(pc.eliminado_en, now()), actualizado_en = now()
  from public.organizaciones o
  where o.id = pc.organizacion_id
    and (o.nombre like '[Demo] %' or o.nombre like 'Organización de prueba %')
    and pc.nombre in ('Mochila artesanal', 'Canasto de fibras naturales',
      'Vela aromatica natural', 'Vela aromática natural', 'Taza ceramica artesanal', 'Taza cerámica artesanal')
    and pc.eliminado_en is null;

  insert into public.productos_cotizacion (id, organizacion_id, pais_id, nombre, descripcion, unidad)
  select cd.id::uuid, od.organizacion_id, od.pais_id, 'Producto ' || cd.numero,
    'Producto de prueba ' || cd.numero || ' para visualizar el catálogo y ensayar una solicitud de cotización. Su imagen es un marcador de posición.', 'unidad'
  from (
    select distinct on (p.codigo) o.id as organizacion_id, p.id as pais_id, p.codigo
    from public.paises p
    join public.organizaciones o on o.pais_id = p.id
    where p.codigo in ('CL', 'AR', 'UY')
      and p.activo and o.estado = 'activa' and o.eliminado_en is null
      and (o.nombre like '[Demo] %' or o.nombre like 'Organización de prueba %')
    order by p.codigo, o.nombre
  ) od
  join (values
    ('c0700000-0000-4000-8000-000000000001', 'CL', 1),
    ('c0700000-0000-4000-8000-000000000002', 'CL', 2),
    ('c0700000-0000-4000-8000-000000000003', 'AR', 3),
    ('c0700000-0000-4000-8000-000000000004', 'AR', 4),
    ('c0700000-0000-4000-8000-000000000005', 'UY', 5)
  ) as cd(id, codigo, numero) on cd.codigo = od.codigo
  on conflict (id) do update set
    organizacion_id = excluded.organizacion_id, pais_id = excluded.pais_id,
    nombre = excluded.nombre, descripcion = excluded.descripcion, unidad = excluded.unidad,
    activo = true, eliminado_en = null, actualizado_en = now();
  -- CATALOGO_DEMO_FIN

end $$;
