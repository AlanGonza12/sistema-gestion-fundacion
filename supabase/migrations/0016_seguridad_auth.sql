-- =====================================================================
-- 0016 · Seguridad de autenticacion: intentos, bloqueo y logs
--
-- PROPIEDAD: Pareja 3 (Bastian Zamora y Sofia).
-- Requerimientos: RNF4, RNF7, RNF23 · apoyo a RF01, RF02.
--
-- Estas tablas no sustituyen a la auditoria funcional de RF64. Son logs de
-- seguridad de autenticacion y una persistencia minima para el bloqueo tras
-- intentos fallidos.
-- =====================================================================

create table public.login_intentos (
  correo           text primary key,
  fallidos         integer not null default 0 check (fallidos >= 0),
  bloqueado_hasta  timestamptz,
  actualizado_en   timestamptz not null default now()
);

comment on table public.login_intentos is
  'Persistencia del bloqueo de login tras intentos fallidos (RNF4).';

create table public.seguridad_eventos_auth (
  id           uuid primary key default gen_random_uuid(),
  tipo         text not null check (
    tipo in (
      'login_exitoso',
      'login_fallido',
      'bloqueo_login',
      'logout',
      'recuperacion_password'
    )
  ),
  correo       text,
  user_id      uuid references auth.users (id) on delete set null,
  rol          public.rol_usuario,
  ip           text,
  user_agent   text,
  creado_en    timestamptz not null default now()
);

comment on table public.seguridad_eventos_auth is
  'Logs de seguridad complementarios para autenticacion y cambios de rol (RNF7).';

alter table public.login_intentos enable row level security;
alter table public.seguridad_eventos_auth enable row level security;

revoke all on public.login_intentos from public, anon, authenticated;
revoke all on public.seguridad_eventos_auth from public, anon, authenticated;

-- ---------------------------------------------------------------------
-- Estado de bloqueo. Devuelve bloqueo vigente; si ya expiro, se informa
-- como desbloqueado sin mutar la fila.
-- ---------------------------------------------------------------------
create or replace function public.estado_bloqueo_login(p_correo text)
returns table (fallidos integer, bloqueado_hasta timestamptz)
language sql
stable
security definer
set search_path = public
as $$
  select
    coalesce(i.fallidos, 0),
    case
      when i.bloqueado_hasta is not null and i.bloqueado_hasta > now()
        then i.bloqueado_hasta
      else null
    end
  from (select lower(trim(p_correo)) as correo) entrada
  left join public.login_intentos i on i.correo = entrada.correo;
$$;

-- ---------------------------------------------------------------------
-- Intento fallido: incrementa contador y bloquea por 15 minutos cuando
-- alcanza el tercer fallo (RNF4). El mensaje visible lo decide la app y
-- siempre debe ser generico.
-- ---------------------------------------------------------------------
create or replace function public.registrar_login_fallido(
  p_correo text,
  p_ip text,
  p_user_agent text
)
returns table (fallidos integer, bloqueado_hasta timestamptz)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_correo text := lower(trim(p_correo));
  v_fallidos integer;
  v_bloqueado_hasta timestamptz;
begin
  insert into public.login_intentos (correo, fallidos, bloqueado_hasta, actualizado_en)
  values (v_correo, 1, null, now())
  on conflict (correo) do update
    set fallidos = case
          when public.login_intentos.bloqueado_hasta is not null
           and public.login_intentos.bloqueado_hasta <= now()
            then 1
          else public.login_intentos.fallidos + 1
        end,
        bloqueado_hasta = case
          when (
            case
              when public.login_intentos.bloqueado_hasta is not null
               and public.login_intentos.bloqueado_hasta <= now()
                then 1
              else public.login_intentos.fallidos + 1
            end
          ) >= 3
            then now() + interval '15 minutes'
          else null
        end,
        actualizado_en = now()
  returning login_intentos.fallidos, login_intentos.bloqueado_hasta
    into v_fallidos, v_bloqueado_hasta;

  insert into public.seguridad_eventos_auth (tipo, correo, ip, user_agent)
  values ('login_fallido', v_correo, p_ip, p_user_agent);

  if v_bloqueado_hasta is not null then
    insert into public.seguridad_eventos_auth (tipo, correo, ip, user_agent)
    values ('bloqueo_login', v_correo, p_ip, p_user_agent);
  end if;

  return query select v_fallidos, v_bloqueado_hasta;
end;
$$;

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
  -- La funcion es ejecutable por anon (la llama la app justo despues de
  -- signInWithPassword, ya con la sesion nueva). Sin esta comprobacion,
  -- cualquiera podria invocarla con un correo ajeno y limpiar el bloqueo
  -- de RNF4, anulando la proteccion contra fuerza bruta.
  if auth.uid() is distinct from p_user_id then
    raise exception 'registrar_login_exitoso: la sesion no corresponde al usuario indicado'
      using errcode = '42501';
  end if;

  delete from public.login_intentos where correo = v_correo;

  select rol into v_rol
  from public.perfiles
  where id = p_user_id;

  insert into public.seguridad_eventos_auth (tipo, correo, user_id, rol, ip, user_agent)
  values ('login_exitoso', v_correo, p_user_id, v_rol, p_ip, p_user_agent);
end;
$$;

create or replace function public.registrar_logout(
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
  v_rol public.rol_usuario;
begin
  -- Mismo criterio que registrar_login_exitoso: solo se registra el
  -- cierre de la sesion propia (RNF7, logs de seguridad fiables).
  if auth.uid() is distinct from p_user_id then
    raise exception 'registrar_logout: la sesion no corresponde al usuario indicado'
      using errcode = '42501';
  end if;

  select rol into v_rol
  from public.perfiles
  where id = p_user_id;

  insert into public.seguridad_eventos_auth (tipo, correo, user_id, rol, ip, user_agent)
  values ('logout', lower(trim(p_correo)), p_user_id, v_rol, p_ip, p_user_agent);
end;
$$;

create or replace function public.registrar_recuperacion_password(
  p_correo text,
  p_ip text,
  p_user_agent text
)
returns void
language sql
security definer
set search_path = public
as $$
  insert into public.seguridad_eventos_auth (tipo, correo, ip, user_agent)
  values ('recuperacion_password', lower(trim(p_correo)), p_ip, p_user_agent);
$$;

revoke all on function public.estado_bloqueo_login(text) from public;
revoke all on function public.registrar_login_fallido(text, text, text) from public;
revoke all on function public.registrar_login_exitoso(text, uuid, text, text) from public;
revoke all on function public.registrar_logout(text, uuid, text, text) from public;
revoke all on function public.registrar_recuperacion_password(text, text, text) from public;

grant execute on function public.estado_bloqueo_login(text) to anon, authenticated;
grant execute on function public.registrar_login_fallido(text, text, text) to anon, authenticated;
grant execute on function public.registrar_login_exitoso(text, uuid, text, text) to anon, authenticated;
grant execute on function public.registrar_logout(text, uuid, text, text) to anon, authenticated;
grant execute on function public.registrar_recuperacion_password(text, text, text) to anon, authenticated;
