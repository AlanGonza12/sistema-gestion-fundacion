-- =====================================================================
-- 0020 · El bloqueo por intentos fallidos deja de estar expuesto al cliente
--
-- PROPIEDAD: Pareja 3 (Bastian Zamora y Sofia), integrado por la Pareja 2.
-- Requerimientos: RNF4, RNF7 · apoyo a RF01, RF64.
--
-- 0016 dejaba `estado_bloqueo_login`, `registrar_login_fallido` y
-- `registrar_login_exitoso` ejecutables por anon, porque la aplicacion las
-- llamaba antes y despues de iniciar sesion. Eso permitia que cualquiera
-- bloqueara una cuenta ajena quince minutos conociendo el correo, y que
-- fabricara eventos de seguridad. A partir de aqui el inicio de sesion se
-- procesa en la Edge Function `auth-login`, que es quien las invoca con
-- service_role; el navegador ya no las alcanza.
--
-- Se agrega ademas el registro de los cambios de rol, que RNF7 pide de
-- forma explicita junto a los eventos de autenticacion.
-- =====================================================================

revoke all on function public.estado_bloqueo_login(text) from anon, authenticated;
revoke all on function public.registrar_login_fallido(text, text, text) from anon, authenticated;
revoke all on function public.registrar_login_exitoso(text, uuid, text, text) from anon, authenticated;

grant execute on function public.estado_bloqueo_login(text) to service_role;
grant execute on function public.registrar_login_fallido(text, text, text) to service_role;
grant execute on function public.registrar_login_exitoso(text, uuid, text, text) to service_role;

-- El cierre de sesion y la recuperacion si los llama la propia persona, y
-- conservan la guarda de 0016 que exige que la sesion sea la suya.
revoke all on function public.registrar_logout(text, uuid, text, text) from anon;

-- ---------------------------------------------------------------------
-- `registrar_login_exitoso` pierde esa guarda. En 0016 comprobaba
-- `auth.uid() = p_user_id` porque la llamaba el navegador recien iniciada
-- la sesion; ahora la invoca la Edge Function con service_role, donde
-- `auth.uid()` es nulo y la comprobacion rechazaba todo inicio de sesion
-- valido. El control pasa a ser el privilegio: solo service_role ejecuta.
-- ---------------------------------------------------------------------
create or replace function public.registrar_login_exitoso(
  p_correo text,
  p_user_id uuid,
  p_ip text,
  p_user_agent text
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_correo text := lower(trim(p_correo));
  v_rol public.rol_usuario;
begin
  delete from public.login_intentos where correo = v_correo;

  select rol into v_rol
  from public.perfiles
  where id = p_user_id;

  insert into public.seguridad_eventos_auth (tipo, correo, user_id, rol, ip, user_agent)
  values ('login_exitoso', v_correo, p_user_id, v_rol, p_ip, p_user_agent);
end;
$$;

revoke all on function public.registrar_login_exitoso(text, uuid, text, text) from public, anon, authenticated;
grant execute on function public.registrar_login_exitoso(text, uuid, text, text) to service_role;

-- ---------------------------------------------------------------------
-- Cambios de rol (RNF7). Es un log de seguridad, complementario a la
-- auditoria funcional de RF64 que ya escribe el trigger de 0017.
-- ---------------------------------------------------------------------
alter table public.seguridad_eventos_auth
  drop constraint if exists seguridad_eventos_auth_tipo_check;

alter table public.seguridad_eventos_auth
  add constraint seguridad_eventos_auth_tipo_check
  check (tipo in (
    'login_exitoso',
    'login_fallido',
    'bloqueo_login',
    'logout',
    'recuperacion_password',
    'cambio_rol'
  ));

create or replace function public.registrar_cambio_rol()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_headers jsonb;
begin
  if old.rol is distinct from new.rol then
    v_headers := coalesce(nullif(current_setting('request.headers', true), '')::jsonb, '{}'::jsonb);

    insert into public.seguridad_eventos_auth (tipo, correo, user_id, rol, ip, user_agent)
    values (
      'cambio_rol',
      new.correo,
      new.id,
      new.rol,
      nullif(trim(split_part(coalesce(v_headers->>'x-forwarded-for', ''), ',', 1)), ''),
      v_headers->>'user-agent'
    );
  end if;

  return new;
end;
$$;

create trigger perfiles_cambio_rol_seguridad
  after update of rol on public.perfiles
  for each row execute function public.registrar_cambio_rol();
