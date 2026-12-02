-- =====================================================================
-- 0019 · Alta de cuentas de Coordinador desde la plataforma
--
-- PROPIEDAD: Pareja 2 (Bastian Salas), a peticion de la Pareja 3.
-- Requerimientos: RF03, RF68 · RNF3 · HU06.
-- Pruebas: supabase/tests/08_crear_coordinador.sql
--
-- Crear una cuenta implica escribir en auth.users, y eso normalmente
-- exige la clave service_role, que esta prohibida fuera de scripts/ y
-- supabase/functions/. Para no abrir esa puerta desde src/, el alta vive
-- en una funcion SECURITY DEFINER que solo el Administrador puede
-- ejecutar: la aplicacion la invoca con la sesion del Administrador y la
-- base decide. La cuenta nace como Coordinador, nunca como Administrador
-- (RF68), y el perfil queda auditado por el trigger de 0017.
--
-- La contrasena inicial la fija el Administrador y se entrega por un
-- canal aparte; la persona la cambia despues con «Recuperar contrasena»
-- (RF02). Se guarda con bcrypt, igual que lo hace GoTrue.
-- =====================================================================

create or replace function public.crear_coordinador(
  p_correo   text,
  p_nombre   text,
  p_pais_id  uuid,
  p_password text
)
returns uuid
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_id     uuid := gen_random_uuid();
  v_correo text := lower(trim(p_correo));
begin
  if not public.es_administrador() then
    raise exception 'RF03: solo el Administrador puede crear cuentas de Coordinador'
      using errcode = '42501';
  end if;

  if v_correo !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then
    raise exception 'El correo no es valido' using errcode = '22023';
  end if;

  if length(trim(p_nombre)) < 2 then
    raise exception 'El nombre debe tener al menos 2 caracteres' using errcode = '22023';
  end if;

  if length(p_password) < 8 then
    raise exception 'La contrasena inicial debe tener al menos 8 caracteres' using errcode = '22023';
  end if;

  if not exists (select 1 from public.paises where id = p_pais_id and activo) then
    raise exception 'El pais indicado no existe o esta desactivado' using errcode = '23503';
  end if;

  if exists (select 1 from auth.users where lower(email) = v_correo)
     or exists (select 1 from public.perfiles where lower(correo) = v_correo) then
    raise exception 'Ya existe una cuenta con ese correo' using errcode = '23505';
  end if;

  -- GoTrue exige cadena vacia (no NULL) en las columnas de tokens al
  -- buscar un usuario; ver supabase/seed.sql.
  insert into auth.users (
    id, instance_id, aud, role, email, encrypted_password, email_confirmed_at,
    raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
    confirmation_token, recovery_token, email_change_token_new, email_change,
    email_change_token_current, phone_change, phone_change_token, reauthentication_token
  ) values (
    v_id, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
    v_correo, extensions.crypt(p_password, extensions.gen_salt('bf')), now(),
    '{"provider":"email","providers":["email"]}'::jsonb,
    jsonb_build_object('nombre', trim(p_nombre)), now(), now(),
    '', '', '', '', '', '', '', ''
  );

  insert into auth.identities (
    id, user_id, provider_id, provider, identity_data, last_sign_in_at, created_at, updated_at
  ) values (
    gen_random_uuid(), v_id, v_id::text, 'email',
    jsonb_build_object('sub', v_id::text, 'email', v_correo, 'email_verified', true),
    null, now(), now()
  );

  insert into public.perfiles (id, rol, pais_id, nombre, correo, activo)
  values (v_id, 'coordinador', p_pais_id, trim(p_nombre), v_correo, true);

  return v_id;
end;
$$;

revoke all on function public.crear_coordinador(text, text, uuid, text) from public, anon;
grant execute on function public.crear_coordinador(text, text, uuid, text) to authenticated;
