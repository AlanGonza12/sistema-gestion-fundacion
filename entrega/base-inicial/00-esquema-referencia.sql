-- Referencia de estructura FGE hasta 0059, sin filas de tablas.
-- Requiere plataforma compatible auth/storage y extensiones del README.
-- Ejecutar con psql ON_ERROR_STOP y permisos del propietario en un destino vacío.
BEGIN;
DO $fge_vacio$
BEGIN
  IF EXISTS (
    SELECT 1 FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace
    WHERE n.nspname IN ('public','private') AND c.relkind IN ('r','p','v','m')
      AND NOT EXISTS (SELECT 1 FROM pg_depend d WHERE d.objid=c.oid AND d.deptype='e')
  ) THEN
    RAISE EXCEPTION 'El destino ya contiene objetos de aplicación. Se requiere un esquema vacío.';
  END IF;
END $fge_vacio$;
CREATE SCHEMA IF NOT EXISTS extensions;
CREATE EXTENSION IF NOT EXISTS unaccent WITH SCHEMA extensions;
CREATE EXTENSION IF NOT EXISTS pgcrypto WITH SCHEMA extensions;
-- Conserva los ACL del origen frente a defaults adicionales del destino.
DO $fge_acl$
DECLARE propietario text; tipo text;
BEGIN
  FOREACH propietario IN ARRAY ARRAY['postgres','supabase_admin'] LOOP
    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname=propietario) THEN
      FOREACH tipo IN ARRAY ARRAY['TABLES','SEQUENCES','FUNCTIONS'] LOOP
        EXECUTE format('ALTER DEFAULT PRIVILEGES FOR ROLE %I IN SCHEMA public REVOKE ALL ON %s FROM PUBLIC, anon, authenticated, service_role', propietario, tipo);
      END LOOP;
    END IF;
  END LOOP;
END $fge_acl$;
--
-- PostgreSQL database dump
--

\restrict esdrAcL6hfvJ8MCkMfVG1416b725SPTlYcYVda7ZfFAFuIcQXWj1jaHFOEbrTp3

-- Dumped from database version 17.11
-- Dumped by pg_dump version 17.11

SET statement_timeout = 0;
SET lock_timeout = 0;
SET idle_in_transaction_session_timeout = 0;
SET transaction_timeout = 0;
SET client_encoding = 'UTF8';
SET standard_conforming_strings = on;
SELECT pg_catalog.set_config('search_path', '', false);
SET check_function_bodies = false;
SET xmloption = content;
SET client_min_messages = warning;
SET row_security = off;

--
-- Name: private; Type: SCHEMA; Schema: -; Owner: -
--

CREATE SCHEMA IF NOT EXISTS private;


--
-- Name: public; Type: SCHEMA; Schema: -; Owner: -
--

CREATE SCHEMA IF NOT EXISTS public;


--
-- Name: SCHEMA public; Type: COMMENT; Schema: -; Owner: -
--

COMMENT ON SCHEMA public IS 'standard public schema';


--
-- Name: estado_accion; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public.estado_accion AS ENUM (
    'no_iniciada',
    'en_desarrollo',
    'cancelada',
    'cumplida'
);


--
-- Name: estado_compromiso; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public.estado_compromiso AS ENUM (
    'pendiente',
    'cumplido'
);


--
-- Name: estado_cotizacion; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public.estado_cotizacion AS ENUM (
    'solicitada',
    'en_gestion',
    'cotizada',
    'cerrada',
    'rechazada'
);


--
-- Name: estado_documento; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public.estado_documento AS ENUM (
    'pendiente',
    'no_aplica',
    'cargado'
);


--
-- Name: estado_donacion; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public.estado_donacion AS ENUM (
    'comprometida',
    'recibida',
    'entregada',
    'cerrada'
);


--
-- Name: estado_organizacion; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public.estado_organizacion AS ENUM (
    'activa',
    'historica'
);


--
-- Name: estado_programa; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public.estado_programa AS ENUM (
    'activo',
    'cerrado'
);


--
-- Name: estado_solicitud_invitado; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public.estado_solicitud_invitado AS ENUM (
    'pendiente',
    'aprobada',
    'rechazada',
    'revocada'
);


--
-- Name: estado_solicitud_privacidad; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public.estado_solicitud_privacidad AS ENUM (
    'pendiente',
    'en_revision',
    'resuelta',
    'rechazada'
);


--
-- Name: origen_evidencia; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public.origen_evidencia AS ENUM (
    'accion',
    'acta',
    'plan',
    'donacion'
);


--
-- Name: periodicidad; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public.periodicidad AS ENUM (
    'diaria',
    'semanal',
    'mensual'
);


--
-- Name: personalidad_juridica; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public.personalidad_juridica AS ENUM (
    'si',
    'no',
    'en_proceso'
);


--
-- Name: rol_usuario; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public.rol_usuario AS ENUM (
    'administrador',
    'coordinador',
    'invitado'
);


--
-- Name: tipo_documento_legal; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public.tipo_documento_legal AS ENUM (
    'identidad_representante',
    'identificacion_legal',
    'estatutos'
);


--
-- Name: tipo_donacion; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public.tipo_donacion AS ENUM (
    'dinero',
    'producto',
    'servicio',
    'insumos',
    'otro'
);


--
-- Name: tipo_organizacion; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public.tipo_organizacion AS ENUM (
    'comedor_solidario_merendero',
    'centro_comunitario',
    'emprendimiento_uv_mas',
    'otra'
);


--
-- Name: tipo_respaldo_donacion; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public.tipo_respaldo_donacion AS ENUM (
    'comprobante',
    'acta_entrega',
    'certificado',
    'fotografia'
);


--
-- Name: tipo_solicitud_privacidad; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public.tipo_solicitud_privacidad AS ENUM (
    'acceso',
    'rectificacion',
    'eliminacion'
);


--
-- Name: auditar_acceso_invitado(); Type: FUNCTION; Schema: private; Owner: -
--

CREATE FUNCTION private.auditar_acceso_invitado() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$

declare v_antes jsonb; v_despues jsonb; v_identidad jsonb; v_rol public.rol_usuario;

  v_operacion text := tg_op;

begin

  if tg_op <> 'INSERT' then v_antes := to_jsonb(old) - array['token_hash', 'sesion_hash']; end if;

  if tg_op <> 'DELETE' then v_despues := to_jsonb(new) - array['token_hash', 'sesion_hash']; end if;

  select jsonb_build_object('solicitante_nombre', s.solicitante_nombre, 'solicitante_email', s.solicitante_email)

    into v_identidad from public.solicitudes_invitado s where s.id = coalesce(new.solicitud_id, old.solicitud_id);

  select p.rol into v_rol from public.perfiles p where p.id = auth.uid() and p.activo;

  if tg_op = 'UPDATE' and old.primer_uso is null and new.primer_uso is not null then

    v_operacion := 'acceso'; v_rol := 'invitado';

  end if;

  insert into public.auditoria(usuario_id, rol, operacion, tabla, registro_id, datos_anteriores, datos_nuevos)

    values (auth.uid(), v_rol, v_operacion, 'accesos_invitado', coalesce(new.id, old.id),

      v_antes, v_despues || v_identidad);

  if tg_op = 'DELETE' then return old; end if;

  return new;

end;

$$;


--
-- Name: bloquear_relacion_rf103(text, uuid); Type: FUNCTION; Schema: private; Owner: -
--

CREATE FUNCTION private.bloquear_relacion_rf103(p_tipo text, p_id uuid) RETURNS void
    LANGUAGE sql SECURITY DEFINER
    SET search_path TO ''
    AS $$

  insert into private.rf103_guardas(tipo, id) values (p_tipo, p_id)

  on conflict (tipo, id) do update

    set revision = private.rf103_guardas.revision + 1;

$$;


SET default_tablespace = '';

SET default_table_access_method = heap;

--
-- Name: accesos_invitado; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.accesos_invitado (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    solicitud_id uuid NOT NULL,
    token_hash text NOT NULL,
    primer_uso timestamp with time zone,
    ip_primer_uso inet,
    vencimiento timestamp with time zone,
    revocado_en timestamp with time zone,
    creado_en timestamp with time zone DEFAULT now() NOT NULL,
    sesion_hash text,
    emision_id uuid DEFAULT gen_random_uuid() NOT NULL,
    estado_envio text DEFAULT 'pendiente'::text NOT NULL,
    enviado_en timestamp with time zone,
    proveedor_id text,
    CONSTRAINT accesos_invitado_estado_envio_check CHECK ((estado_envio = ANY (ARRAY['pendiente'::text, 'enviado'::text, 'fallido'::text]))),
    CONSTRAINT accesos_invitado_proveedor_id_check CHECK ((length(proveedor_id) <= 200)),
    CONSTRAINT invitados_sesion_hash_valido CHECK (((sesion_hash IS NULL) OR (sesion_hash ~ '^[a-f0-9]{64}$'::text)))
);


--
-- Name: contexto_acceso_invitado(public.accesos_invitado); Type: FUNCTION; Schema: private; Owner: -
--

CREATE FUNCTION private.contexto_acceso_invitado(p_acceso public.accesos_invitado) RETURNS jsonb
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$

  select jsonb_build_object('accesoId', p_acceso.id, 'nombre', s.solicitante_nombre,

    'primerUso', p_acceso.primer_uso, 'vencimiento', p_acceso.vencimiento)

  from public.solicitudes_invitado s where s.id = p_acceso.solicitud_id;

$$;


--
-- Name: exigir_admin_invitados(); Type: FUNCTION; Schema: private; Owner: -
--

CREATE FUNCTION private.exigir_admin_invitados() RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$

begin

  if not public.es_administrador() then raise exception 'No autorizado' using errcode = '42501'; end if;

end;

$$;


--
-- Name: sesion_invitado_vigente(text); Type: FUNCTION; Schema: private; Owner: -
--

CREATE FUNCTION private.sesion_invitado_vigente(p_hash text) RETURNS public.accesos_invitado
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $_$

declare v_acceso public.accesos_invitado;

begin

  if p_hash is null or p_hash !~ '^[a-f0-9]{64}$' then

    raise exception 'No autorizado' using errcode = '42501';

  end if;

  select a.* into v_acceso from public.accesos_invitado a

    join public.solicitudes_invitado s on s.id = a.solicitud_id

    where a.sesion_hash = p_hash and a.revocado_en is null and a.enviado_en is not null

      and a.primer_uso is not null and a.vencimiento > clock_timestamp()

      and s.estado = 'aprobada' and s.eliminado_en is null;

  if v_acceso.id is null then raise exception 'No autorizado' using errcode = '42501'; end if;

  return v_acceso;

end;

$_$;


--
-- Name: validar_linea_accion_rf103(); Type: FUNCTION; Schema: private; Owner: -
--

CREATE FUNCTION private.validar_linea_accion_rf103() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$

declare

  v_programa uuid;

  v_linea public.lineas_accion%rowtype;

  v_id uuid;

  v_plan_anterior uuid;

  v_linea_anterior uuid;

begin

  if tg_op = 'UPDATE' then

    if new.plan_id = old.plan_id

       and new.linea_accion_id is not distinct from old.linea_accion_id then

      return new; -- Edicion ordinaria: conserva tambien una linea archivada.

    end if;

    v_plan_anterior := old.plan_id;

    v_linea_anterior := old.linea_accion_id;

  end if;



  for v_id in select distinct x from unnest(array[new.plan_id, v_plan_anterior]) x

    where x is not null order by x

  loop

    perform private.bloquear_relacion_rf103('plan', v_id);

  end loop;

  for v_id in select distinct x from unnest(array[new.linea_accion_id, v_linea_anterior]) x

    where x is not null order by x

  loop

    perform private.bloquear_relacion_rf103('linea', v_id);

  end loop;



  if new.linea_accion_id is null then return new; end if;

  select programa_id into v_programa from public.planes where id = new.plan_id;

  if not found then

    raise exception 'El Plan no existe' using errcode = '23503';

  end if;

  select * into v_linea from public.lineas_accion where id = new.linea_accion_id;

  if not found then

    raise exception 'La linea de accion no existe' using errcode = '23503';

  end if;

  if v_linea.programa_id <> v_programa then

    raise exception 'La linea debe pertenecer al Programa del Plan' using errcode = '23514';

  end if;

  if v_linea.eliminado_en is not null then

    raise exception 'No se puede asignar una linea archivada' using errcode = '23514';

  end if;

  return new;

end;

$$;


--
-- Name: validar_programa_linea_rf103(); Type: FUNCTION; Schema: private; Owner: -
--

CREATE FUNCTION private.validar_programa_linea_rf103() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$

begin

  perform private.bloquear_relacion_rf103('linea', new.id);

  if new.programa_id is distinct from old.programa_id and exists (

    select 1 from public.acciones a join public.planes p on p.id = a.plan_id

    where a.linea_accion_id = new.id and p.programa_id <> new.programa_id

  ) then

    raise exception 'El cambio de Programa de la linea deja Acciones incompatibles'

      using errcode = '23514';

  end if;

  return new;

end;

$$;


--
-- Name: validar_programa_plan_rf103(); Type: FUNCTION; Schema: private; Owner: -
--

CREATE FUNCTION private.validar_programa_plan_rf103() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$

declare

  v_programa public.programas%rowtype;

begin

  if tg_op = 'UPDATE' and new.programa_id = old.programa_id then return new; end if;

  perform private.bloquear_relacion_rf103('plan', new.id);



  -- FOR SHARE coordina el alta con el cierre/archivo concurrente del catalogo.

  select * into v_programa from public.programas where id = new.programa_id for share;

  if not found then

    raise exception 'El Programa no existe' using errcode = '23503';

  end if;

  if v_programa.estado <> 'activo' or v_programa.eliminado_en is not null then

    raise exception 'Solo se pueden crear Planes con Programas activos' using errcode = '23514';

  end if;

  if exists (

    select 1 from public.acciones a join public.lineas_accion l on l.id = a.linea_accion_id

    where a.plan_id = new.id and l.programa_id <> new.programa_id

  ) then

    raise exception 'El cambio de Programa deja lineas incompatibles en el Plan'

      using errcode = '23514';

  end if;

  return new;

end;

$$;


--
-- Name: actualizar_cotizacion(uuid, text); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.actualizar_cotizacion(p_cotizacion_id uuid, p_estado text) RETURNS boolean
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$

declare

  v_pais_id uuid;

begin

  if not public.es_personal_fge() then

    raise exception using errcode = '42501', message = 'No autorizado';

  end if;

  if p_estado is null or p_estado not in ('solicitada', 'en_gestion', 'cotizada', 'cerrada', 'rechazada') then

    raise exception using errcode = '22023', message = 'Estado inválido';

  end if;

  select pais_id into v_pais_id

  from public.solicitudes_cotizacion

  where id = p_cotizacion_id and eliminado_en is null;

  if v_pais_id is null then

    raise exception using errcode = '42501', message = 'No autorizado';

  end if;

  if not public.puede_escribir_pais(v_pais_id) then

    raise exception using errcode = '42501', message = 'No autorizado';

  end if;



  update public.solicitudes_cotizacion

  set estado = p_estado::public.estado_cotizacion,

      gestionada_por = auth.uid(),

      actualizado_en = now()

  where id = p_cotizacion_id and eliminado_en is null;

  return true;

end;

$$;


--
-- Name: actualizar_solicitud_privacidad(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.actualizar_solicitud_privacidad() RETURNS trigger
    LANGUAGE plpgsql
    AS $$

begin

  new.version := old.version + 1;

  new.actualizado_en := now();

  if new.estado in ('resuelta', 'rechazada') and old.estado not in ('resuelta', 'rechazada') then

    new.resuelto_en := coalesce(new.resuelto_en, now());

  elsif new.estado in ('pendiente', 'en_revision') then

    new.resuelto_en := null;

  end if;

  return new;

end;

$$;


--
-- Name: bloquear_modificacion_auditoria(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.bloquear_modificacion_auditoria() RETURNS trigger
    LANGUAGE plpgsql
    AS $$

BEGIN

  RAISE EXCEPTION 'Violacion de seguridad (RF96): Los registros de auditoria son inmutables y no pueden modificarse ni eliminarse.';

END;

$$;


--
-- Name: catalogo_institucional_publico(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.catalogo_institucional_publico() RETURNS jsonb
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$

  select coalesce(jsonb_agg(jsonb_build_object(

    'id', p.id, 'nombre', p.nombre, 'descripcion', p.descripcion,

    'lineas', coalesce((select jsonb_agg(jsonb_build_object(

      'id', l.id, 'nombre', l.nombre, 'resultadoEsperado', l.resultado_esperado

    ) order by l.orden, l.id) from public.lineas_accion l

       where l.programa_id = p.id and l.eliminado_en is null), '[]'::jsonb)

  ) order by p.nombre, p.id), '[]'::jsonb)

  from public.programas p where p.estado = 'activo' and p.eliminado_en is null;

$$;


--
-- Name: cerrar_sesion_invitado(text); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.cerrar_sesion_invitado(p_sesion text) RETURNS boolean
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $_$

begin

  if p_sesion is null or p_sesion !~ '^[a-f0-9]{64}$' then raise exception 'No autorizado' using errcode = '42501'; end if;

  update public.accesos_invitado set sesion_hash = null where sesion_hash = encode(extensions.digest(p_sesion, 'sha256'), 'hex');

  return true;

end;

$_$;


--
-- Name: cifras_publicas(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.cifras_publicas() RETURNS TABLE(pais jsonb, organizaciones bigint, beneficiarios bigint, "accionesEjecutadas" bigint)
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
  select jsonb_build_object('id', pais.id, 'codigo', pais.codigo, 'nombre', pais.nombre),
    (select count(*) from public.organizaciones o
      where o.pais_id = pais.id and o.eliminado_en is null and o.estado = 'activa'),
    (select coalesce(sum(o.beneficiarios_atendidos), 0) from public.organizaciones o
      where o.pais_id = pais.id and o.eliminado_en is null and o.estado = 'activa'),
    (select count(*) from public.acciones a
      join public.planes p on p.id = a.plan_id and p.eliminado_en is null
      join public.organizaciones o on o.id = p.organizacion_id
        and o.eliminado_en is null and o.estado = 'activa'
      where a.pais_id = pais.id and a.eliminado_en is null and a.estado = 'cumplida')
  from public.paises pais where pais.activo order by pais.codigo;
$$;


--
-- Name: FUNCTION cifras_publicas(); Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON FUNCTION public.cifras_publicas() IS 'RF91/RF93: cifras por país activo, sin filas ni datos de contacto; organizaciones activas no eliminadas.';


--
-- Name: confirmar_envio_invitado(uuid, uuid, boolean, text); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.confirmar_envio_invitado(p_acceso_id uuid, p_emision_id uuid, p_enviado boolean, p_proveedor_id text DEFAULT NULL::text) RETURNS boolean
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$

declare v_acceso public.accesos_invitado;

begin

  perform private.exigir_admin_invitados();

  select * into v_acceso from public.accesos_invitado where id = p_acceso_id for update;

  if v_acceso.id is null or v_acceso.revocado_en is not null or v_acceso.emision_id <> p_emision_id

    or p_emision_id is null or v_acceso.primer_uso is not null then

    raise exception 'La emisión cambió' using errcode = '40001';

  end if;

  if p_enviado is null or (p_enviado and (p_proveedor_id is null or length(p_proveedor_id) not between 1 and 200)) then

    raise exception 'Envío inválido' using errcode = '22023';

  end if;

  if v_acceso.enviado_en is not null then return true; end if;

  update public.accesos_invitado set estado_envio = case when p_enviado then 'enviado' else 'fallido' end,

    enviado_en = case when p_enviado then clock_timestamp() else null end,

    proveedor_id = case when p_enviado then p_proveedor_id else null end where id = p_acceso_id;

  return true;

end;

$$;


--
-- Name: consultar_registros_invitado(text, text, uuid, uuid, uuid, integer); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.consultar_registros_invitado(p_sesion text, p_categoria text, p_pais_id uuid, p_organizacion_id uuid DEFAULT NULL::uuid, p_plan_id uuid DEFAULT NULL::uuid, p_pagina integer DEFAULT 1) RETURNS jsonb
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$

declare v_datos jsonb;

begin

  perform private.sesion_invitado_vigente(encode(extensions.digest(p_sesion, 'sha256'), 'hex'));

  if p_pagina is null or p_pagina not between 1 and 100000 or p_categoria is null

    or p_categoria not in ('organizaciones', 'planes') then

    raise exception 'Consulta inválida' using errcode = '22023';

  end if;

  if not exists(select 1 from public.paises where id = p_pais_id and activo) then

    raise exception 'No autorizado' using errcode = '42501';

  end if;

  if p_categoria <> 'organizaciones' and not exists(select 1 from public.organizaciones

    where id = p_organizacion_id and pais_id = p_pais_id and estado = 'activa' and eliminado_en is null) then

    raise exception 'No autorizado' using errcode = '42501';

  end if;

  if p_categoria = 'organizaciones' then

    select coalesce(jsonb_agg(f.dato order by f.id), '[]'::jsonb) into v_datos from (

      select o.id, jsonb_build_object('id', o.id, 'nombre', o.nombre, 'tipo', o.tipo,

        'pais', jsonb_build_object('id', p.id, 'codigo', p.codigo, 'nombre', p.nombre),

        'region', o.region, 'comuna', o.comuna, 'descripcion', o.descripcion,

        'publicoObjetivo', o.publico_objetivo, 'beneficiariosAtendidos', o.beneficiarios_atendidos) dato

      from public.organizaciones o join public.paises p on p.id = o.pais_id

      where o.pais_id = p_pais_id and o.estado = 'activa' and o.eliminado_en is null

      order by o.id limit 21 offset (p_pagina - 1) * 20

    ) f;

  elsif p_categoria = 'planes' then

    select coalesce(jsonb_agg(f.dato order by f.id), '[]'::jsonb) into v_datos from (

      select p.id, jsonb_build_object('id', p.id, 'nombre', p.nombre, 'objetivoGeneral', p.objetivo_general,

        'estado', case when a.total = 0 then 'sin_acciones' when a.cumplidas = a.total then 'cumplido'

          when a.iniciadas > 0 then 'en_desarrollo' else 'no_iniciado' end,

        'porcentajeAvance', coalesce(round(100.0 * a.cumplidas / nullif(a.total, 0)), 0)) dato

      from public.planes p cross join lateral (

        select count(*) filter(where estado <> 'cancelada') total,

          count(*) filter(where estado = 'cumplida') cumplidas,

          count(*) filter(where estado in ('cumplida', 'en_desarrollo')) iniciadas

        from public.acciones where plan_id = p.id and eliminado_en is null

      ) a where p.organizacion_id = p_organizacion_id and p.pais_id = p_pais_id and p.eliminado_en is null

      order by p.id limit 21 offset (p_pagina - 1) * 20

    ) f;

  end if;

  return jsonb_build_object('datos', case when jsonb_array_length(v_datos) > 20 then v_datos - 20 else v_datos end,

    'hayMas', jsonb_array_length(v_datos) > 20);

end;

$$;


--
-- Name: consultar_sesion_invitado(text); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.consultar_sesion_invitado(p_sesion text) RETURNS jsonb
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$

begin return private.contexto_acceso_invitado(private.sesion_invitado_vigente(

  encode(extensions.digest(p_sesion, 'sha256'), 'hex'))); end;

$$;


--
-- Name: consumir_enlace_invitado(text, text); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.consumir_enlace_invitado(p_token text, p_sesion text) RETURNS jsonb
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $_$

declare v_acceso public.accesos_invitado; v_ahora timestamptz; v_token_hash text; v_sesion_hash text;

begin

  if p_token is null or p_token !~ '^[a-f0-9]{64}$' or p_sesion is null

    or p_sesion !~ '^[a-f0-9]{64}$' or p_sesion = p_token then

    raise exception 'No autorizado' using errcode = '42501';

  end if;

  -- La API recibe la prueba original: aceptar el hash como bearer permitiría

  -- autenticar usando un hash robado de base/backup sin conocer el secreto.

  v_token_hash := encode(extensions.digest(p_token, 'sha256'), 'hex');

  v_sesion_hash := encode(extensions.digest(p_sesion, 'sha256'), 'hex');

  -- Bloqueo en un solo orden para consumo/revocación/reemisión: solicitud, acceso.

  perform 1 from public.solicitudes_invitado s join public.accesos_invitado a on a.solicitud_id = s.id

    where a.token_hash = v_token_hash and s.estado = 'aprobada' and s.eliminado_en is null for update of s;

  if not found then raise exception 'No autorizado' using errcode = '42501'; end if;

  select * into v_acceso from public.accesos_invitado where token_hash = v_token_hash for update;

  if v_acceso.id is null or v_acceso.primer_uso is not null or v_acceso.revocado_en is not null

    or v_acceso.enviado_en is null or v_acceso.estado_envio <> 'enviado' then

    raise exception 'No autorizado' using errcode = '42501';

  end if;

  v_ahora := clock_timestamp();

  update public.accesos_invitado set primer_uso = v_ahora, vencimiento = v_ahora + interval '24 hours',

    sesion_hash = v_sesion_hash where id = v_acceso.id returning * into v_acceso;

  return private.contexto_acceso_invitado(v_acceso);

end;

$_$;


--
-- Name: controlar_edicion_historicas(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.controlar_edicion_historicas() RETURNS trigger
    LANGUAGE plpgsql
    AS $$

begin



  if old.estado = 'historica' then



    if new.estado <> 'activa' then

      raise exception 'Una organización histórica solo puede reactivarse';

    end if;



    new.archivada_en := null;



  end if;





  return new;



end;

$$;


--
-- Name: crear_acta_completa(uuid, uuid, date, text, text, uuid[], text[], jsonb); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.crear_acta_completa(p_plan_id uuid, p_accion_id uuid, p_fecha date, p_objetivo text, p_notas text, p_asistentes_internos uuid[], p_asistentes_externos text[], p_compromisos jsonb) RETURNS TABLE(acta_id uuid, pais_id uuid)
    LANGUAGE plpgsql
    SET search_path TO 'public'
    AS $$

declare

  v_pais uuid;

  v_acta_id uuid;



  v_compromiso jsonb;

  v_accion_compromiso uuid;

  v_estado public.estado_compromiso;

  v_fecha_limite date;

begin

  -- -------------------------------------------------------------------

  -- Plan

  -- -------------------------------------------------------------------



  select p.pais_id

    into v_pais

  from public.planes p

  where p.id = p_plan_id

    and p.eliminado_en is null;



  if v_pais is null then

    raise exception 'El Plan no existe o ya no está disponible'

      using errcode = '23503';

  end if;



  if not public.puede_escribir_pais(v_pais) then

    raise exception 'No tiene permiso para registrar Actas en este país'

      using errcode = '42501';

  end if;



  -- -------------------------------------------------------------------

  -- RF81 · La fecha no puede ser futura

  -- -------------------------------------------------------------------



  if p_fecha > public.fecha_local_pais(v_pais) then

    raise exception 'La fecha del acta no puede ser futura'

      using errcode = '23514';

  end if;



  -- -------------------------------------------------------------------

  -- Objetivo obligatorio

  -- -------------------------------------------------------------------



  if length(btrim(coalesce(p_objetivo, ''))) < 5 then

    raise exception 'El objetivo debe tener al menos 5 caracteres'

      using errcode = '23514';

  end if;



  -- -------------------------------------------------------------------

  -- Debe existir al menos un asistente

  -- -------------------------------------------------------------------



  if

    cardinality(coalesce(p_asistentes_internos, '{}'::uuid[]))

    +

    cardinality(coalesce(p_asistentes_externos, '{}'::text[]))

    = 0

  then

    raise exception

      'Debe completar todos los campos obligatorios para registrar el Acta'

      using errcode = '23514';

  end if;



  -- -------------------------------------------------------------------

  -- La Acción del Acta, si existe, debe pertenecer al mismo Plan

  -- -------------------------------------------------------------------



  if p_accion_id is not null

     and not exists (

       select 1

       from public.acciones a

       where a.id = p_accion_id

         and a.plan_id = p_plan_id

         and a.eliminado_en is null

     )

  then

    raise exception 'La Acción seleccionada no pertenece al Plan'

      using errcode = '23503';

  end if;



  -- -------------------------------------------------------------------

  -- Asistentes internos válidos

  -- -------------------------------------------------------------------



  if exists (

    select 1

    from unnest(

      coalesce(

        p_asistentes_internos,

        '{}'::uuid[]

      )

    ) as seleccionado(id)

    where not exists (

      select 1

      from public.listar_usuarios_internos_acta() usuario

      where usuario.id = seleccionado.id

    )

  )

  then

    raise exception 'Uno de los asistentes internos no es válido'

      using errcode = '23503';

  end if;



  -- -------------------------------------------------------------------

  -- Externos no pueden venir vacíos

  -- -------------------------------------------------------------------



  if exists (

    select 1

    from unnest(

      coalesce(

        p_asistentes_externos,

        '{}'::text[]

      )

    ) as externo(nombre)

    where btrim(externo.nombre) = ''

  )

  then

    raise exception 'El nombre del asistente externo no puede estar vacío'

      using errcode = '23514';

  end if;



  -- -------------------------------------------------------------------

  -- Crear Acta

  -- -------------------------------------------------------------------



  insert into public.actas (

    plan_id,

    accion_id,

    pais_id,

    fecha,

    objetivo,

    notas,

    creada_por

  )

  values (

    p_plan_id,

    p_accion_id,

    v_pais,

    p_fecha,

    btrim(p_objetivo),

    nullif(btrim(coalesce(p_notas, '')), ''),

    auth.uid()

  )

  returning id

    into v_acta_id;



  -- -------------------------------------------------------------------

  -- Asistentes internos

  -- -------------------------------------------------------------------



    insert into public.acta_asistentes (

    acta_id,

    perfil_id,

    nombre_externo

    )

    select distinct

    v_acta_id,

    seleccionado.id,

    null

    from unnest(

    coalesce(

        p_asistentes_internos,

        '{}'::uuid[]

    )

    ) as seleccionado(id);



  -- -------------------------------------------------------------------

  -- Asistentes externos

  -- -------------------------------------------------------------------



    insert into public.acta_asistentes (

    acta_id,

    perfil_id,

    nombre_externo

    )

    select distinct

    v_acta_id,

    null::uuid,

    btrim(externo.nombre)::text

    from unnest(

    coalesce(

        p_asistentes_externos,

        '{}'::text[]

    )

    ) as externo(nombre);



  -- -------------------------------------------------------------------

  -- Compromisos

  -- -------------------------------------------------------------------



  if jsonb_typeof(

    coalesce(

      p_compromisos,

      '[]'::jsonb

    )

  ) <> 'array'

  then

    raise exception 'Los compromisos deben enviarse como un arreglo'

      using errcode = '23514';

  end if;



  for v_compromiso in

    select value

    from jsonb_array_elements(

      coalesce(

        p_compromisos,

        '[]'::jsonb

      )

    )

  loop

    -- Descripción

    if length(

      btrim(

        coalesce(

          v_compromiso ->> 'descripcion',

          ''

        )

      )

    ) < 5

    then

      raise exception

        'La descripción debe tener al menos 5 caracteres'

        using errcode = '23514';

    end if;



    -- Responsable

    if btrim(

      coalesce(

        v_compromiso ->> 'responsable',

        ''

      )

    ) = ''

    then

      raise exception 'El responsable es obligatorio'

        using errcode = '23514';

    end if;



    -- Contacto

    if btrim(

      coalesce(

        v_compromiso ->> 'contacto',

        ''

      )

    ) = ''

    then

      raise exception 'El contacto es obligatorio'

        using errcode = '23514';

    end if;



    -- Fecha límite

    v_fecha_limite :=

      (v_compromiso ->> 'fecha_limite')::date;



    -- Estado

    if coalesce(

      v_compromiso ->> 'estado',

      'pendiente'

    ) not in (

      'pendiente',

      'cumplido'

    )

    then

      raise exception 'Estado de Compromiso inválido'

        using errcode = '23514';

    end if;



    v_estado :=

      coalesce(

        v_compromiso ->> 'estado',

        'pendiente'

      )::public.estado_compromiso;



    -- Acción opcional del Compromiso

    v_accion_compromiso := null;



    if nullif(

      v_compromiso ->> 'accion_id',

      ''

    ) is not null

    then

      v_accion_compromiso :=

        (v_compromiso ->> 'accion_id')::uuid;



      if not exists (

        select 1

        from public.acciones a

        where a.id = v_accion_compromiso

          and a.plan_id = p_plan_id

          and a.eliminado_en is null

      )

      then

        raise exception

          'La Acción del Compromiso no pertenece al Plan'

          using errcode = '23503';

      end if;

    end if;



    insert into public.compromisos (

      acta_id,

      accion_id,

      pais_id,

      descripcion,

      responsable,

      contacto,

      fecha_limite,

      estado

    )

    values (

      v_acta_id,

      v_accion_compromiso,

      v_pais,

      btrim(

        v_compromiso ->> 'descripcion'

      ),

      btrim(

        v_compromiso ->> 'responsable'

      ),

      btrim(

        v_compromiso ->> 'contacto'

      ),

      v_fecha_limite,

      v_estado

    );

  end loop;



  -- Si cualquier INSERT anterior falla, PostgreSQL revierte todo

  -- automáticamente antes de llegar aquí.



  return query

  select

    v_acta_id,

    v_pais;

end;

$$;


--
-- Name: FUNCTION crear_acta_completa(p_plan_id uuid, p_accion_id uuid, p_fecha date, p_objetivo text, p_notas text, p_asistentes_internos uuid[], p_asistentes_externos text[], p_compromisos jsonb); Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON FUNCTION public.crear_acta_completa(p_plan_id uuid, p_accion_id uuid, p_fecha date, p_objetivo text, p_notas text, p_asistentes_internos uuid[], p_asistentes_externos text[], p_compromisos jsonb) IS 'Crea Acta, asistentes y compromisos en una única operación transaccional (HU16, HU17).';


--
-- Name: crear_coordinador(text, text, uuid, text); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.crear_coordinador(p_correo text, p_nombre text, p_pais_id uuid, p_password text) RETURNS uuid
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public', 'extensions'
    AS $_$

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

$_$;


--
-- Name: crear_evidencia_con_consentimiento(uuid, uuid, public.origen_evidencia, uuid, text, text, text, text, bigint, boolean, boolean, text, boolean); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.crear_evidencia_con_consentimiento(p_id uuid, p_pais_id uuid, p_origen_tipo public.origen_evidencia, p_origen_id uuid, p_descripcion text, p_nombre_archivo text, p_ruta_storage text, p_mime_type text, p_tamano_bytes bigint, p_publicable boolean, p_incluye_personas boolean, p_declaracion text, p_incluye_menores boolean) RETURNS uuid
    LANGUAGE plpgsql
    SET search_path TO 'public'
    AS $$

declare

  v_usuario uuid := auth.uid();

begin

  if v_usuario is null then

    raise exception 'Sesion requerida' using errcode = '42501';

  end if;



  if (p_incluye_personas or p_publicable)

     and nullif(btrim(p_declaracion), '') is null then

    raise exception 'La declaracion de consentimiento es obligatoria'

      using errcode = '23514';

  end if;



  insert into public.evidencias (

    id, pais_id, origen_tipo, origen_id, descripcion, nombre_archivo,

    ruta_storage, mime_type, tamano_bytes, publicable, subida_por

  ) values (

    p_id, p_pais_id, p_origen_tipo, p_origen_id, p_descripcion,

    p_nombre_archivo, p_ruta_storage, p_mime_type, p_tamano_bytes,

    false, v_usuario

  );



  if p_incluye_personas or p_publicable then

    insert into public.consentimientos (

      evidencia_id, declaracion, incluye_menores, declarado_por

    ) values (

      p_id, btrim(p_declaracion), coalesce(p_incluye_menores, false), v_usuario

    );

  end if;



  if p_publicable then

    update public.evidencias

       set publicable = true

     where id = p_id;

  end if;



  return p_id;

end;

$$;


--
-- Name: decidir_solicitud_invitado(uuid, text, text, uuid); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.decidir_solicitud_invitado(p_solicitud_id uuid, p_decision text, p_token_hash text, p_emision_id uuid) RETURNS jsonb
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $_$

declare v_solicitud public.solicitudes_invitado; v_id uuid;

begin

  perform private.exigir_admin_invitados();

  if p_decision is null or p_decision not in ('aprobar', 'rechazar') or p_token_hash is null

    or p_token_hash !~ '^[a-f0-9]{64}$' or p_emision_id is null then

    raise exception 'Decisión inválida' using errcode = '22023';

  end if;

  select * into v_solicitud from public.solicitudes_invitado where id = p_solicitud_id and eliminado_en is null for update;

  if v_solicitud.id is null or v_solicitud.estado <> 'pendiente' then

    raise exception 'La solicitud cambió' using errcode = '40001';

  end if;

  update public.solicitudes_invitado set estado = case when p_decision = 'aprobar' then 'aprobada'::public.estado_solicitud_invitado

    else 'rechazada'::public.estado_solicitud_invitado end, revisada_por = auth.uid(),

    revisada_en = clock_timestamp(), actualizado_en = clock_timestamp() where id = p_solicitud_id;

  if p_decision = 'rechazar' then return null; end if;

  insert into public.accesos_invitado(solicitud_id, token_hash, emision_id)

    values(p_solicitud_id, p_token_hash, p_emision_id) returning id into v_id;

  return jsonb_build_object('accesoId', v_id, 'emisionId', p_emision_id, 'solicitudId', p_solicitud_id,

    'nombre', v_solicitud.solicitante_nombre, 'correo', v_solicitud.solicitante_email);

end;

$_$;


--
-- Name: donacion_bloquear_contexto_archivo(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.donacion_bloquear_contexto_archivo() RETURNS trigger
    LANGUAGE plpgsql
    SET search_path TO ''
    AS $$

declare v_id uuid;

begin

  if tg_table_name = 'evidencias' then

    if new.origen_tipo <> 'donacion' then return new; end if;

    v_id := new.origen_id;

  else

    v_id := new.donacion_id;

  end if;

  -- RLS sigue actuando: SECURITY INVOKER, sin cliente privilegiado.

  perform id from public.donaciones where id = v_id for update;

  if not found then

    raise exception 'La Donación no existe o no se puede modificar.' using errcode = '42501';

  end if;

  return new;

end;

$$;


--
-- Name: donacion_conservar_contexto_archivos(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.donacion_conservar_contexto_archivos() RETURNS trigger
    LANGUAGE plpgsql
    SET search_path TO ''
    AS $$

begin

  if new.organizacion_id is distinct from old.organizacion_id and (

    exists(select 1 from public.donacion_respaldos where donacion_id = old.id)

    or exists(select 1 from public.evidencias where origen_tipo = 'donacion' and origen_id = old.id)

  ) then

    raise exception 'La Donación tiene archivos asociados; su contexto debe conservarse.' using errcode = '23514';

  end if;

  return new;

end;

$$;


--
-- Name: es_administrador(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.es_administrador() RETURNS boolean
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
  select coalesce((select rol = 'administrador' from public.perfil_actual()), false);
$$;


--
-- Name: FUNCTION es_administrador(); Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON FUNCTION public.es_administrador() IS 'Verdadero solo para la cuenta activa con rol administrador (RF68).';


--
-- Name: es_personal_fge(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.es_personal_fge() RETURNS boolean
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO 'public'
    AS $$

  select coalesce((select rol in ('coordinador', 'administrador') from public.perfil_actual()), false);

$$;


--
-- Name: FUNCTION es_personal_fge(); Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON FUNCTION public.es_personal_fge() IS 'Verdadero para Coordinador o Administrador activos. El Invitado queda fuera de los datos personales (RF70).';


--
-- Name: estado_bloqueo_login(text); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.estado_bloqueo_login(p_correo text) RETURNS TABLE(fallidos integer, bloqueado_hasta timestamp with time zone)
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO 'public'
    AS $$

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


--
-- Name: f_unaccent(text); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.f_unaccent(text) RETURNS text
    LANGUAGE sql IMMUTABLE STRICT
    SET search_path TO 'public', 'extensions'
    AS $_$

  select extensions.unaccent('extensions.unaccent', $1);

$_$;


--
-- Name: fecha_local_pais(uuid); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.fecha_local_pais(p_pais_id uuid) RETURNS date
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
  select (now() at time zone coalesce(
    (select zona_horaria from public.paises where id = p_pais_id),
    'UTC'
  ))::date;
$$;


--
-- Name: guardar_programa(uuid, text, text, text, text, text, text, text, jsonb); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.guardar_programa(p_id uuid, p_nombre text, p_objetivo_general text, p_objetivos_especificos text, p_descripcion text, p_resultados_esperados text, p_referencias_ods_esg text, p_imagen_url text, p_lineas jsonb) RETURNS uuid
    LANGUAGE plpgsql
    SET search_path TO 'public'
    AS $$

declare

  v_id uuid := coalesce(p_id, gen_random_uuid());

  v_linea jsonb;

  v_linea_id uuid;

  v_ids_conservados uuid[] := array[]::uuid[];

begin

  if not public.es_administrador() then

    raise exception 'Solo el Administrador puede gestionar Programas';

  end if;

  if p_lineas is null or jsonb_typeof(p_lineas) <> 'array' or jsonb_array_length(p_lineas) = 0 then

    raise exception 'El Programa debe incluir al menos una linea de accion';

  end if;



  insert into public.programas (

    id, nombre, objetivo_general, objetivos_especificos, descripcion,

    resultados_esperados, referencias_ods_esg, imagen_url

  )

  values (

    v_id, trim(p_nombre), trim(p_objetivo_general), trim(p_objetivos_especificos),

    trim(p_descripcion), trim(p_resultados_esperados), nullif(trim(p_referencias_ods_esg), ''),

    nullif(trim(p_imagen_url), '')

  )

  on conflict (id) do update set

    nombre = excluded.nombre,

    objetivo_general = excluded.objetivo_general,

    objetivos_especificos = excluded.objetivos_especificos,

    descripcion = excluded.descripcion,

    resultados_esperados = excluded.resultados_esperados,

    referencias_ods_esg = excluded.referencias_ods_esg,

    imagen_url = coalesce(excluded.imagen_url, public.programas.imagen_url),

    actualizado_en = now();



  for v_linea in select value from jsonb_array_elements(p_lineas)

  loop

    v_linea_id := nullif(v_linea->>'id', '')::uuid;



    if v_linea_id is null then

      insert into public.lineas_accion (

        programa_id, nombre, resultado_esperado, orden

      ) values (

        v_id,

        trim(v_linea->>'nombre'),

        trim(v_linea->>'resultadoEsperado'),

        (v_linea->>'orden')::smallint

      )

      returning id into v_linea_id;

    else

      update public.lineas_accion set

        nombre = trim(v_linea->>'nombre'),

        resultado_esperado = trim(v_linea->>'resultadoEsperado'),

        orden = (v_linea->>'orden')::smallint,

        eliminado_en = null,

        actualizado_en = now()

      where id = v_linea_id and programa_id = v_id;



      if not found then

        raise exception 'Una linea no pertenece al Programa indicado';

      end if;

    end if;



    v_ids_conservados := array_append(v_ids_conservados, v_linea_id);

  end loop;



  update public.lineas_accion

  set eliminado_en = now(), actualizado_en = now()

  where programa_id = v_id

    and eliminado_en is null

    and not (id = any(v_ids_conservados));



  return v_id;

end;

$$;


--
-- Name: heredar_pais(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.heredar_pais() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $_$

declare

  v_fila  jsonb := to_jsonb(new);

  v_padre uuid;

  v_pais  uuid;

  i       integer := 0;

begin

  while i < tg_nargs loop

    v_padre := (v_fila ->> tg_argv[i + 1])::uuid;



    if v_padre is not null then

      execute format('select pais_id from public.%I where id = $1', tg_argv[i])

        into v_pais

        using v_padre;



      if v_pais is null then

        raise exception 'El registro padre (%.%) no existe', tg_argv[i], v_padre

          using errcode = '23503';

      end if;



      new.pais_id := v_pais;

      return new;

    end if;



    i := i + 2;

  end loop;



  return new;

end;

$_$;


--
-- Name: FUNCTION heredar_pais(); Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON FUNCTION public.heredar_pais() IS 'Trigger BEFORE: fija pais_id desde el registro padre para que RLS evalue el pais real (RNF38).';


--
-- Name: heredar_pais_evidencia(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.heredar_pais_evidencia() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$

declare

  v_pais uuid;

begin

  v_pais := public.pais_de_origen_evidencia(new.origen_tipo, new.origen_id);



  if v_pais is null then

    raise exception 'El registro de origen de la evidencia (% %) no existe', new.origen_tipo, new.origen_id

      using errcode = '23503';

  end if;



  new.pais_id := v_pais;

  return new;

end;

$$;


--
-- Name: FUNCTION heredar_pais_evidencia(); Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON FUNCTION public.heredar_pais_evidencia() IS 'Trigger BEFORE: valida que el origen de la evidencia exista y fija su pais desde el (RF47, RNF38).';


--
-- Name: incrementar_version(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.incrementar_version() RETURNS trigger
    LANGUAGE plpgsql
    AS $$

begin

  new.version        := old.version + 1;

  new.actualizado_en := now();

  return new;

end;

$$;


--
-- Name: FUNCTION incrementar_version(); Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON FUNCTION public.incrementar_version() IS 'Trigger BEFORE UPDATE: version = anterior + 1 y actualizado_en = now(), ignore lo que envie el cliente (RNF22).';


--
-- Name: incrementar_version_evidencia(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.incrementar_version_evidencia() RETURNS trigger
    LANGUAGE plpgsql
    AS $$

begin

  new.version := old.version + 1;

  return new;

end;

$$;


--
-- Name: listar_cotizaciones(text, uuid, integer, integer); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.listar_cotizaciones(p_estado text DEFAULT NULL::text, p_pais_id uuid DEFAULT NULL::uuid, p_pagina integer DEFAULT 1, p_limite integer DEFAULT 20) RETURNS jsonb
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$

declare

  v_perfil public.perfiles;

  v_pais_id uuid;

  v_pagina integer := greatest(coalesce(p_pagina, 1), 1);

  v_limite integer := least(greatest(coalesce(p_limite, 20), 1), 50);

  v_resultado jsonb;

begin

  v_perfil := public.perfil_actual();

  if v_perfil.id is null or v_perfil.rol not in ('administrador', 'coordinador') then

    raise exception using errcode = '42501', message = 'No autorizado';

  end if;

  if p_estado is not null and p_estado not in ('solicitada', 'en_gestion', 'cotizada', 'cerrada', 'rechazada') then

    raise exception using errcode = '22023', message = 'Estado inválido';

  end if;



  if v_perfil.rol = 'coordinador' then

    v_pais_id := v_perfil.pais_id;

    if p_pais_id is not null and p_pais_id <> v_pais_id then

      raise exception using errcode = '42501', message = 'No puedes consultar otro país';

    end if;

  else

    v_pais_id := p_pais_id;

  end if;



  with filas as (

    select

      s.id, s.organizacion_id, o.nombre as organizacion_nombre, s.pais_id,

      p.codigo as pais_codigo, p.nombre as pais_nombre,

      s.remitente_nombre, s.remitente_email, s.remitente_telefono,

      s.producto, s.mensaje, s.cantidad_estimada, s.estado::text,

      s.gestionada_por, g.nombre as gestionada_por_nombre,

      s.creado_en, s.actualizado_en, s.eliminado_en

    from public.solicitudes_cotizacion s

    join public.paises p on p.id = s.pais_id

    left join public.organizaciones o on o.id = s.organizacion_id

    left join public.perfiles g on g.id = s.gestionada_por

    where s.eliminado_en is null

      and (p_estado is null or s.estado::text = p_estado)

      and (v_pais_id is null or s.pais_id = v_pais_id)

  )

  select jsonb_build_object(

    'solicitudes', coalesce((

      select jsonb_agg(to_jsonb(pagina) order by pagina.creado_en desc, pagina.id desc)

      from (

        select * from filas

        order by creado_en desc, id desc

        limit v_limite offset (v_pagina - 1) * v_limite

      ) pagina

    ), '[]'::jsonb),

    'hayMas', exists (

      select 1 from filas

      offset v_pagina * v_limite limit 1

    )

  ) into v_resultado;



  return v_resultado;

end;

$$;


--
-- Name: listar_multimedia_publica(uuid, integer); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.listar_multimedia_publica(p_despues uuid DEFAULT NULL::uuid, p_limite integer DEFAULT 24) RETURNS TABLE(id uuid, "tipoArchivo" text)
    LANGUAGE plpgsql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
begin
  if p_limite is null or p_limite < 1 or p_limite > 100 then
    raise exception 'Página inválida' using errcode = '22023';
  end if;
  return query select e.id,
    case when e.mime_type = 'video/mp4' then 'video' else 'imagen' end
    from public.multimedia_publica_vigente() e
    where p_despues is null or e.id > p_despues
    order by e.id limit p_limite;
end;
$$;


--
-- Name: FUNCTION listar_multimedia_publica(p_despues uuid, p_limite integer); Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON FUNCTION public.listar_multimedia_publica(p_despues uuid, p_limite integer) IS 'RF84/RF93: metadatos mínimos, consentimiento y publicación actuales; paginación por ID.';


--
-- Name: listar_organizaciones_cotizacion(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.listar_organizaciones_cotizacion() RETURNS jsonb
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$

  select coalesce(

    jsonb_agg(

      jsonb_build_object(

        'id', o.id,

        'nombre', o.nombre,

        'paisId', o.pais_id,

        'paisCodigo', p.codigo,

        'paisNombre', p.nombre

      ) order by p.codigo, o.nombre, o.id

    ),

    '[]'::jsonb

  )

  from public.organizaciones o

  join public.paises p on p.id = o.pais_id

  where o.estado = 'activa'

    and o.eliminado_en is null

    and p.activo;

$$;


--
-- Name: listar_productos_cotizacion(uuid); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.listar_productos_cotizacion(p_pais_id uuid DEFAULT NULL::uuid) RETURNS jsonb
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$

  select coalesce(jsonb_agg(jsonb_build_object(

    'id', pc.id,

    'organizacionId', pc.organizacion_id,

    'organizacionNombre', o.nombre,

    'paisId', pc.pais_id,

    'paisCodigo', p.codigo,

    'paisNombre', p.nombre,

    'nombre', pc.nombre,

    'descripcion', pc.descripcion,

    'unidad', pc.unidad,

    'precioReferencial', pc.precio_referencial

  ) order by p.codigo, o.nombre, pc.nombre, pc.id), '[]'::jsonb)

  from public.productos_cotizacion pc

  join public.organizaciones o on o.id = pc.organizacion_id and o.estado = 'activa' and o.eliminado_en is null

  join public.paises p on p.id = pc.pais_id and p.activo

  where pc.activo and pc.eliminado_en is null and (p_pais_id is null or pc.pais_id = p_pais_id);

$$;


--
-- Name: listar_solicitudes_invitado(text, integer); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.listar_solicitudes_invitado(p_estado text DEFAULT NULL::text, p_pagina integer DEFAULT 1) RETURNS jsonb
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$

declare v_datos jsonb;

begin

  perform private.exigir_admin_invitados();

  if p_pagina is null or p_pagina not between 1 and 100000 or

    (p_estado is not null and p_estado not in ('pendiente', 'aprobada', 'rechazada', 'revocada')) then

    raise exception 'Filtro inválido' using errcode = '22023';

  end if;

  select coalesce(jsonb_agg(f.dato order by f.creado_en desc, f.id), '[]'::jsonb) into v_datos from (

    select s.id, s.creado_en, jsonb_build_object('id', s.id, 'nombre', s.solicitante_nombre,

      'correo', s.solicitante_email, 'institucion', s.institucion, 'motivo', s.motivo, 'estado', s.estado,

      'creadoEn', s.creado_en, 'revisadaEn', s.revisada_en, 'revisadaPor', s.revisada_por,

      'acceso', case when a.id is null then null else jsonb_build_object('id', a.id,

        'primerUso', a.primer_uso, 'vencimiento', a.vencimiento, 'revocadoEn', a.revocado_en,

        'enviadoEn', a.enviado_en, 'estadoEnvio', a.estado_envio) end) dato

    from public.solicitudes_invitado s left join lateral (

      select a.* from public.accesos_invitado a where a.solicitud_id = s.id order by a.creado_en desc, a.id limit 1

    ) a on true where s.eliminado_en is null and (p_estado is null or s.estado::text = p_estado)

    order by s.creado_en desc, s.id limit 21 offset (p_pagina - 1) * 20

  ) f;

  return jsonb_build_object('solicitudes', case when jsonb_array_length(v_datos) > 20 then v_datos - 20 else v_datos end,

    'hayMas', jsonb_array_length(v_datos) > 20);

end;

$$;


--
-- Name: listar_usuarios_internos_acta(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.listar_usuarios_internos_acta() RETURNS TABLE(id uuid, nombre text, correo text)
    LANGUAGE plpgsql STABLE SECURITY DEFINER
    SET search_path TO 'public'
    AS $$

begin

  if not public.es_personal_fge() then

    raise exception 'Solo el personal interno puede consultar asistentes'

      using errcode = '42501';

  end if;



  return query

  select

    p.id,

    p.nombre,

    p.correo

  from public.perfiles p

  where p.activo = true

    and p.rol in ('administrador', 'coordinador')

  order by p.nombre;

end;

$$;


--
-- Name: FUNCTION listar_usuarios_internos_acta(); Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON FUNCTION public.listar_usuarios_internos_acta() IS 'Usuarios internos activos disponibles para el selector múltiple de asistentes de Actas (HU16, RF41).';


--
-- Name: evidencias; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.evidencias (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    pais_id uuid NOT NULL,
    origen_tipo public.origen_evidencia NOT NULL,
    origen_id uuid NOT NULL,
    descripcion text NOT NULL,
    nombre_archivo text NOT NULL,
    ruta_storage text NOT NULL,
    mime_type text NOT NULL,
    tamano_bytes bigint NOT NULL,
    publicable boolean DEFAULT false NOT NULL,
    subida_por uuid NOT NULL,
    creado_en timestamp with time zone DEFAULT now() NOT NULL,
    eliminado_en timestamp with time zone,
    version integer DEFAULT 1 NOT NULL,
    CONSTRAINT evidencias_tamano_positivo CHECK ((tamano_bytes > 0)),
    CONSTRAINT evidencias_version_positiva CHECK ((version > 0))
);


--
-- Name: TABLE evidencias; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON TABLE public.evidencias IS 'Metadatos de cada adjunto (RF47). El binario vive en Storage y se sirve con URL firmada de 5 minutos (RNF39).';


--
-- Name: multimedia_publica_vigente(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.multimedia_publica_vigente() RETURNS SETOF public.evidencias
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
  select e.* from public.evidencias e
  join public.paises pais on pais.id = e.pais_id and pais.activo
  join public.organizaciones o
    on o.id = public.organizacion_de_origen_evidencia(e.origen_tipo, e.origen_id)
   and o.eliminado_en is null and o.estado = 'activa'
  where e.publicable and e.eliminado_en is null
    and e.mime_type in ('image/webp', 'image/jpeg', 'image/png', 'video/mp4')
    and exists (select 1 from public.consentimientos c where c.evidencia_id = e.id and c.revocado_en is null)
    and split_part(e.ruta_storage, '/', 2) = o.id::text
    and case e.origen_tipo
      when 'plan' then exists (select 1 from public.planes p
        where p.id = e.origen_id and p.eliminado_en is null)
      when 'accion' then exists (select 1 from public.acciones a
        join public.planes p on p.id = a.plan_id and p.eliminado_en is null
        where a.id = e.origen_id and a.eliminado_en is null)
      when 'acta' then exists (select 1 from public.actas a
        join public.planes p on p.id = a.plan_id and p.eliminado_en is null
        where a.id = e.origen_id and a.eliminado_en is null
          and (a.accion_id is null or exists (select 1 from public.acciones ac
            where ac.id = a.accion_id and ac.eliminado_en is null)))
      when 'donacion' then exists (select 1 from public.donaciones d
        where d.id = e.origen_id and d.eliminado_en is null)
    end;
$$;


--
-- Name: nombres_personal(uuid[]); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.nombres_personal(p_ids uuid[]) RETURNS TABLE(id uuid, nombre text)
    LANGUAGE plpgsql STABLE SECURITY DEFINER
    SET search_path TO 'public'
    AS $$

begin

  if not public.es_personal_fge() then

    raise exception 'Solo el personal interno consulta autores'

      using errcode = '42501';

  end if;



  return query

  select p.id, p.nombre

    from public.perfiles p

   where p.id = any (p_ids)

     and p.rol in ('administrador', 'coordinador');

end;

$$;


--
-- Name: FUNCTION nombres_personal(p_ids uuid[]); Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON FUNCTION public.nombres_personal(p_ids uuid[]) IS 'Id y nombre del personal interno indicado, para mostrar autoria (RF47, RF98). Solo para Coordinador y Administrador.';


--
-- Name: objeto_evidencia_registrado(text); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.objeto_evidencia_registrado(p_nombre text) RETURNS boolean
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO 'public'
    AS $$

  select exists (select 1 from public.evidencias where ruta_storage = p_nombre);

$$;


--
-- Name: organizacion_de_origen_evidencia(public.origen_evidencia, uuid); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.organizacion_de_origen_evidencia(p_tipo public.origen_evidencia, p_id uuid) RETURNS uuid
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO 'public'
    AS $$

  select case p_tipo

    when 'accion'   then (select p.organizacion_id from public.acciones a

                            join public.planes p on p.id = a.plan_id where a.id = p_id)

    when 'acta'     then (select p.organizacion_id from public.actas ac

                            join public.planes p on p.id = ac.plan_id where ac.id = p_id)

    when 'plan'     then (select organizacion_id from public.planes where id = p_id)

    when 'donacion' then (select organizacion_id from public.donaciones where id = p_id)

  end;

$$;


--
-- Name: FUNCTION organizacion_de_origen_evidencia(p_tipo public.origen_evidencia, p_id uuid); Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON FUNCTION public.organizacion_de_origen_evidencia(p_tipo public.origen_evidencia, p_id uuid) IS 'Organizacion a la que pertenece el origen de una evidencia (accion, acta, plan o donacion).';


--
-- Name: pais_de_accion(uuid); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.pais_de_accion(p_accion_id uuid) RETURNS uuid
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO 'public'
    AS $$

  select pais_id from public.acciones where id = p_accion_id;

$$;


--
-- Name: pais_de_acta(uuid); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.pais_de_acta(p_acta_id uuid) RETURNS uuid
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO 'public'
    AS $$

  select pais_id from public.actas where id = p_acta_id;

$$;


--
-- Name: pais_de_diagnostico(uuid); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.pais_de_diagnostico(p_diagnostico_id uuid) RETURNS uuid
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO 'public'
    AS $$

  select pais_id from public.diagnosticos where id = p_diagnostico_id;

$$;


--
-- Name: pais_de_donacion(uuid); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.pais_de_donacion(p_donacion_id uuid) RETURNS uuid
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO 'public'
    AS $$

  select pais_id from public.donaciones where id = p_donacion_id;

$$;


--
-- Name: pais_de_evidencia(uuid); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.pais_de_evidencia(p_evidencia_id uuid) RETURNS uuid
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO 'public'
    AS $$

  select pais_id from public.evidencias where id = p_evidencia_id;

$$;


--
-- Name: pais_de_expediente(uuid); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.pais_de_expediente(p_expediente_id uuid) RETURNS uuid
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO 'public'
    AS $$

  select pais_id

  from public.expedientes_legales

  where id = p_expediente_id;

$$;


--
-- Name: FUNCTION pais_de_expediente(p_expediente_id uuid); Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON FUNCTION public.pais_de_expediente(p_expediente_id uuid) IS 'Pais de un expediente legal. Utilizado por las politicas RLS de documentos_legales.';


--
-- Name: pais_de_organizacion(uuid); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.pais_de_organizacion(p_organizacion_id uuid) RETURNS uuid
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO 'public'
    AS $$

  select pais_id from public.organizaciones where id = p_organizacion_id;

$$;


--
-- Name: FUNCTION pais_de_organizacion(p_organizacion_id uuid); Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON FUNCTION public.pais_de_organizacion(p_organizacion_id uuid) IS 'Pais al que pertenece una Organizacion. La usan las politicas de las tablas de asociacion, que no llevan pais_id propio.';


--
-- Name: pais_de_origen_evidencia(public.origen_evidencia, uuid); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.pais_de_origen_evidencia(p_tipo public.origen_evidencia, p_id uuid) RETURNS uuid
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO 'public'
    AS $$

  select case p_tipo

    when 'accion'   then (select pais_id from public.acciones   where id = p_id)

    when 'acta'     then (select pais_id from public.actas      where id = p_id)

    when 'plan'     then (select pais_id from public.planes     where id = p_id)

    when 'donacion' then (select pais_id from public.donaciones where id = p_id)

  end;

$$;


--
-- Name: paises_operables(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.paises_operables() RETURNS TABLE(id uuid, codigo text, nombre text, zona_horaria text, es_principal boolean)
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO 'public'
    AS $$

  with perfil as (

    select rol, pais_id

    from public.perfiles

    where id = auth.uid() and activo

  )

  select

    p.id,

    p.codigo,

    p.nombre,

    p.zona_horaria,

    p.id = perfil.pais_id as es_principal

  from public.paises p

  cross join perfil

  where p.activo

    and (

      perfil.rol = 'administrador'

      or (

        perfil.rol = 'coordinador'

        and (

          p.id = perfil.pais_id

          or exists (

            select 1

            from public.cobertura_temporal c

            where c.coordinador_id = auth.uid()

              and c.pais_id = p.id

              and c.revocada_en is null

              and public.fecha_local_pais(p.id) between c.desde and c.hasta

          )

        )

      )

    )

  order by es_principal desc, p.nombre;

$$;


--
-- Name: perfiles; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.perfiles (
    id uuid NOT NULL,
    rol public.rol_usuario NOT NULL,
    pais_id uuid,
    nombre text NOT NULL,
    correo text NOT NULL,
    activo boolean DEFAULT true NOT NULL,
    creado_en timestamp with time zone DEFAULT now() NOT NULL,
    actualizado_en timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT perfiles_coordinador_con_pais CHECK (((rol <> 'coordinador'::public.rol_usuario) OR (pais_id IS NOT NULL)))
);


--
-- Name: TABLE perfiles; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON TABLE public.perfiles IS 'Rol y pais de cada usuario (RF03). La cuenta de Administrador es unica (RF68).';


--
-- Name: perfil_actual(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.perfil_actual() RETURNS public.perfiles
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
  select p.*
  from public.perfiles p
  where p.id = auth.uid()
    and p.activo;
$$;


--
-- Name: FUNCTION perfil_actual(); Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON FUNCTION public.perfil_actual() IS 'Perfil activo del usuario en sesion, o NULL. Base de las demas funciones de acceso.';


--
-- Name: preparar_acceso_evidencia(uuid); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.preparar_acceso_evidencia(p_evidencia_id uuid) RETURNS TABLE(ruta_storage text, mime_type text)
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$

declare

  v_perfil     public.perfiles;

  v_ruta       text;

  v_mime       text;

  v_pais       uuid;

  v_publicable boolean;

  v_ip         text;

begin

  v_perfil := public.perfil_actual();

  if v_perfil.id is null then

    raise exception 'No autorizado' using errcode = '42501';

  end if;



  select e.ruta_storage, e.mime_type, e.pais_id, e.publicable

    into v_ruta, v_mime, v_pais, v_publicable

    from public.evidencias e

   where e.id = p_evidencia_id

     and e.eliminado_en is null;



  -- Inexistente o sin permiso responden igual: no se revela que existe.

  if v_ruta is null

     or not public.puede_leer_pais(v_pais)

     or not (v_publicable or public.es_personal_fge()) then

    raise exception 'No autorizado' using errcode = '42501';

  end if;



  -- IP original, con el mismo criterio de registrar_auditoria().

  v_ip := nullif(trim(split_part(

            coalesce(current_setting('request.headers', true)::json ->> 'x-forwarded-for', ''),

            ',', 1)), '');

  begin

    perform v_ip::inet;

  exception

    when others then v_ip := null;

  end;



  -- RF97: quien abrio que archivo y cuando.

  insert into public.auditoria (usuario_id, rol, pais_id, ip, operacion, tabla, registro_id, datos_anteriores, datos_nuevos)

  values (v_perfil.id, v_perfil.rol, v_pais, v_ip::inet, 'acceso', 'evidencias', p_evidencia_id, null,

          jsonb_build_object('mime_type', v_mime, 'publicable', v_publicable));



  return query select v_ruta, v_mime;

end;

$$;


--
-- Name: FUNCTION preparar_acceso_evidencia(p_evidencia_id uuid); Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON FUNCTION public.preparar_acceso_evidencia(p_evidencia_id uuid) IS 'Comprueba el permiso, registra el acceso en la auditoria (RF97) y devuelve la ruta para firmar la descarga.';


--
-- Name: preparar_acceso_evidencia_publica(uuid); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.preparar_acceso_evidencia_publica(p_evidencia_id uuid) RETURNS TABLE(ruta_storage text, mime_type text)
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare v_evidencia public.evidencias;
begin
  select e.* into v_evidencia from public.multimedia_publica_vigente() e
    where e.id = p_evidencia_id;
  if v_evidencia.id is null then
    raise exception 'Archivo no disponible' using errcode = '42501';
  end if;
  -- RF97: el visitante no tiene perfil; se registra el ámbito público sin inventar identidad.
  insert into public.auditoria (usuario_id, rol, pais_id, operacion, tabla, registro_id, datos_nuevos)
  values (null, null, v_evidencia.pais_id, 'acceso', 'evidencias', v_evidencia.id,
    jsonb_build_object('ambito', 'publico', 'mime_type', v_evidencia.mime_type));
  return query select v_evidencia.ruta_storage, v_evidencia.mime_type;
end;
$$;


--
-- Name: FUNCTION preparar_acceso_evidencia_publica(p_evidencia_id uuid); Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON FUNCTION public.preparar_acceso_evidencia_publica(p_evidencia_id uuid) IS 'RF84/RF97: autorización y auditoría antes de la firma pública de hasta 300 segundos en Edge.';


--
-- Name: preparar_descarga_documento_legal(uuid); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.preparar_descarga_documento_legal(p_documento_id uuid) RETURNS TABLE(ruta_storage text, tipo public.tipo_documento_legal, pais_id uuid)
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$

declare

  v_perfil public.perfiles;

  v_ruta text;

  v_tipo public.tipo_documento_legal;

  v_pais_id uuid;

  v_ip text;

begin



  -- Usuario activo.

  v_perfil := public.perfil_actual();



  if v_perfil.id is null

     or v_perfil.rol not in ('administrador', 'coordinador')

  then

    raise exception 'No autorizado'

      using errcode = '42501';

  end if;





  -- Documento existente, vigente y efectivamente cargado.

  select

    d.ruta_storage,

    d.tipo,

    e.pais_id

  into

    v_ruta,

    v_tipo,

    v_pais_id

  from public.documentos_legales d

  join public.expedientes_legales e

    on e.id = d.expediente_id

  where d.id = p_documento_id

    and d.eliminado_en is null

    and e.eliminado_en is null

    and d.estado = 'cargado'

    and d.ruta_storage is not null;





  if v_ruta is null then

    raise exception 'Documento legal no disponible'

      using errcode = 'P0002';

  end if;





  if not public.puede_leer_legal(v_pais_id) then

    raise exception 'No autorizado'

      using errcode = '42501';

  end if;





  -- IP original, siguiendo el mismo criterio de registrar_auditoria().

  v_ip := nullif(

    trim(

      split_part(

        coalesce(

          current_setting(

            'request.headers',

            true

          )::json ->> 'x-forwarded-for',

          ''

        ),

        ',',

        1

      )

    ),

    ''

  );



  begin

    perform v_ip::inet;

  exception

    when others then

      v_ip := null;

  end;





  -- RF77.

  insert into public.auditoria (

    usuario_id,

    rol,

    pais_id,

    ip,

    operacion,

    tabla,

    registro_id,

    datos_anteriores,

    datos_nuevos

  )

  values (

    v_perfil.id,

    v_perfil.rol,

    v_pais_id,

    v_ip::inet,

    'descarga',

    'documentos_legales',

    p_documento_id,

    null,

    jsonb_build_object(

      'tipo_documento',

      v_tipo

    )

  );





  return query

  select

    v_ruta,

    v_tipo,

    v_pais_id;

end;

$$;


--
-- Name: FUNCTION preparar_descarga_documento_legal(p_documento_id uuid); Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON FUNCTION public.preparar_descarga_documento_legal(p_documento_id uuid) IS 'RF77: autoriza una descarga legal, registra el evento en auditoria y devuelve la ruta privada del archivo.';


--
-- Name: propagar_pais_evidencias(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.propagar_pais_evidencias() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$

begin

  if new.pais_id is distinct from old.pais_id then

    update public.evidencias

       set pais_id = new.pais_id

     where origen_id = new.id

       and origen_tipo = case tg_table_name

                           when 'acciones'   then 'accion'::public.origen_evidencia

                           when 'actas'      then 'acta'::public.origen_evidencia

                           when 'planes'     then 'plan'::public.origen_evidencia

                           when 'donaciones' then 'donacion'::public.origen_evidencia

                         end;

  end if;

  return new;

end;

$$;


--
-- Name: propagar_pais_organizacion(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.propagar_pais_organizacion() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$

begin

  if new.pais_id is distinct from old.pais_id then

    update public.planes set pais_id = new.pais_id where organizacion_id = new.id;

    update public.diagnosticos set pais_id = new.pais_id where organizacion_id = new.id;

    update public.expedientes_legales set pais_id = new.pais_id where organizacion_id = new.id;

    update public.donaciones set pais_id = new.pais_id where organizacion_id = new.id;

  end if;

  return new;

end;

$$;


--
-- Name: propagar_pais_origen_compromiso(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.propagar_pais_origen_compromiso() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$

begin

  if new.pais_id is distinct from old.pais_id then

    if tg_table_name = 'actas' then

      update public.compromisos set pais_id = new.pais_id where acta_id = new.id;

    else

      update public.compromisos set pais_id = new.pais_id where accion_id = new.id and acta_id is null;

    end if;

  end if;

  return new;

end;

$$;


--
-- Name: propagar_pais_plan(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.propagar_pais_plan() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$

begin

  if new.pais_id is distinct from old.pais_id then

    update public.acciones set pais_id = new.pais_id where plan_id = new.id;

    update public.actas set pais_id = new.pais_id where plan_id = new.id;

  end if;

  return new;

end;

$$;


--
-- Name: proteger_ultimo_administrador(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.proteger_ultimo_administrador() RETURNS trigger
    LANGUAGE plpgsql
    SET search_path TO 'public'
    AS $$

begin

  -- Solo interesa la fila que deja de ser un Administrador activo.

  if old.rol = 'administrador' and old.activo

     and (new.rol <> 'administrador' or not new.activo) then

    if not exists (

      select 1 from public.perfiles

       where rol = 'administrador' and activo and id <> old.id

    ) then

      raise exception 'RF68: no se puede desactivar ni cambiar el rol de la ultima cuenta activa de Administrador'

        using errcode = '23514';

    end if;

  end if;



  return new;

end;

$$;


--
-- Name: puede_escribir_pais(uuid); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.puede_escribir_pais(p_pais_id uuid) RETURNS boolean
    LANGUAGE plpgsql STABLE SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
declare
  v_perfil public.perfiles;
begin
  v_perfil := public.perfil_actual();

  if v_perfil.id is null then
    return false;
  end if;

  if v_perfil.rol = 'administrador' then
    return true;
  end if;

  if v_perfil.rol = 'coordinador' then
    return v_perfil.pais_id = p_pais_id
        or public.tiene_cobertura_vigente(p_pais_id);
  end if;

  -- invitado, o cualquier rol futuro no contemplado: denegado.
  return false;
end;
$$;


--
-- Name: FUNCTION puede_escribir_pais(p_pais_id uuid); Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON FUNCTION public.puede_escribir_pais(p_pais_id uuid) IS 'Aislamiento por pais en escritura (RNF38): pais principal o cobertura vigente. Invitado nunca.';


--
-- Name: puede_leer_legal(uuid); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.puede_leer_legal(p_pais_id uuid) RETURNS boolean
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO 'public'
    AS $$

  select

    coalesce(

      (

        select rol in ('administrador', 'coordinador')

        from public.perfil_actual()

      ),

      false

    )

    and public.puede_leer_pais(p_pais_id);

$$;


--
-- Name: FUNCTION puede_leer_legal(p_pais_id uuid); Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON FUNCTION public.puede_leer_legal(p_pais_id uuid) IS 'Permite consultar expediente legal solo a Administrador y Coordinador. Invitado queda excluido (HU12).';


--
-- Name: puede_leer_pais(uuid); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.puede_leer_pais(p_pais_id uuid) RETURNS boolean
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
  select (select id from public.perfil_actual()) is not null;
$$;


--
-- Name: FUNCTION puede_leer_pais(p_pais_id uuid); Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON FUNCTION public.puede_leer_pais(p_pais_id uuid) IS 'Lectura multipais para toda cuenta activa (RF05c). Sin sesion o cuenta desactivada: falso.';


--
-- Name: puede_subir_evidencia(text); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.puede_subir_evidencia(p_nombre text) RETURNS boolean
    LANGUAGE plpgsql STABLE SECURITY DEFINER
    SET search_path TO 'public'
    AS $$

declare

  v_pais         uuid;

  v_organizacion uuid;

begin

  if not public.ruta_evidencia_valida(p_nombre) then

    return false;

  end if;



  v_pais         := split_part(p_nombre, '/', 1)::uuid;

  v_organizacion := split_part(p_nombre, '/', 2)::uuid;



  return exists (

           select 1 from public.organizaciones o

            where o.id = v_organizacion

              and o.pais_id = v_pais

              and o.eliminado_en is null

         )

     and public.puede_escribir_pais(v_pais);

end;

$$;


--
-- Name: FUNCTION puede_subir_evidencia(p_nombre text); Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON FUNCTION public.puede_subir_evidencia(p_nombre text) IS 'Ruta del contrato, Organizacion de ese pais y permiso de escritura en el (RF46, RNF38).';


--
-- Name: reemitir_acceso_invitado(uuid, text, uuid); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.reemitir_acceso_invitado(p_solicitud_id uuid, p_token_hash text, p_emision_id uuid) RETURNS jsonb
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $_$

declare v_solicitud public.solicitudes_invitado; v_acceso public.accesos_invitado;

begin

  perform private.exigir_admin_invitados();

  if p_token_hash is null or p_token_hash !~ '^[a-f0-9]{64}$' or p_emision_id is null then

    raise exception 'Emisión inválida' using errcode = '22023';

  end if;

  select * into v_solicitud from public.solicitudes_invitado where id = p_solicitud_id and eliminado_en is null for update;

  if v_solicitud.id is null or v_solicitud.estado <> 'aprobada' then

    raise exception 'La solicitud cambió' using errcode = '40001';

  end if;

  select * into v_acceso from public.accesos_invitado where solicitud_id = p_solicitud_id and revocado_en is null for update;

  if v_acceso.id is null or v_acceso.primer_uso is not null then

    raise exception 'El acceso ya fue utilizado' using errcode = '40001';

  end if;

  update public.accesos_invitado set token_hash = p_token_hash, emision_id = p_emision_id,

    estado_envio = 'pendiente', enviado_en = null, proveedor_id = null where id = v_acceso.id;

  return jsonb_build_object('accesoId', v_acceso.id, 'emisionId', p_emision_id, 'solicitudId', p_solicitud_id,

    'nombre', v_solicitud.solicitante_nombre, 'correo', v_solicitud.solicitante_email);

end;

$_$;


--
-- Name: registrar_auditoria(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.registrar_auditoria() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    AS $$

DECLARE

  v_usuario_id uuid;

  v_rol text;

  v_ip text;

  v_pais_id uuid;

  v_registro_id uuid;

BEGIN

  v_usuario_id := auth.uid();



  IF v_usuario_id IS NOT NULL THEN

    SELECT rol INTO v_rol FROM public.perfiles WHERE id = v_usuario_id;

  END IF;



  -- Detras de un proxy (Vercel) x-forwarded-for trae una lista separada

  -- por comas; el primer valor es el cliente. Si no es una IP valida se

  -- registra NULL en vez de abortar la operacion auditada.

  v_ip := nullif(trim(split_part(

    coalesce(current_setting('request.headers', true)::json->>'x-forwarded-for', ''),

    ',', 1)), '');

  begin

    perform v_ip::inet;

  exception when others then

    v_ip := null;

  end;



  IF TG_OP = 'DELETE' THEN

    v_pais_id := (row_to_json(OLD)->>'pais_id')::uuid;

    v_registro_id := (row_to_json(OLD)->>'id')::uuid;



    INSERT INTO public.auditoria (usuario_id, rol, pais_id, ip, operacion, tabla, registro_id, datos_anteriores, datos_nuevos)

    VALUES (v_usuario_id, v_rol::public.rol_usuario, v_pais_id, v_ip::inet, TG_OP, TG_TABLE_NAME, v_registro_id, row_to_json(OLD)::jsonb, NULL);



    RETURN OLD;



  ELSIF TG_OP = 'UPDATE' THEN

    v_pais_id := (row_to_json(NEW)->>'pais_id')::uuid;

    v_registro_id := (row_to_json(NEW)->>'id')::uuid;



    INSERT INTO public.auditoria (usuario_id, rol, pais_id, ip, operacion, tabla, registro_id, datos_anteriores, datos_nuevos)

    VALUES (v_usuario_id, v_rol::public.rol_usuario, v_pais_id, v_ip::inet, TG_OP, TG_TABLE_NAME, v_registro_id, row_to_json(OLD)::jsonb, row_to_json(NEW)::jsonb);



    RETURN NEW;



  ELSIF TG_OP = 'INSERT' THEN

    v_pais_id := (row_to_json(NEW)->>'pais_id')::uuid;

    v_registro_id := (row_to_json(NEW)->>'id')::uuid;



    INSERT INTO public.auditoria (usuario_id, rol, pais_id, ip, operacion, tabla, registro_id, datos_anteriores, datos_nuevos)

    VALUES (v_usuario_id, v_rol::public.rol_usuario, v_pais_id, v_ip::inet, TG_OP, TG_TABLE_NAME, v_registro_id, NULL, row_to_json(NEW)::jsonb);



    RETURN NEW;

  END IF;

END;

$$;


--
-- Name: registrar_cambio_rol(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.registrar_cambio_rol() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$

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


--
-- Name: registrar_exportacion_reporte(jsonb, text); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.registrar_exportacion_reporte(p_filtros jsonb, p_tipo text DEFAULT 'interno'::text) RETURNS uuid
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $_$

declare

  v_perfil public.perfiles;

  v_pais_id uuid;

  v_ip text;

  v_audit_id uuid;

  v_pais_filtro text;

begin

  v_perfil := public.perfil_actual();

  if v_perfil.id is null then

    raise exception 'No autorizado' using errcode = '42501';

  end if;



  -- RF63/RF64: una llamada directa también valida tipo y filtros antes de auditar.

  if p_tipo is null or p_tipo not in ('interno','externo') then

    raise exception 'Tipo de reporte inválido' using errcode = '22023';

  end if;

  if p_filtros is null or jsonb_typeof(p_filtros) <> 'object'

     or not (p_filtros ?& array['fechaInicio','fechaTermino'])

     or exists (select 1 from jsonb_object_keys(p_filtros) k where k not in ('fechaInicio','fechaTermino','paisId','organizacionId','programaId','indicadoresIds')) then

    raise exception 'Filtros inválidos' using errcode = '22023';

  end if;

  begin

    if (p_filtros->>'fechaInicio') !~ '^\d{4}-\d{2}-\d{2}$'

       or (p_filtros->>'fechaTermino') !~ '^\d{4}-\d{2}-\d{2}$'

       or p_filtros->>'fechaInicio' is null or p_filtros->>'fechaTermino' is null

       or (p_filtros->>'fechaInicio')::date > (p_filtros->>'fechaTermino')::date then

      raise exception 'Rango inválido';

    end if;

    perform (p_filtros->>'paisId')::uuid, (p_filtros->>'organizacionId')::uuid, (p_filtros->>'programaId')::uuid;

  exception when others then

    raise exception 'Filtros inválidos' using errcode = '22023';

  end;

  if p_filtros ? 'indicadoresIds' then

    if jsonb_typeof(p_filtros->'indicadoresIds') <> 'array' then

      raise exception 'Indicadores inválidos' using errcode = '22023';

    end if;

    if jsonb_array_length(p_filtros->'indicadoresIds') > 100 then

      raise exception 'Indicadores inválidos' using errcode = '22023';

    end if;

    -- RF85 identifica indicadores mediante claves estables del catálogo, no UUID.

    if exists (select 1 from jsonb_array_elements_text(p_filtros->'indicadoresIds') e(valor)

               where valor is null or valor not in ('numero_beneficiarios', 'numero_participantes', 'numero_capacitaciones', 'numero_raciones', 'acciones_ejecutadas')) then

      raise exception 'Indicadores inválidos' using errcode = '22023';

    end if;

  end if;



  -- Reportes internos exigen ser personal FGE (coordinador o administrador)

  if p_tipo = 'interno' and not public.es_personal_fge() then

    raise exception 'No autorizado para exportar reportes internos' using errcode = '42501';

  end if;



  -- Resolver país de los filtros si viene presente

  v_pais_filtro := p_filtros->>'paisId';

  if v_pais_filtro is not null and v_pais_filtro <> '' and v_pais_filtro <> 'null' then

    v_pais_id := v_pais_filtro::uuid;

    if not exists (select 1 from public.paises where id = v_pais_id) then

      raise exception 'Pais no encontrado' using errcode = '23503';

    end if;

  else

    v_pais_id := v_perfil.pais_id;

  end if;



  -- IP original del cliente

  v_ip := nullif(trim(split_part(

            coalesce(current_setting('request.headers', true)::json ->> 'x-forwarded-for', ''),

            ',', 1)), '');

  begin

    perform v_ip::inet;

  exception

    when others then v_ip := null;

  end;



  insert into public.auditoria (

    usuario_id,

    rol,

    pais_id,

    ip,

    operacion,

    tabla,

    registro_id,

    datos_anteriores,

    datos_nuevos

  )

  values (

    v_perfil.id,

    v_perfil.rol,

    v_pais_id,

    v_ip::inet,

    'exportacion',

    'reportes',

    null,

    null,

    jsonb_build_object(

      'tipo_reporte', p_tipo,

      'filtros', p_filtros,

      'creado_en', now()

    )

  )

  returning id into v_audit_id;



  return v_audit_id;

end;

$_$;


--
-- Name: FUNCTION registrar_exportacion_reporte(p_filtros jsonb, p_tipo text); Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON FUNCTION public.registrar_exportacion_reporte(p_filtros jsonb, p_tipo text) IS 'RF64/RF63: Registra una exportación autorizada de Reporte en la auditoría inmutable.';


--
-- Name: registrar_login_exitoso(text, uuid, text, text); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.registrar_login_exitoso(p_correo text, p_user_id uuid, p_ip text, p_user_agent text) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$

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


--
-- Name: registrar_login_fallido(text, text, text); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.registrar_login_fallido(p_correo text, p_ip text, p_user_agent text) RETURNS TABLE(fallidos integer, bloqueado_hasta timestamp with time zone)
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$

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


--
-- Name: registrar_logout(text, uuid, text, text); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.registrar_logout(p_correo text, p_user_id uuid, p_ip text, p_user_agent text) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$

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


--
-- Name: registrar_recuperacion_password(text, text, text); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.registrar_recuperacion_password(p_correo text, p_ip text, p_user_agent text) RETURNS void
    LANGUAGE sql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$

  insert into public.seguridad_eventos_auth (tipo, correo, ip, user_agent)

  values ('recuperacion_password', lower(trim(p_correo)), p_ip, p_user_agent);

$$;


--
-- Name: resumen_consulta_invitado(text, uuid); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.resumen_consulta_invitado(p_sesion text, p_pais_id uuid) RETURNS jsonb
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$

begin

  perform public.consultar_sesion_invitado(p_sesion);

  if not exists(select 1 from public.paises where id=p_pais_id and activo) then

    raise exception 'No autorizado' using errcode='42501';

  end if;

  return jsonb_build_object(

    'organizaciones', (select count(*) from public.organizaciones where pais_id=p_pais_id and estado='activa' and eliminado_en is null),

    'beneficiarios', (select coalesce(sum(beneficiarios_atendidos),0) from public.organizaciones where pais_id=p_pais_id and estado='activa' and eliminado_en is null),

    'planes', (select count(*) from public.planes p join public.organizaciones o on o.id=p.organizacion_id

      where p.pais_id=p_pais_id and p.eliminado_en is null and o.pais_id=p_pais_id and o.estado='activa' and o.eliminado_en is null));

end;

$$;


--
-- Name: revocar_acceso_invitado(uuid); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.revocar_acceso_invitado(p_solicitud_id uuid) RETURNS boolean
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$

declare v_estado public.estado_solicitud_invitado;

begin

  perform private.exigir_admin_invitados();

  select estado into v_estado from public.solicitudes_invitado where id = p_solicitud_id and eliminado_en is null for update;

  if v_estado = 'revocada' then return true; end if;

  if v_estado is null or v_estado <> 'aprobada' then raise exception 'La solicitud cambió' using errcode = '40001'; end if;

  update public.accesos_invitado set revocado_en = clock_timestamp(), sesion_hash = null

    where solicitud_id = p_solicitud_id and revocado_en is null;

  update public.solicitudes_invitado set estado = 'revocada', actualizado_en = clock_timestamp() where id = p_solicitud_id;

  return true;

end;

$$;


--
-- Name: revocar_consentimiento_evidencia(uuid); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.revocar_consentimiento_evidencia(p_evidencia_id uuid) RETURNS boolean
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare v_pais uuid; v_cambios integer;
begin
  -- RF99/RNF38: no se confía en un rol o país recibido del solicitante.
  if not public.es_personal_fge() then
    raise exception 'No autorizado' using errcode = '42501';
  end if;
  select e.pais_id into v_pais from public.evidencias e
    where e.id = p_evidencia_id and e.eliminado_en is null for update;
  if v_pais is null or not public.puede_escribir_pais(v_pais) then
    raise exception 'No autorizado' using errcode = '42501';
  end if;
  update public.consentimientos set revocado_en = now()
    where evidencia_id = p_evidencia_id and revocado_en is null;
  get diagnostics v_cambios = row_count;
  if v_cambios > 0 then
    -- RF84: retirada atómica; el trigger diferido impide volver a publicarla.
    update public.evidencias set publicable = false where id = p_evidencia_id;
  end if;
  return v_cambios > 0;
end;
$$;


--
-- Name: FUNCTION revocar_consentimiento_evidencia(p_evidencia_id uuid); Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON FUNCTION public.revocar_consentimiento_evidencia(p_evidencia_id uuid) IS 'RF84/RF99: revocación auditable e idempotente en el país autorizado, sin borrar la declaración.';


--
-- Name: ruta_evidencia_valida(text); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.ruta_evidencia_valida(p_nombre text) RETURNS boolean
    LANGUAGE sql IMMUTABLE
    SET search_path TO 'public'
    AS $_$

  select p_nombre ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/'

                    '[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/'

                    'evidencias/'

                    '[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.[a-z0-9]{2,5}$';

$_$;


--
-- Name: FUNCTION ruta_evidencia_valida(p_nombre text); Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON FUNCTION public.ruta_evidencia_valida(p_nombre text) IS 'Verdadero si el nombre sigue <pais_id>/<organizacion_id>/evidencias/<uuid>.<ext> (docs/arquitectura.md).';


--
-- Name: solicitar_acceso_invitado(text, text, text, text); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.solicitar_acceso_invitado(p_nombre text, p_correo text, p_institucion text DEFAULT NULL::text, p_motivo text DEFAULT NULL::text) RETURNS boolean
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $_$

begin

  if p_nombre is null or length(btrim(p_nombre)) not between 1 and 200

    or p_correo is null or length(btrim(p_correo)) > 254

    or btrim(p_correo) !~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$'

    or length(btrim(p_institucion)) > 200 or length(btrim(p_motivo)) > 2000 then

    raise exception 'Solicitud inválida' using errcode = '22023';

  end if;

  insert into public.solicitudes_invitado(solicitante_nombre, solicitante_email, institucion, motivo)

    values(btrim(p_nombre), lower(btrim(p_correo)), nullif(btrim(p_institucion), ''), nullif(btrim(p_motivo), ''));

  return true;

end;

$_$;


--
-- Name: solicitar_cotizacion(uuid, uuid, text, text, text, text, text, numeric); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.solicitar_cotizacion(p_organizacion_id uuid, p_pais_id uuid, p_remitente_nombre text, p_remitente_email text, p_remitente_telefono text, p_producto text, p_mensaje text, p_cantidad_estimada numeric) RETURNS jsonb
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $_$

declare

  v_id uuid;

  v_pais_codigo text;

begin

  if p_pais_id is null then

    raise exception using errcode = '22023', message = 'El país es obligatorio';

  end if;

  if nullif(trim(p_remitente_nombre), '') is null

     or length(trim(p_remitente_nombre)) > 200 then

    raise exception using errcode = '22023', message = 'El nombre no es válido';

  end if;

  if p_remitente_email is null

     or length(trim(p_remitente_email)) > 254

     or trim(p_remitente_email) !~* '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$' then

    raise exception using errcode = '22023', message = 'El correo no es válido';

  end if;

  if nullif(trim(p_producto), '') is null or length(trim(p_producto)) > 200 then

    raise exception using errcode = '22023', message = 'Indica la organización o producto';

  end if;

  if nullif(trim(p_mensaje), '') is null or length(trim(p_mensaje)) > 3000 then

    raise exception using errcode = '22023', message = 'La descripción no es válida';

  end if;

  if p_remitente_telefono is not null and length(trim(p_remitente_telefono)) > 50 then

    raise exception using errcode = '22023', message = 'El teléfono no es válido';

  end if;

  if p_cantidad_estimada is not null and (p_cantidad_estimada::text in ('NaN','Infinity','-Infinity') or p_cantidad_estimada < 0 or p_cantidad_estimada > 1000000000) then

    raise exception using errcode = '22023', message = 'Cantidad inválida';

  end if;



  select p.codigo into v_pais_codigo

  from public.paises p

  where p.id = p_pais_id and p.activo;

  if v_pais_codigo is null then

    raise exception using errcode = '22023', message = 'El país no está disponible';

  end if;



  if p_organizacion_id is not null and not exists (

    select 1

    from public.organizaciones o

    where o.id = p_organizacion_id

      and o.pais_id = p_pais_id

      and o.estado = 'activa'

      and o.eliminado_en is null

  ) then

    raise exception using errcode = '22023', message = 'La organización no está disponible';

  end if;



  insert into public.solicitudes_cotizacion (

    organizacion_id, pais_id, remitente_nombre, remitente_email,

    remitente_telefono, producto, mensaje, cantidad_estimada

  ) values (

    p_organizacion_id, p_pais_id, trim(p_remitente_nombre), lower(trim(p_remitente_email)),

    nullif(trim(p_remitente_telefono), ''), trim(p_producto), trim(p_mensaje),

    p_cantidad_estimada

  ) returning id into v_id;



  return jsonb_build_object('id', v_id, 'paisCodigo', v_pais_codigo);

end;

$_$;


--
-- Name: solicitar_cotizacion_carrito(uuid, jsonb, text, text, text, text); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.solicitar_cotizacion_carrito(p_pais_id uuid, p_items jsonb, p_remitente_nombre text, p_remitente_email text, p_remitente_telefono text, p_mensaje text) RETURNS jsonb
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $_$

declare

  v_id uuid;

  v_codigo text;

  v_item jsonb;

  v_producto_id uuid;

  v_cantidad numeric;

  v_nombre text;

  v_resumen text := '';

  v_total numeric := 0;

  v_organizacion_id uuid;

  v_organizaciones_distintas boolean := false;

  v_producto record;

begin

  if p_pais_id is null or not exists (select 1 from public.paises where id = p_pais_id and activo) then

    raise exception using errcode = '22023', message = 'El país no está disponible';

  end if;

  if nullif(trim(p_remitente_nombre), '') is null or length(trim(p_remitente_nombre)) > 200 then

    raise exception using errcode = '22023', message = 'El nombre no es válido';

  end if;

  if p_remitente_email is null or length(trim(p_remitente_email)) > 254

     or trim(p_remitente_email) !~* '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$' then

    raise exception using errcode = '22023', message = 'El correo no es válido';

  end if;

  if p_remitente_telefono is not null and length(trim(p_remitente_telefono)) > 50 then

    raise exception using errcode = '22023', message = 'El teléfono no es válido';

  end if;

  if nullif(trim(p_mensaje), '') is null or length(trim(p_mensaje)) > 3000 then

    raise exception using errcode = '22023', message = 'La descripción no es válida';

  end if;

  if jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) < 1 or jsonb_array_length(p_items) > 50 then

    raise exception using errcode = '22023', message = 'Selecciona al menos un producto';

  end if;



  for v_item in select value from jsonb_array_elements(p_items)

  loop

    begin v_producto_id := (v_item->>'productoId')::uuid; exception when others then raise exception using errcode = '22023', message = 'Producto inválido'; end;

    begin v_cantidad := (v_item->>'cantidad')::numeric; exception when others then raise exception using errcode = '22023', message = 'Cantidad inválida'; end;

    if v_cantidad < 1 or v_cantidad > 10000 or v_cantidad <> trunc(v_cantidad) then

      raise exception using errcode = '22023', message = 'La cantidad no es válida';

    end if;

    select pc.id, pc.organizacion_id, pc.nombre, pc.precio_referencial, o.nombre as organizacion_nombre

      into v_producto

    from public.productos_cotizacion pc

    join public.organizaciones o on o.id = pc.organizacion_id and o.estado = 'activa' and o.eliminado_en is null

    where pc.id = v_producto_id and pc.pais_id = p_pais_id and pc.activo and pc.eliminado_en is null;

    if not found then raise exception using errcode = '22023', message = 'Uno de los productos ya no está disponible'; end if;

    if v_organizacion_id is null then v_organizacion_id := v_producto.organizacion_id;

    elsif v_organizacion_id <> v_producto.organizacion_id then v_organizaciones_distintas := true;

    end if;

    v_total := v_total + v_cantidad;

    v_resumen := concat_ws(', ', nullif(v_resumen, ''), v_producto.nombre || ' x' || v_cantidad::text);

  end loop;

  if v_organizaciones_distintas then v_organizacion_id := null; end if;



  select codigo into v_codigo from public.paises where id = p_pais_id;

  insert into public.solicitudes_cotizacion (organizacion_id, pais_id, remitente_nombre, remitente_email, remitente_telefono, producto, mensaje, cantidad_estimada)

  values (v_organizacion_id, p_pais_id, trim(p_remitente_nombre), lower(trim(p_remitente_email)), nullif(trim(p_remitente_telefono), ''), v_resumen, trim(p_mensaje), v_total)

  returning id into v_id;



  for v_item in select value from jsonb_array_elements(p_items)

  loop

    v_producto_id := (v_item->>'productoId')::uuid;

    v_cantidad := (v_item->>'cantidad')::numeric;

    select pc.organizacion_id, pc.nombre, pc.precio_referencial, o.nombre as organizacion_nombre into v_producto

    from public.productos_cotizacion pc join public.organizaciones o on o.id = pc.organizacion_id where pc.id = v_producto_id;

    insert into public.solicitudes_cotizacion_detalle (solicitud_id, producto_id, organizacion_id, producto_nombre, organizacion_nombre, cantidad, precio_referencial)

    values (v_id, v_producto_id, v_producto.organizacion_id, v_producto.nombre, v_producto.organizacion_nombre, v_cantidad, v_producto.precio_referencial);

  end loop;

  return jsonb_build_object('id', v_id, 'paisCodigo', v_codigo, 'resumen', v_resumen, 'cantidad', v_total);

end;

$_$;


--
-- Name: tiene_cobertura_vigente(uuid); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.tiene_cobertura_vigente(p_pais_id uuid) RETURNS boolean
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
  select exists (
    select 1
    from public.cobertura_temporal c
    where c.coordinador_id = auth.uid()
      and c.pais_id = p_pais_id
      and c.revocada_en is null
      and public.fecha_local_pais(p_pais_id) between c.desde and c.hasta
  );
$$;


--
-- Name: FUNCTION tiene_cobertura_vigente(p_pais_id uuid); Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON FUNCTION public.tiene_cobertura_vigente(p_pais_id uuid) IS 'Cobertura temporal vigente hoy, segun la fecha local del pais (RF06, RF07, RF66).';


--
-- Name: validar_cobertura_temporal(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.validar_cobertura_temporal() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$

declare

  v_pais_principal uuid;

begin

  if new.desde > new.hasta then

    raise exception 'La fecha de termino no puede ser anterior a la de inicio'

      using errcode = '23514';

  end if;



  select pais_id into v_pais_principal

  from public.perfiles

  where id = new.coordinador_id and rol = 'coordinador' and activo;



  if v_pais_principal is null then

    raise exception 'La cobertura exige un Coordinador activo'

      using errcode = '23514';

  end if;



  if v_pais_principal = new.pais_id then

    raise exception 'El pais adicional debe ser distinto del pais principal'

      using errcode = '23514';

  end if;



  if not exists (select 1 from public.paises where id = new.pais_id and activo) then

    raise exception 'El pais cubierto debe estar activo'

      using errcode = '23514';

  end if;



  if not exists (

    select 1 from public.perfiles

    where id = new.otorgada_por and rol = 'administrador' and activo

  ) then

    raise exception 'La cobertura debe ser otorgada por el Administrador activo'

      using errcode = '42501';

  end if;



  if tg_op = 'UPDATE' and new.hasta is distinct from old.hasta then

    if old.revocada_en is not null

       or public.fecha_local_pais(old.pais_id) not between old.desde and old.hasta then

      raise exception 'Solo se puede extender una cobertura vigente'

        using errcode = '23514';

    end if;



    if new.hasta <= old.hasta or new.hasta_anterior is distinct from old.hasta then

      raise exception 'La extension debe avanzar y conservar el termino anterior'

        using errcode = '23514';

    end if;

  end if;



  if exists (

    select 1

    from public.cobertura_temporal c

    where c.coordinador_id = new.coordinador_id

      and c.pais_id = new.pais_id

      and c.revocada_en is null

      and c.id <> new.id

      and daterange(c.desde, c.hasta, '[]') && daterange(new.desde, new.hasta, '[]')

  ) then

    raise exception 'Ya existe una cobertura superpuesta para ese Coordinador y pais'

      using errcode = '23505';

  end if;



  return new;

end;

$$;


--
-- Name: validar_fecha_acta(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.validar_fecha_acta() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$

begin

  if tg_op = 'UPDATE' and new.fecha is not distinct from old.fecha then

    return new;

  end if;



  if new.fecha > public.fecha_local_pais(new.pais_id) then

    raise exception 'La fecha del acta no puede ser futura'

      using errcode = '23514';

  end if;



  return new;

end;

$$;


--
-- Name: FUNCTION validar_fecha_acta(); Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON FUNCTION public.validar_fecha_acta() IS 'Trigger BEFORE: rechaza actas con fecha posterior al dia local de su pais (RF81, RNF30).';


--
-- Name: validar_origen_compromiso(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.validar_origen_compromiso() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$

begin

  if new.acta_id is null or new.accion_id is null then

    return new;

  end if;



  if tg_op = 'UPDATE'

     and new.acta_id is not distinct from old.acta_id

     and new.accion_id is not distinct from old.accion_id then

    return new;

  end if;



  if not exists (

    select 1

      from public.actas ac

      join public.acciones a on a.plan_id = ac.plan_id

     where ac.id = new.acta_id

       and a.id = new.accion_id

  ) then

    raise exception 'La Acción del Compromiso no pertenece al Plan del Acta'

      using errcode = '23514';

  end if;



  return new;

end;

$$;


--
-- Name: FUNCTION validar_origen_compromiso(); Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON FUNCTION public.validar_origen_compromiso() IS 'Trigger BEFORE: un compromiso con acta y accion exige que ambas sean del mismo Plan (RF43, RF45).';


--
-- Name: validar_publicabilidad_evidencia(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.validar_publicabilidad_evidencia() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
begin
  if new.publicable and not exists (select 1 from public.consentimientos c
    where c.evidencia_id = new.id and c.revocado_en is null) then
    raise exception 'Una Evidencia publicable requiere consentimiento vigente' using errcode = '23514';
  end if;
  return new;
end;
$$;


--
-- Name: validar_ruta_evidencia(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.validar_ruta_evidencia() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$

declare

  v_organizacion uuid;

begin

  if tg_op = 'UPDATE'

     and new.ruta_storage is not distinct from old.ruta_storage

     and new.origen_tipo  is not distinct from old.origen_tipo

     and new.origen_id    is not distinct from old.origen_id then

    return new;

  end if;



  v_organizacion := public.organizacion_de_origen_evidencia(new.origen_tipo, new.origen_id);



  -- Corre despues de `evidencias_heredar_pais` (orden alfabetico de los

  -- triggers BEFORE), asi que new.pais_id ya es el del origen.

  if not public.ruta_evidencia_valida(new.ruta_storage)

     or split_part(new.ruta_storage, '/', 1) <> new.pais_id::text

     or split_part(new.ruta_storage, '/', 2) <> v_organizacion::text then

    raise exception 'La ruta del archivo no corresponde al pais y la Organizacion del origen de la evidencia'

      using errcode = '23514';

  end if;



  return new;

end;

$$;


--
-- Name: FUNCTION validar_ruta_evidencia(); Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON FUNCTION public.validar_ruta_evidencia() IS 'Trigger BEFORE: la ruta del archivo sigue el contrato con el pais y la Organizacion del origen (RF46, RNF38).';


--
-- Name: versionar_diagnostico(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.versionar_diagnostico() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$

begin

  insert into public.diagnostico_versiones (diagnostico_id, datos, creado_por, creado_en)

  values (old.id, to_jsonb(old), old.actualizado_por, old.actualizado_en);



  new.actualizado_en := now();

  return new;

end;

$$;


--
-- Name: FUNCTION versionar_diagnostico(); Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON FUNCTION public.versionar_diagnostico() IS 'Trigger BEFORE UPDATE: guarda la version anterior del diagnostico con su fecha y autor (RF76).';


--
-- Name: rf103_guardas; Type: TABLE; Schema: private; Owner: -
--

CREATE TABLE private.rf103_guardas (
    tipo text NOT NULL,
    id uuid NOT NULL,
    revision bigint DEFAULT 1 NOT NULL,
    CONSTRAINT rf103_guardas_tipo_check CHECK ((tipo = ANY (ARRAY['plan'::text, 'linea'::text])))
);


--
-- Name: accion_indicador; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.accion_indicador (
    accion_id uuid NOT NULL,
    indicador_id text NOT NULL,
    meta numeric NOT NULL,
    resultado numeric,
    resultado_en timestamp with time zone,
    CONSTRAINT accion_indicador_meta_no_negativa CHECK ((meta >= (0)::numeric)),
    CONSTRAINT accion_indicador_resultado_no_negativo CHECK (((resultado IS NULL) OR (resultado >= (0)::numeric)))
);


--
-- Name: acciones; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.acciones (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    plan_id uuid NOT NULL,
    pais_id uuid NOT NULL,
    nombre text NOT NULL,
    responsable_id uuid NOT NULL,
    fecha_inicio date NOT NULL,
    fecha_termino date NOT NULL,
    estado public.estado_accion DEFAULT 'no_iniciada'::public.estado_accion NOT NULL,
    motivo_cancelacion text,
    version integer DEFAULT 1 NOT NULL,
    creado_en timestamp with time zone DEFAULT now() NOT NULL,
    actualizado_en timestamp with time zone DEFAULT now() NOT NULL,
    eliminado_en timestamp with time zone,
    linea_accion_id uuid,
    CONSTRAINT acciones_cancelada_con_motivo CHECK (((estado <> 'cancelada'::public.estado_accion) OR ((motivo_cancelacion IS NOT NULL) AND (length(motivo_cancelacion) > 0)))),
    CONSTRAINT acciones_fechas_coherentes CHECK ((fecha_termino >= fecha_inicio))
);


--
-- Name: COLUMN acciones.linea_accion_id; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.acciones.linea_accion_id IS 'RF103: linea opcional del Programa del Plan; NULL no asigna ninguna linea.';


--
-- Name: acta_asistentes; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.acta_asistentes (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    acta_id uuid NOT NULL,
    perfil_id uuid,
    nombre_externo text,
    creado_en timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT asistente_valido CHECK ((((perfil_id IS NOT NULL) AND (nombre_externo IS NULL)) OR ((perfil_id IS NULL) AND (nombre_externo IS NOT NULL))))
);


--
-- Name: actas; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.actas (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    plan_id uuid NOT NULL,
    accion_id uuid,
    pais_id uuid NOT NULL,
    fecha date NOT NULL,
    objetivo text NOT NULL,
    notas text,
    creada_por uuid,
    creado_en timestamp with time zone DEFAULT now() NOT NULL,
    actualizado_en timestamp with time zone DEFAULT now() NOT NULL,
    eliminado_en timestamp with time zone
);


--
-- Name: auditoria; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.auditoria (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    usuario_id uuid,
    rol public.rol_usuario,
    operacion text NOT NULL,
    tabla text NOT NULL,
    registro_id uuid,
    pais_id uuid,
    datos_anteriores jsonb,
    datos_nuevos jsonb,
    ip inet,
    creado_en timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: TABLE auditoria; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON TABLE public.auditoria IS 'Registro inmutable (RF64, RF96). Solo INSERT; lo escriben triggers y funciones del sistema.';


--
-- Name: cobertura_temporal; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.cobertura_temporal (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    coordinador_id uuid NOT NULL,
    pais_id uuid NOT NULL,
    motivo text NOT NULL,
    desde date NOT NULL,
    hasta date NOT NULL,
    hasta_anterior date,
    revocada_en timestamp with time zone,
    otorgada_por uuid NOT NULL,
    creado_en timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT cobertura_extension_hacia_adelante CHECK (((hasta_anterior IS NULL) OR (hasta > hasta_anterior))),
    CONSTRAINT cobertura_rango_valido CHECK ((hasta >= desde))
);


--
-- Name: TABLE cobertura_temporal; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON TABLE public.cobertura_temporal IS 'Autorizacion del Administrador para que un Coordinador gestione otro pais por un periodo (HU04).';


--
-- Name: compromisos; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.compromisos (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    acta_id uuid,
    accion_id uuid,
    pais_id uuid NOT NULL,
    descripcion text NOT NULL,
    responsable text NOT NULL,
    contacto text NOT NULL,
    fecha_limite date NOT NULL,
    estado public.estado_compromiso DEFAULT 'pendiente'::public.estado_compromiso NOT NULL,
    version integer DEFAULT 1 NOT NULL,
    creado_en timestamp with time zone DEFAULT now() NOT NULL,
    actualizado_en timestamp with time zone DEFAULT now() NOT NULL,
    eliminado_en timestamp with time zone,
    CONSTRAINT compromisos_con_origen CHECK (((acta_id IS NOT NULL) OR (accion_id IS NOT NULL)))
);


--
-- Name: consentimientos; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.consentimientos (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    evidencia_id uuid NOT NULL,
    declaracion text NOT NULL,
    incluye_menores boolean DEFAULT false NOT NULL,
    declarado_por uuid NOT NULL,
    creado_en timestamp with time zone DEFAULT now() NOT NULL,
    revocado_en timestamp with time zone
);


--
-- Name: COLUMN consentimientos.revocado_en; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.consentimientos.revocado_en IS 'Retirada de autorización; la declaración original se conserva para trazabilidad (RF98/RF99).';


--
-- Name: diagnostico_versiones; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.diagnostico_versiones (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    diagnostico_id uuid NOT NULL,
    datos jsonb NOT NULL,
    creado_por uuid,
    creado_en timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: diagnosticos; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.diagnosticos (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    organizacion_id uuid NOT NULL,
    pais_id uuid NOT NULL,
    mision text,
    vision text,
    espacio_fisico boolean NOT NULL,
    infraestructura text,
    espacios_disponibles text,
    recursos_existentes text,
    danos_detectados text,
    necesidades_prioritarias text,
    observaciones text,
    raciones integer,
    periodicidad public.periodicidad,
    actualizado_por uuid,
    creado_en timestamp with time zone DEFAULT now() NOT NULL,
    actualizado_en timestamp with time zone DEFAULT now() NOT NULL,
    eliminado_en timestamp with time zone,
    CONSTRAINT diagnosticos_limites_texto CHECK (((length(COALESCE(mision, ''::text)) <= 500) AND (length(COALESCE(vision, ''::text)) <= 500) AND (length(COALESCE(infraestructura, ''::text)) <= 500) AND (length(COALESCE(espacios_disponibles, ''::text)) <= 500) AND (length(COALESCE(recursos_existentes, ''::text)) <= 500) AND (length(COALESCE(danos_detectados, ''::text)) <= 500) AND (length(COALESCE(necesidades_prioritarias, ''::text)) <= 500) AND (length(COALESCE(observaciones, ''::text)) <= 1000))),
    CONSTRAINT diagnosticos_raciones_con_periodicidad CHECK (((raciones IS NULL) OR (periodicidad IS NOT NULL))),
    CONSTRAINT diagnosticos_raciones_no_negativas CHECK (((raciones IS NULL) OR (raciones >= 0)))
);


--
-- Name: TABLE diagnosticos; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON TABLE public.diagnosticos IS 'Diagnostico vigente de la organizacion (RF27). Registro aparte de la ficha; las versiones previas viven en diagnostico_versiones.';


--
-- Name: documentos_legales; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.documentos_legales (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    expediente_id uuid NOT NULL,
    tipo public.tipo_documento_legal NOT NULL,
    estado public.estado_documento DEFAULT 'pendiente'::public.estado_documento NOT NULL,
    ruta_storage text,
    subido_por uuid,
    creado_en timestamp with time zone DEFAULT now() NOT NULL,
    actualizado_en timestamp with time zone DEFAULT now() NOT NULL,
    eliminado_en timestamp with time zone,
    CONSTRAINT documentos_estado_archivo_coherente CHECK ((((estado = 'cargado'::public.estado_documento) AND (ruta_storage IS NOT NULL)) OR ((estado = ANY (ARRAY['pendiente'::public.estado_documento, 'no_aplica'::public.estado_documento])) AND (ruta_storage IS NULL))))
);


--
-- Name: donacion_respaldos; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.donacion_respaldos (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    donacion_id uuid NOT NULL,
    tipo_respaldo public.tipo_respaldo_donacion NOT NULL,
    ruta_storage text NOT NULL,
    subido_por uuid,
    creado_en timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: donaciones; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.donaciones (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    organizacion_id uuid NOT NULL,
    programa_id uuid,
    pais_id uuid NOT NULL,
    fecha date NOT NULL,
    donante text NOT NULL,
    tipo_donante text NOT NULL,
    origen text,
    tipo public.tipo_donacion NOT NULL,
    descripcion text NOT NULL,
    cantidad numeric,
    unidad text,
    valor_estimado numeric,
    moneda text,
    metodo_valorizacion text,
    estado public.estado_donacion DEFAULT 'comprometida'::public.estado_donacion NOT NULL,
    registrada_por uuid,
    creado_en timestamp with time zone DEFAULT now() NOT NULL,
    actualizado_en timestamp with time zone DEFAULT now() NOT NULL,
    eliminado_en timestamp with time zone,
    version integer DEFAULT 1 NOT NULL,
    CONSTRAINT donaciones_cantidad_con_unidad CHECK (((cantidad IS NULL) OR (unidad IS NOT NULL))),
    CONSTRAINT donaciones_cantidad_no_negativa CHECK (((cantidad IS NULL) OR (cantidad >= (0)::numeric))),
    CONSTRAINT donaciones_valor_con_moneda CHECK (((valor_estimado IS NULL) OR (moneda IS NOT NULL))),
    CONSTRAINT donaciones_valor_no_negativo CHECK (((valor_estimado IS NULL) OR (valor_estimado >= (0)::numeric)))
);


--
-- Name: COLUMN donaciones.version; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.donaciones.version IS 'Concurrencia optimista: comparar la versión leída; cada UPDATE la incrementa en la base.';


--
-- Name: expedientes_legales; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.expedientes_legales (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    organizacion_id uuid NOT NULL,
    pais_id uuid NOT NULL,
    personalidad_juridica public.personalidad_juridica NOT NULL,
    tipo_personalidad text,
    numero_registro text,
    fecha_constitucion date,
    vigencia_directiva date,
    creado_en timestamp with time zone DEFAULT now() NOT NULL,
    actualizado_en timestamp with time zone DEFAULT now() NOT NULL,
    eliminado_en timestamp with time zone
);


--
-- Name: indicadores; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.indicadores (
    id text NOT NULL,
    nombre text NOT NULL,
    unidad text NOT NULL
);


--
-- Name: TABLE indicadores; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON TABLE public.indicadores IS 'Catalogo estandarizado (RF49). Cerrado: no se agregan indicadores desde la aplicacion.';


--
-- Name: lineas_accion; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.lineas_accion (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    programa_id uuid NOT NULL,
    nombre text NOT NULL,
    resultado_esperado text NOT NULL,
    orden smallint DEFAULT 0 NOT NULL,
    creado_en timestamp with time zone DEFAULT now() NOT NULL,
    actualizado_en timestamp with time zone DEFAULT now() NOT NULL,
    eliminado_en timestamp with time zone
);


--
-- Name: login_intentos; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.login_intentos (
    correo text NOT NULL,
    fallidos integer DEFAULT 0 NOT NULL,
    bloqueado_hasta timestamp with time zone,
    actualizado_en timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT login_intentos_fallidos_check CHECK ((fallidos >= 0))
);


--
-- Name: TABLE login_intentos; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON TABLE public.login_intentos IS 'Persistencia del bloqueo de login tras intentos fallidos (RNF4).';


--
-- Name: organizaciones; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.organizaciones (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    nombre text NOT NULL,
    representante text NOT NULL,
    telefono jsonb NOT NULL,
    correo jsonb NOT NULL,
    redes_sociales jsonb NOT NULL,
    pais_id uuid NOT NULL,
    region text NOT NULL,
    comuna text NOT NULL,
    direccion text NOT NULL,
    tipo public.tipo_organizacion NOT NULL,
    tipo_otro text,
    publico_objetivo text NOT NULL,
    beneficiarios_atendidos integer NOT NULL,
    descripcion text NOT NULL,
    objetivos_acordados text,
    estado public.estado_organizacion DEFAULT 'activa'::public.estado_organizacion NOT NULL,
    archivada_en timestamp with time zone,
    nombre_normalizado text GENERATED ALWAYS AS (lower(public.f_unaccent(nombre))) STORED,
    creado_en timestamp with time zone DEFAULT now() NOT NULL,
    actualizado_en timestamp with time zone DEFAULT now() NOT NULL,
    eliminado_en timestamp with time zone,
    version integer DEFAULT 1 NOT NULL,
    CONSTRAINT organizaciones_beneficiarios_no_negativos CHECK ((beneficiarios_atendidos >= 0)),
    CONSTRAINT organizaciones_historica_con_fecha CHECK (((estado <> 'historica'::public.estado_organizacion) OR (archivada_en IS NOT NULL))),
    CONSTRAINT organizaciones_tipo_otra_especificado CHECK (((tipo <> 'otra'::public.tipo_organizacion) OR ((tipo_otro IS NOT NULL) AND ((length(tipo_otro) >= 1) AND (length(tipo_otro) <= 50)))))
);


--
-- Name: TABLE organizaciones; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON TABLE public.organizaciones IS 'Ficha de identificacion (RF22). El diagnostico y el expediente legal son registros aparte.';


--
-- Name: COLUMN organizaciones.version; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.organizaciones.version IS 'Concurrencia optimista (RNF22): sube en cada UPDATE; el cliente la compara contra la que leyo.';


--
-- Name: paises; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.paises (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    codigo text NOT NULL,
    nombre text NOT NULL,
    codigo_telefonico text NOT NULL,
    zona_horaria text NOT NULL,
    activo boolean DEFAULT true NOT NULL,
    creado_en timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: TABLE paises; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON TABLE public.paises IS 'Paises habilitados (RF04). Un pais con organizaciones no se elimina: se desactiva.';


--
-- Name: planes; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.planes (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    organizacion_id uuid NOT NULL,
    programa_id uuid NOT NULL,
    pais_id uuid NOT NULL,
    nombre text NOT NULL,
    situacion text NOT NULL,
    objetivo_general text NOT NULL,
    objetivos_especificos text NOT NULL,
    resultado_esperado text NOT NULL,
    responsable_id uuid NOT NULL,
    fecha_inicio date NOT NULL,
    fecha_termino date NOT NULL,
    creado_en timestamp with time zone DEFAULT now() NOT NULL,
    actualizado_en timestamp with time zone DEFAULT now() NOT NULL,
    eliminado_en timestamp with time zone,
    version integer DEFAULT 1 NOT NULL,
    CONSTRAINT planes_fechas_coherentes CHECK ((fecha_termino >= fecha_inicio))
);


--
-- Name: TABLE planes; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON TABLE public.planes IS 'Plan de Intervencion (RF34). El porcentaje de avance se calcula desde sus acciones (RF36); no se almacena.';


--
-- Name: COLUMN planes.version; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.planes.version IS 'Concurrencia optimista (RNF22): sube en cada UPDATE; el cliente la compara contra la que leyo.';


--
-- Name: productos_cotizacion; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.productos_cotizacion (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    organizacion_id uuid NOT NULL,
    pais_id uuid NOT NULL,
    nombre text NOT NULL,
    descripcion text DEFAULT ''::text NOT NULL,
    unidad text DEFAULT 'unidad'::text NOT NULL,
    precio_referencial numeric,
    activo boolean DEFAULT true NOT NULL,
    creado_en timestamp with time zone DEFAULT now() NOT NULL,
    actualizado_en timestamp with time zone DEFAULT now() NOT NULL,
    eliminado_en timestamp with time zone,
    CONSTRAINT productos_cotizacion_descripcion_check CHECK ((length(descripcion) <= 1000)),
    CONSTRAINT productos_cotizacion_nombre_check CHECK (((length(TRIM(BOTH FROM nombre)) >= 1) AND (length(TRIM(BOTH FROM nombre)) <= 200))),
    CONSTRAINT productos_cotizacion_precio_referencial_check CHECK (((precio_referencial IS NULL) OR (precio_referencial >= (0)::numeric))),
    CONSTRAINT productos_cotizacion_unidad_check CHECK (((length(TRIM(BOTH FROM unidad)) >= 1) AND (length(TRIM(BOTH FROM unidad)) <= 50)))
);


--
-- Name: programas; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.programas (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    nombre text NOT NULL,
    objetivo_general text NOT NULL,
    objetivos_especificos text NOT NULL,
    descripcion text NOT NULL,
    resultados_esperados text NOT NULL,
    referencias_ods_esg text,
    imagen_url text,
    estado public.estado_programa DEFAULT 'activo'::public.estado_programa NOT NULL,
    creado_en timestamp with time zone DEFAULT now() NOT NULL,
    actualizado_en timestamp with time zone DEFAULT now() NOT NULL,
    eliminado_en timestamp with time zone
);


--
-- Name: TABLE programas; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON TABLE public.programas IS 'Programas Institucionales (RF13). Se cargan como datos, no como enum: cambiar el listado no requiere tocar codigo (RF71).';


--
-- Name: seguridad_eventos_auth; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.seguridad_eventos_auth (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    tipo text NOT NULL,
    correo text,
    user_id uuid,
    rol public.rol_usuario,
    ip text,
    user_agent text,
    creado_en timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT seguridad_eventos_auth_tipo_check CHECK ((tipo = ANY (ARRAY['login_exitoso'::text, 'login_fallido'::text, 'bloqueo_login'::text, 'logout'::text, 'recuperacion_password'::text, 'cambio_rol'::text])))
);


--
-- Name: TABLE seguridad_eventos_auth; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON TABLE public.seguridad_eventos_auth IS 'Logs de seguridad complementarios para autenticacion y cambios de rol (RNF7).';


--
-- Name: solicitudes_cotizacion; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.solicitudes_cotizacion (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    organizacion_id uuid,
    pais_id uuid NOT NULL,
    remitente_nombre text NOT NULL,
    remitente_email text NOT NULL,
    remitente_telefono text,
    producto text NOT NULL,
    mensaje text NOT NULL,
    cantidad_estimada numeric,
    estado public.estado_cotizacion DEFAULT 'solicitada'::public.estado_cotizacion NOT NULL,
    gestionada_por uuid,
    creado_en timestamp with time zone DEFAULT now() NOT NULL,
    actualizado_en timestamp with time zone DEFAULT now() NOT NULL,
    eliminado_en timestamp with time zone,
    CONSTRAINT cantidad_cotizacion_finita CHECK (((cantidad_estimada IS NULL) OR (((cantidad_estimada)::text <> ALL (ARRAY['NaN'::text, 'Infinity'::text, '-Infinity'::text])) AND ((cantidad_estimada >= (0)::numeric) AND (cantidad_estimada <= (1000000000)::numeric))))),
    CONSTRAINT cotizacion_cantidad_no_negativa CHECK (((cantidad_estimada IS NULL) OR (cantidad_estimada >= (0)::numeric)))
);


--
-- Name: solicitudes_cotizacion_detalle; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.solicitudes_cotizacion_detalle (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    solicitud_id uuid NOT NULL,
    producto_id uuid NOT NULL,
    organizacion_id uuid NOT NULL,
    producto_nombre text NOT NULL,
    organizacion_nombre text NOT NULL,
    cantidad numeric NOT NULL,
    precio_referencial numeric,
    creado_en timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT solicitudes_cotizacion_detalle_cantidad_check CHECK ((cantidad > (0)::numeric)),
    CONSTRAINT solicitudes_cotizacion_detalle_precio_referencial_check CHECK (((precio_referencial IS NULL) OR (precio_referencial >= (0)::numeric)))
);


--
-- Name: solicitudes_datos_personales; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.solicitudes_datos_personales (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    tipo public.tipo_solicitud_privacidad NOT NULL,
    solicitante text NOT NULL,
    datos_afectados text NOT NULL,
    detalle text NOT NULL,
    pais_id uuid,
    estado public.estado_solicitud_privacidad DEFAULT 'pendiente'::public.estado_solicitud_privacidad NOT NULL,
    responsable_id uuid,
    registrada_por uuid NOT NULL,
    resolucion text,
    creado_en timestamp with time zone DEFAULT now() NOT NULL,
    actualizado_en timestamp with time zone DEFAULT now() NOT NULL,
    resuelto_en timestamp with time zone,
    version integer DEFAULT 1 NOT NULL,
    CONSTRAINT solicitudes_privacidad_resolucion_coherente CHECK (((estado = ANY (ARRAY['pendiente'::public.estado_solicitud_privacidad, 'en_revision'::public.estado_solicitud_privacidad])) OR ((responsable_id IS NOT NULL) AND (resolucion IS NOT NULL) AND (btrim(resolucion) <> ''::text) AND (resuelto_en IS NOT NULL)))),
    CONSTRAINT solicitudes_privacidad_textos_no_vacios CHECK (((btrim(solicitante) <> ''::text) AND (btrim(datos_afectados) <> ''::text) AND (btrim(detalle) <> ''::text))),
    CONSTRAINT solicitudes_privacidad_version_positiva CHECK ((version > 0))
);


--
-- Name: TABLE solicitudes_datos_personales; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON TABLE public.solicitudes_datos_personales IS 'RF99: solicitudes de acceso, rectificacion o eliminacion, con responsable y resolucion trazables.';


--
-- Name: solicitudes_invitado; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.solicitudes_invitado (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    solicitante_nombre text NOT NULL,
    solicitante_email text NOT NULL,
    institucion text,
    motivo text,
    estado public.estado_solicitud_invitado DEFAULT 'pendiente'::public.estado_solicitud_invitado NOT NULL,
    revisada_por uuid,
    revisada_en timestamp with time zone,
    creado_en timestamp with time zone DEFAULT now() NOT NULL,
    actualizado_en timestamp with time zone DEFAULT now() NOT NULL,
    eliminado_en timestamp with time zone
);


--
-- Name: rf103_guardas rf103_guardas_pkey; Type: CONSTRAINT; Schema: private; Owner: -
--

ALTER TABLE ONLY private.rf103_guardas
    ADD CONSTRAINT rf103_guardas_pkey PRIMARY KEY (tipo, id);


--
-- Name: accesos_invitado accesos_invitado_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.accesos_invitado
    ADD CONSTRAINT accesos_invitado_pkey PRIMARY KEY (id);


--
-- Name: accesos_invitado accesos_invitado_sesion_hash_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.accesos_invitado
    ADD CONSTRAINT accesos_invitado_sesion_hash_key UNIQUE (sesion_hash);


--
-- Name: accesos_invitado accesos_invitado_token_hash_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.accesos_invitado
    ADD CONSTRAINT accesos_invitado_token_hash_key UNIQUE (token_hash);


--
-- Name: accion_indicador accion_indicador_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.accion_indicador
    ADD CONSTRAINT accion_indicador_pkey PRIMARY KEY (accion_id, indicador_id);


--
-- Name: acciones acciones_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.acciones
    ADD CONSTRAINT acciones_pkey PRIMARY KEY (id);


--
-- Name: acta_asistentes acta_asistentes_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.acta_asistentes
    ADD CONSTRAINT acta_asistentes_pkey PRIMARY KEY (id);


--
-- Name: actas actas_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.actas
    ADD CONSTRAINT actas_pkey PRIMARY KEY (id);


--
-- Name: auditoria auditoria_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.auditoria
    ADD CONSTRAINT auditoria_pkey PRIMARY KEY (id);


--
-- Name: cobertura_temporal cobertura_temporal_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.cobertura_temporal
    ADD CONSTRAINT cobertura_temporal_pkey PRIMARY KEY (id);


--
-- Name: compromisos compromisos_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.compromisos
    ADD CONSTRAINT compromisos_pkey PRIMARY KEY (id);


--
-- Name: consentimientos consentimiento_menores_declaracion; Type: CHECK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE public.consentimientos
    ADD CONSTRAINT consentimiento_menores_declaracion CHECK (((NOT incluye_menores) OR (declaracion ~* '(madre|padre|tutor)'::text))) NOT VALID;


--
-- Name: consentimientos consentimientos_evidencia_id_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.consentimientos
    ADD CONSTRAINT consentimientos_evidencia_id_key UNIQUE (evidencia_id);


--
-- Name: consentimientos consentimientos_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.consentimientos
    ADD CONSTRAINT consentimientos_pkey PRIMARY KEY (id);


--
-- Name: diagnostico_versiones diagnostico_versiones_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.diagnostico_versiones
    ADD CONSTRAINT diagnostico_versiones_pkey PRIMARY KEY (id);


--
-- Name: diagnosticos diagnosticos_organizacion_id_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.diagnosticos
    ADD CONSTRAINT diagnosticos_organizacion_id_key UNIQUE (organizacion_id);


--
-- Name: diagnosticos diagnosticos_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.diagnosticos
    ADD CONSTRAINT diagnosticos_pkey PRIMARY KEY (id);


--
-- Name: documentos_legales documentos_legales_expediente_id_tipo_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.documentos_legales
    ADD CONSTRAINT documentos_legales_expediente_id_tipo_key UNIQUE (expediente_id, tipo);


--
-- Name: documentos_legales documentos_legales_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.documentos_legales
    ADD CONSTRAINT documentos_legales_pkey PRIMARY KEY (id);


--
-- Name: donacion_respaldos donacion_respaldos_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.donacion_respaldos
    ADD CONSTRAINT donacion_respaldos_pkey PRIMARY KEY (id);


--
-- Name: donaciones donaciones_cantidad_finita; Type: CHECK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE public.donaciones
    ADD CONSTRAINT donaciones_cantidad_finita CHECK (((cantidad IS NULL) OR (cantidad < 'Infinity'::numeric))) NOT VALID;


--
-- Name: donaciones donaciones_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.donaciones
    ADD CONSTRAINT donaciones_pkey PRIMARY KEY (id);


--
-- Name: donaciones donaciones_unidad_no_vacia; Type: CHECK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE public.donaciones
    ADD CONSTRAINT donaciones_unidad_no_vacia CHECK (((cantidad IS NULL) OR (NULLIF(btrim(unidad), ''::text) IS NOT NULL))) NOT VALID;


--
-- Name: donaciones donaciones_valor_finito; Type: CHECK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE public.donaciones
    ADD CONSTRAINT donaciones_valor_finito CHECK (((valor_estimado IS NULL) OR (valor_estimado < 'Infinity'::numeric))) NOT VALID;


--
-- Name: donaciones donaciones_valorizacion_completa; Type: CHECK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE public.donaciones
    ADD CONSTRAINT donaciones_valorizacion_completa CHECK (((valor_estimado IS NULL) OR ((moneda ~ '^[A-Z]{3}$'::text) AND (NULLIF(btrim(metodo_valorizacion), ''::text) IS NOT NULL)))) NOT VALID;


--
-- Name: evidencias evidencias_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.evidencias
    ADD CONSTRAINT evidencias_pkey PRIMARY KEY (id);


--
-- Name: expedientes_legales expedientes_legales_organizacion_id_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.expedientes_legales
    ADD CONSTRAINT expedientes_legales_organizacion_id_key UNIQUE (organizacion_id);


--
-- Name: expedientes_legales expedientes_legales_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.expedientes_legales
    ADD CONSTRAINT expedientes_legales_pkey PRIMARY KEY (id);


--
-- Name: indicadores indicadores_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.indicadores
    ADD CONSTRAINT indicadores_pkey PRIMARY KEY (id);


--
-- Name: lineas_accion lineas_accion_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.lineas_accion
    ADD CONSTRAINT lineas_accion_pkey PRIMARY KEY (id);


--
-- Name: lineas_accion lineas_accion_programa_id_nombre_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.lineas_accion
    ADD CONSTRAINT lineas_accion_programa_id_nombre_key UNIQUE (programa_id, nombre);


--
-- Name: login_intentos login_intentos_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.login_intentos
    ADD CONSTRAINT login_intentos_pkey PRIMARY KEY (correo);


--
-- Name: organizaciones organizaciones_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.organizaciones
    ADD CONSTRAINT organizaciones_pkey PRIMARY KEY (id);


--
-- Name: paises paises_codigo_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.paises
    ADD CONSTRAINT paises_codigo_key UNIQUE (codigo);


--
-- Name: paises paises_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.paises
    ADD CONSTRAINT paises_pkey PRIMARY KEY (id);


--
-- Name: perfiles perfiles_correo_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.perfiles
    ADD CONSTRAINT perfiles_correo_key UNIQUE (correo);


--
-- Name: perfiles perfiles_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.perfiles
    ADD CONSTRAINT perfiles_pkey PRIMARY KEY (id);


--
-- Name: planes planes_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.planes
    ADD CONSTRAINT planes_pkey PRIMARY KEY (id);


--
-- Name: productos_cotizacion productos_cotizacion_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.productos_cotizacion
    ADD CONSTRAINT productos_cotizacion_pkey PRIMARY KEY (id);


--
-- Name: programas programas_nombre_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.programas
    ADD CONSTRAINT programas_nombre_key UNIQUE (nombre);


--
-- Name: programas programas_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.programas
    ADD CONSTRAINT programas_pkey PRIMARY KEY (id);


--
-- Name: seguridad_eventos_auth seguridad_eventos_auth_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.seguridad_eventos_auth
    ADD CONSTRAINT seguridad_eventos_auth_pkey PRIMARY KEY (id);


--
-- Name: solicitudes_cotizacion_detalle solicitudes_cotizacion_detalle_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.solicitudes_cotizacion_detalle
    ADD CONSTRAINT solicitudes_cotizacion_detalle_pkey PRIMARY KEY (id);


--
-- Name: solicitudes_cotizacion solicitudes_cotizacion_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.solicitudes_cotizacion
    ADD CONSTRAINT solicitudes_cotizacion_pkey PRIMARY KEY (id);


--
-- Name: solicitudes_datos_personales solicitudes_datos_personales_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.solicitudes_datos_personales
    ADD CONSTRAINT solicitudes_datos_personales_pkey PRIMARY KEY (id);


--
-- Name: solicitudes_invitado solicitudes_invitado_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.solicitudes_invitado
    ADD CONSTRAINT solicitudes_invitado_pkey PRIMARY KEY (id);


--
-- Name: accesos_invitado_solicitud; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX accesos_invitado_solicitud ON public.accesos_invitado USING btree (solicitud_id);


--
-- Name: acciones_linea_accion; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX acciones_linea_accion ON public.acciones USING btree (linea_accion_id);


--
-- Name: acciones_pais; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX acciones_pais ON public.acciones USING btree (pais_id);


--
-- Name: acciones_plan; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX acciones_plan ON public.acciones USING btree (plan_id);


--
-- Name: acciones_plan_vigentes; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX acciones_plan_vigentes ON public.acciones USING btree (plan_id, id) INCLUDE (estado, fecha_inicio, fecha_termino) WHERE (eliminado_en IS NULL);


--
-- Name: acciones_seguimiento_pais_fecha; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX acciones_seguimiento_pais_fecha ON public.acciones USING btree (pais_id, fecha_termino, nombre, id) WHERE ((eliminado_en IS NULL) AND (estado <> ALL (ARRAY['cumplida'::public.estado_accion, 'cancelada'::public.estado_accion])));


--
-- Name: acciones_vencimiento; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX acciones_vencimiento ON public.acciones USING btree (pais_id, fecha_termino) WHERE ((estado = ANY (ARRAY['no_iniciada'::public.estado_accion, 'en_desarrollo'::public.estado_accion])) AND (eliminado_en IS NULL));


--
-- Name: acta_asistentes_acta; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX acta_asistentes_acta ON public.acta_asistentes USING btree (acta_id);


--
-- Name: actas_pais; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX actas_pais ON public.actas USING btree (pais_id);


--
-- Name: actas_plan; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX actas_plan ON public.actas USING btree (plan_id, fecha DESC);


--
-- Name: auditoria_fecha; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX auditoria_fecha ON public.auditoria USING btree (creado_en DESC);


--
-- Name: auditoria_pais; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX auditoria_pais ON public.auditoria USING btree (pais_id, creado_en DESC);


--
-- Name: auditoria_registro; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX auditoria_registro ON public.auditoria USING btree (tabla, registro_id);


--
-- Name: auditoria_usuario; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX auditoria_usuario ON public.auditoria USING btree (usuario_id, creado_en DESC);


--
-- Name: cobertura_temporal_vigencia; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX cobertura_temporal_vigencia ON public.cobertura_temporal USING btree (coordinador_id, pais_id, desde, hasta) WHERE (revocada_en IS NULL);


--
-- Name: compromisos_accion; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX compromisos_accion ON public.compromisos USING btree (accion_id);


--
-- Name: compromisos_acta; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX compromisos_acta ON public.compromisos USING btree (acta_id);


--
-- Name: compromisos_seguimiento; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX compromisos_seguimiento ON public.compromisos USING btree (pais_id, fecha_limite) WHERE ((estado = 'pendiente'::public.estado_compromiso) AND (eliminado_en IS NULL));


--
-- Name: diagnostico_versiones_diag; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX diagnostico_versiones_diag ON public.diagnostico_versiones USING btree (diagnostico_id, creado_en DESC);


--
-- Name: donacion_respaldos_donacion; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX donacion_respaldos_donacion ON public.donacion_respaldos USING btree (donacion_id);


--
-- Name: donaciones_organizacion; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX donaciones_organizacion ON public.donaciones USING btree (organizacion_id);


--
-- Name: donaciones_pais; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX donaciones_pais ON public.donaciones USING btree (pais_id, fecha DESC);


--
-- Name: evidencias_origen; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX evidencias_origen ON public.evidencias USING btree (origen_tipo, origen_id);


--
-- Name: evidencias_pais; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX evidencias_pais ON public.evidencias USING btree (pais_id);


--
-- Name: evidencias_publicables; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX evidencias_publicables ON public.evidencias USING btree (publicable) WHERE (publicable AND (eliminado_en IS NULL));


--
-- Name: evidencias_ruta_storage_unica; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX evidencias_ruta_storage_unica ON public.evidencias USING btree (ruta_storage);


--
-- Name: invitados_un_acceso_activo_por_solicitud; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX invitados_un_acceso_activo_por_solicitud ON public.accesos_invitado USING btree (solicitud_id) WHERE (revocado_en IS NULL);


--
-- Name: lineas_accion_programa; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX lineas_accion_programa ON public.lineas_accion USING btree (programa_id);


--
-- Name: organizaciones_estado; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX organizaciones_estado ON public.organizaciones USING btree (pais_id, estado);


--
-- Name: organizaciones_nombre_busq; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX organizaciones_nombre_busq ON public.organizaciones USING btree (nombre_normalizado text_pattern_ops);


--
-- Name: organizaciones_pais; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX organizaciones_pais ON public.organizaciones USING btree (pais_id);


--
-- Name: perfiles_un_solo_administrador; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX perfiles_un_solo_administrador ON public.perfiles USING btree (rol) WHERE ((rol = 'administrador'::public.rol_usuario) AND activo);


--
-- Name: planes_organizacion; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX planes_organizacion ON public.planes USING btree (organizacion_id);


--
-- Name: planes_pais; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX planes_pais ON public.planes USING btree (pais_id);


--
-- Name: planes_pais_vigentes; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX planes_pais_vigentes ON public.planes USING btree (pais_id, fecha_inicio DESC, id) WHERE (eliminado_en IS NULL);


--
-- Name: productos_cotizacion_publicos; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX productos_cotizacion_publicos ON public.productos_cotizacion USING btree (pais_id, activo, organizacion_id);


--
-- Name: solicitudes_cotizacion_bandeja; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX solicitudes_cotizacion_bandeja ON public.solicitudes_cotizacion USING btree (pais_id, estado, creado_en DESC);


--
-- Name: solicitudes_cotizacion_detalle_solicitud; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX solicitudes_cotizacion_detalle_solicitud ON public.solicitudes_cotizacion_detalle USING btree (solicitud_id);


--
-- Name: solicitudes_invitado_pendientes; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX solicitudes_invitado_pendientes ON public.solicitudes_invitado USING btree (estado, creado_en);


--
-- Name: solicitudes_privacidad_estado; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX solicitudes_privacidad_estado ON public.solicitudes_datos_personales USING btree (estado, creado_en DESC);


--
-- Name: solicitudes_privacidad_pais; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX solicitudes_privacidad_pais ON public.solicitudes_datos_personales USING btree (pais_id, creado_en DESC);


--
-- Name: accesos_invitado accesos_invitado_auditoria_trigger; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER accesos_invitado_auditoria_trigger AFTER INSERT OR DELETE OR UPDATE ON public.accesos_invitado FOR EACH ROW EXECUTE FUNCTION private.auditar_acceso_invitado();


--
-- Name: accion_indicador accion_indicador_auditoria_trigger; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER accion_indicador_auditoria_trigger AFTER INSERT OR DELETE OR UPDATE ON public.accion_indicador FOR EACH ROW EXECUTE FUNCTION public.registrar_auditoria();


--
-- Name: acciones acciones_auditoria_trigger; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER acciones_auditoria_trigger AFTER INSERT OR DELETE OR UPDATE ON public.acciones FOR EACH ROW EXECUTE FUNCTION public.registrar_auditoria();


--
-- Name: acciones acciones_heredar_pais; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER acciones_heredar_pais BEFORE INSERT OR UPDATE ON public.acciones FOR EACH ROW EXECUTE FUNCTION public.heredar_pais('planes', 'plan_id');


--
-- Name: acciones acciones_incrementar_version; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER acciones_incrementar_version BEFORE UPDATE ON public.acciones FOR EACH ROW EXECUTE FUNCTION public.incrementar_version();


--
-- Name: acciones acciones_propagar_pais; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER acciones_propagar_pais AFTER UPDATE OF pais_id ON public.acciones FOR EACH ROW EXECUTE FUNCTION public.propagar_pais_origen_compromiso();


--
-- Name: acciones acciones_propagar_pais_evidencias; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER acciones_propagar_pais_evidencias AFTER UPDATE OF pais_id ON public.acciones FOR EACH ROW EXECUTE FUNCTION public.propagar_pais_evidencias();


--
-- Name: acciones acciones_validar_linea_rf103; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER acciones_validar_linea_rf103 BEFORE INSERT OR UPDATE OF plan_id, linea_accion_id ON public.acciones FOR EACH ROW EXECUTE FUNCTION private.validar_linea_accion_rf103();


--
-- Name: acta_asistentes acta_asistentes_auditoria_trigger; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER acta_asistentes_auditoria_trigger AFTER INSERT OR DELETE OR UPDATE ON public.acta_asistentes FOR EACH ROW EXECUTE FUNCTION public.registrar_auditoria();


--
-- Name: actas actas_auditoria_trigger; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER actas_auditoria_trigger AFTER INSERT OR DELETE OR UPDATE ON public.actas FOR EACH ROW EXECUTE FUNCTION public.registrar_auditoria();


--
-- Name: actas actas_heredar_pais; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER actas_heredar_pais BEFORE INSERT OR UPDATE ON public.actas FOR EACH ROW EXECUTE FUNCTION public.heredar_pais('planes', 'plan_id');


--
-- Name: actas actas_propagar_pais; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER actas_propagar_pais AFTER UPDATE OF pais_id ON public.actas FOR EACH ROW EXECUTE FUNCTION public.propagar_pais_origen_compromiso();


--
-- Name: actas actas_propagar_pais_evidencias; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER actas_propagar_pais_evidencias AFTER UPDATE OF pais_id ON public.actas FOR EACH ROW EXECUTE FUNCTION public.propagar_pais_evidencias();


--
-- Name: actas actas_validar_fecha; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER actas_validar_fecha BEFORE INSERT OR UPDATE ON public.actas FOR EACH ROW EXECUTE FUNCTION public.validar_fecha_acta();


--
-- Name: auditoria auditoria_inmutable_trigger; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER auditoria_inmutable_trigger BEFORE DELETE OR UPDATE ON public.auditoria FOR EACH ROW EXECUTE FUNCTION public.bloquear_modificacion_auditoria();


--
-- Name: cobertura_temporal cobertura_temporal_auditoria_trigger; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER cobertura_temporal_auditoria_trigger AFTER INSERT OR DELETE OR UPDATE ON public.cobertura_temporal FOR EACH ROW EXECUTE FUNCTION public.registrar_auditoria();


--
-- Name: cobertura_temporal cobertura_temporal_validar; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER cobertura_temporal_validar BEFORE INSERT OR UPDATE ON public.cobertura_temporal FOR EACH ROW EXECUTE FUNCTION public.validar_cobertura_temporal();


--
-- Name: compromisos compromisos_auditoria_trigger; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER compromisos_auditoria_trigger AFTER INSERT OR DELETE OR UPDATE ON public.compromisos FOR EACH ROW EXECUTE FUNCTION public.registrar_auditoria();


--
-- Name: compromisos compromisos_heredar_pais; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER compromisos_heredar_pais BEFORE INSERT OR UPDATE ON public.compromisos FOR EACH ROW EXECUTE FUNCTION public.heredar_pais('actas', 'acta_id', 'acciones', 'accion_id');


--
-- Name: compromisos compromisos_incrementar_version; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER compromisos_incrementar_version BEFORE UPDATE ON public.compromisos FOR EACH ROW EXECUTE FUNCTION public.incrementar_version();


--
-- Name: compromisos compromisos_validar_origen; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER compromisos_validar_origen BEFORE INSERT OR UPDATE ON public.compromisos FOR EACH ROW EXECUTE FUNCTION public.validar_origen_compromiso();


--
-- Name: consentimientos consentimientos_auditoria_trigger; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER consentimientos_auditoria_trigger AFTER INSERT OR DELETE OR UPDATE ON public.consentimientos FOR EACH ROW EXECUTE FUNCTION public.registrar_auditoria();


--
-- Name: diagnostico_versiones diagnostico_versiones_auditoria_trigger; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER diagnostico_versiones_auditoria_trigger AFTER INSERT OR DELETE OR UPDATE ON public.diagnostico_versiones FOR EACH ROW EXECUTE FUNCTION public.registrar_auditoria();


--
-- Name: diagnosticos diagnosticos_auditoria_trigger; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER diagnosticos_auditoria_trigger AFTER INSERT OR DELETE OR UPDATE ON public.diagnosticos FOR EACH ROW EXECUTE FUNCTION public.registrar_auditoria();


--
-- Name: diagnosticos diagnosticos_heredar_pais; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER diagnosticos_heredar_pais BEFORE INSERT OR UPDATE ON public.diagnosticos FOR EACH ROW EXECUTE FUNCTION public.heredar_pais('organizaciones', 'organizacion_id');


--
-- Name: diagnosticos diagnosticos_versionar; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER diagnosticos_versionar BEFORE UPDATE ON public.diagnosticos FOR EACH ROW EXECUTE FUNCTION public.versionar_diagnostico();


--
-- Name: documentos_legales documentos_legales_auditoria_trigger; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER documentos_legales_auditoria_trigger AFTER INSERT OR DELETE OR UPDATE ON public.documentos_legales FOR EACH ROW EXECUTE FUNCTION public.registrar_auditoria();


--
-- Name: donacion_respaldos donacion_respaldos_auditoria_trigger; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER donacion_respaldos_auditoria_trigger AFTER INSERT OR DELETE OR UPDATE ON public.donacion_respaldos FOR EACH ROW EXECUTE FUNCTION public.registrar_auditoria();


--
-- Name: donacion_respaldos donacion_respaldos_bloquear_contexto; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER donacion_respaldos_bloquear_contexto BEFORE INSERT ON public.donacion_respaldos FOR EACH ROW EXECUTE FUNCTION public.donacion_bloquear_contexto_archivo();


--
-- Name: donaciones donaciones_auditoria_trigger; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER donaciones_auditoria_trigger AFTER INSERT OR DELETE OR UPDATE ON public.donaciones FOR EACH ROW EXECUTE FUNCTION public.registrar_auditoria();


--
-- Name: donaciones donaciones_conservar_contexto_archivos; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER donaciones_conservar_contexto_archivos BEFORE UPDATE OF organizacion_id ON public.donaciones FOR EACH ROW EXECUTE FUNCTION public.donacion_conservar_contexto_archivos();


--
-- Name: donaciones donaciones_heredar_pais; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER donaciones_heredar_pais BEFORE INSERT OR UPDATE ON public.donaciones FOR EACH ROW EXECUTE FUNCTION public.heredar_pais('organizaciones', 'organizacion_id');


--
-- Name: donaciones donaciones_incrementar_version; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER donaciones_incrementar_version BEFORE UPDATE ON public.donaciones FOR EACH ROW EXECUTE FUNCTION public.incrementar_version();


--
-- Name: donaciones donaciones_propagar_pais_evidencias; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER donaciones_propagar_pais_evidencias AFTER UPDATE OF pais_id ON public.donaciones FOR EACH ROW EXECUTE FUNCTION public.propagar_pais_evidencias();


--
-- Name: evidencias evidencias_auditoria_trigger; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER evidencias_auditoria_trigger AFTER INSERT OR DELETE OR UPDATE ON public.evidencias FOR EACH ROW EXECUTE FUNCTION public.registrar_auditoria();


--
-- Name: evidencias evidencias_donacion_bloquear_contexto; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER evidencias_donacion_bloquear_contexto BEFORE INSERT OR UPDATE OF origen_tipo, origen_id ON public.evidencias FOR EACH ROW EXECUTE FUNCTION public.donacion_bloquear_contexto_archivo();


--
-- Name: evidencias evidencias_heredar_pais; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER evidencias_heredar_pais BEFORE INSERT OR UPDATE ON public.evidencias FOR EACH ROW EXECUTE FUNCTION public.heredar_pais_evidencia();


--
-- Name: evidencias evidencias_publicable_consentida; Type: TRIGGER; Schema: public; Owner: -
--

CREATE CONSTRAINT TRIGGER evidencias_publicable_consentida AFTER INSERT OR UPDATE OF publicable ON public.evidencias DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION public.validar_publicabilidad_evidencia();


--
-- Name: evidencias evidencias_validar_ruta; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER evidencias_validar_ruta BEFORE INSERT OR UPDATE ON public.evidencias FOR EACH ROW EXECUTE FUNCTION public.validar_ruta_evidencia();


--
-- Name: evidencias evidencias_version_trigger; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER evidencias_version_trigger BEFORE UPDATE ON public.evidencias FOR EACH ROW EXECUTE FUNCTION public.incrementar_version_evidencia();


--
-- Name: expedientes_legales expedientes_legales_auditoria_trigger; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER expedientes_legales_auditoria_trigger AFTER INSERT OR DELETE OR UPDATE ON public.expedientes_legales FOR EACH ROW EXECUTE FUNCTION public.registrar_auditoria();


--
-- Name: expedientes_legales expedientes_legales_heredar_pais; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER expedientes_legales_heredar_pais BEFORE INSERT OR UPDATE ON public.expedientes_legales FOR EACH ROW EXECUTE FUNCTION public.heredar_pais('organizaciones', 'organizacion_id');


--
-- Name: indicadores indicadores_auditoria_trigger; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER indicadores_auditoria_trigger AFTER INSERT OR DELETE OR UPDATE ON public.indicadores FOR EACH ROW EXECUTE FUNCTION public.registrar_auditoria();


--
-- Name: lineas_accion lineas_accion_auditoria_trigger; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER lineas_accion_auditoria_trigger AFTER INSERT OR DELETE OR UPDATE ON public.lineas_accion FOR EACH ROW EXECUTE FUNCTION public.registrar_auditoria();


--
-- Name: lineas_accion lineas_validar_programa_rf103; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER lineas_validar_programa_rf103 BEFORE UPDATE OF programa_id, eliminado_en ON public.lineas_accion FOR EACH ROW EXECUTE FUNCTION private.validar_programa_linea_rf103();


--
-- Name: organizaciones organizaciones_auditoria_trigger; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER organizaciones_auditoria_trigger AFTER INSERT OR DELETE OR UPDATE ON public.organizaciones FOR EACH ROW EXECUTE FUNCTION public.registrar_auditoria();


--
-- Name: organizaciones organizaciones_incrementar_version; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER organizaciones_incrementar_version BEFORE UPDATE ON public.organizaciones FOR EACH ROW EXECUTE FUNCTION public.incrementar_version();


--
-- Name: organizaciones organizaciones_propagar_pais; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER organizaciones_propagar_pais AFTER UPDATE OF pais_id ON public.organizaciones FOR EACH ROW EXECUTE FUNCTION public.propagar_pais_organizacion();


--
-- Name: paises paises_auditoria_trigger; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER paises_auditoria_trigger AFTER INSERT OR DELETE OR UPDATE ON public.paises FOR EACH ROW EXECUTE FUNCTION public.registrar_auditoria();


--
-- Name: perfiles perfiles_auditoria_trigger; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER perfiles_auditoria_trigger AFTER INSERT OR DELETE OR UPDATE ON public.perfiles FOR EACH ROW EXECUTE FUNCTION public.registrar_auditoria();


--
-- Name: perfiles perfiles_cambio_rol_seguridad; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER perfiles_cambio_rol_seguridad AFTER UPDATE OF rol ON public.perfiles FOR EACH ROW EXECUTE FUNCTION public.registrar_cambio_rol();


--
-- Name: perfiles perfiles_ultimo_administrador; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER perfiles_ultimo_administrador BEFORE UPDATE ON public.perfiles FOR EACH ROW EXECUTE FUNCTION public.proteger_ultimo_administrador();


--
-- Name: planes planes_auditoria_trigger; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER planes_auditoria_trigger AFTER INSERT OR DELETE OR UPDATE ON public.planes FOR EACH ROW EXECUTE FUNCTION public.registrar_auditoria();


--
-- Name: planes planes_heredar_pais; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER planes_heredar_pais BEFORE INSERT OR UPDATE ON public.planes FOR EACH ROW EXECUTE FUNCTION public.heredar_pais('organizaciones', 'organizacion_id');


--
-- Name: planes planes_incrementar_version; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER planes_incrementar_version BEFORE UPDATE ON public.planes FOR EACH ROW EXECUTE FUNCTION public.incrementar_version();


--
-- Name: planes planes_propagar_pais; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER planes_propagar_pais AFTER UPDATE OF pais_id ON public.planes FOR EACH ROW EXECUTE FUNCTION public.propagar_pais_plan();


--
-- Name: planes planes_propagar_pais_evidencias; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER planes_propagar_pais_evidencias AFTER UPDATE OF pais_id ON public.planes FOR EACH ROW EXECUTE FUNCTION public.propagar_pais_evidencias();


--
-- Name: planes planes_validar_programa_rf103; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER planes_validar_programa_rf103 BEFORE INSERT OR UPDATE OF programa_id ON public.planes FOR EACH ROW EXECUTE FUNCTION private.validar_programa_plan_rf103();


--
-- Name: programas programas_auditoria_trigger; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER programas_auditoria_trigger AFTER INSERT OR DELETE OR UPDATE ON public.programas FOR EACH ROW EXECUTE FUNCTION public.registrar_auditoria();


--
-- Name: solicitudes_cotizacion solicitudes_cotizacion_auditoria_trigger; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER solicitudes_cotizacion_auditoria_trigger AFTER INSERT OR DELETE OR UPDATE ON public.solicitudes_cotizacion FOR EACH ROW EXECUTE FUNCTION public.registrar_auditoria();


--
-- Name: solicitudes_invitado solicitudes_invitado_auditoria_trigger; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER solicitudes_invitado_auditoria_trigger AFTER INSERT OR DELETE OR UPDATE ON public.solicitudes_invitado FOR EACH ROW EXECUTE FUNCTION public.registrar_auditoria();


--
-- Name: solicitudes_datos_personales solicitudes_privacidad_auditoria_trigger; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER solicitudes_privacidad_auditoria_trigger AFTER INSERT OR DELETE OR UPDATE ON public.solicitudes_datos_personales FOR EACH ROW EXECUTE FUNCTION public.registrar_auditoria();


--
-- Name: solicitudes_datos_personales solicitudes_privacidad_version_trigger; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER solicitudes_privacidad_version_trigger BEFORE UPDATE ON public.solicitudes_datos_personales FOR EACH ROW EXECUTE FUNCTION public.actualizar_solicitud_privacidad();


--
-- Name: organizaciones trg_controlar_edicion_historicas; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_controlar_edicion_historicas BEFORE UPDATE ON public.organizaciones FOR EACH ROW EXECUTE FUNCTION public.controlar_edicion_historicas();


--
-- Name: accesos_invitado accesos_invitado_solicitud_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.accesos_invitado
    ADD CONSTRAINT accesos_invitado_solicitud_id_fkey FOREIGN KEY (solicitud_id) REFERENCES public.solicitudes_invitado(id) ON DELETE CASCADE;


--
-- Name: accion_indicador accion_indicador_accion_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.accion_indicador
    ADD CONSTRAINT accion_indicador_accion_id_fkey FOREIGN KEY (accion_id) REFERENCES public.acciones(id) ON DELETE CASCADE;


--
-- Name: accion_indicador accion_indicador_indicador_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.accion_indicador
    ADD CONSTRAINT accion_indicador_indicador_id_fkey FOREIGN KEY (indicador_id) REFERENCES public.indicadores(id);


--
-- Name: acciones acciones_linea_accion_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.acciones
    ADD CONSTRAINT acciones_linea_accion_fkey FOREIGN KEY (linea_accion_id) REFERENCES public.lineas_accion(id) ON DELETE RESTRICT;


--
-- Name: acciones acciones_pais_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.acciones
    ADD CONSTRAINT acciones_pais_id_fkey FOREIGN KEY (pais_id) REFERENCES public.paises(id);


--
-- Name: acciones acciones_plan_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.acciones
    ADD CONSTRAINT acciones_plan_id_fkey FOREIGN KEY (plan_id) REFERENCES public.planes(id) ON DELETE CASCADE;


--
-- Name: acciones acciones_responsable_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.acciones
    ADD CONSTRAINT acciones_responsable_id_fkey FOREIGN KEY (responsable_id) REFERENCES public.perfiles(id);


--
-- Name: acta_asistentes acta_asistentes_acta_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.acta_asistentes
    ADD CONSTRAINT acta_asistentes_acta_id_fkey FOREIGN KEY (acta_id) REFERENCES public.actas(id) ON DELETE CASCADE;


--
-- Name: acta_asistentes acta_asistentes_perfil_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.acta_asistentes
    ADD CONSTRAINT acta_asistentes_perfil_id_fkey FOREIGN KEY (perfil_id) REFERENCES public.perfiles(id);


--
-- Name: actas actas_accion_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.actas
    ADD CONSTRAINT actas_accion_id_fkey FOREIGN KEY (accion_id) REFERENCES public.acciones(id) ON DELETE CASCADE;


--
-- Name: actas actas_creada_por_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.actas
    ADD CONSTRAINT actas_creada_por_fkey FOREIGN KEY (creada_por) REFERENCES public.perfiles(id);


--
-- Name: actas actas_pais_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.actas
    ADD CONSTRAINT actas_pais_id_fkey FOREIGN KEY (pais_id) REFERENCES public.paises(id);


--
-- Name: actas actas_plan_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.actas
    ADD CONSTRAINT actas_plan_id_fkey FOREIGN KEY (plan_id) REFERENCES public.planes(id) ON DELETE CASCADE;


--
-- Name: cobertura_temporal cobertura_temporal_coordinador_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.cobertura_temporal
    ADD CONSTRAINT cobertura_temporal_coordinador_id_fkey FOREIGN KEY (coordinador_id) REFERENCES public.perfiles(id);


--
-- Name: cobertura_temporal cobertura_temporal_otorgada_por_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.cobertura_temporal
    ADD CONSTRAINT cobertura_temporal_otorgada_por_fkey FOREIGN KEY (otorgada_por) REFERENCES public.perfiles(id);


--
-- Name: cobertura_temporal cobertura_temporal_pais_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.cobertura_temporal
    ADD CONSTRAINT cobertura_temporal_pais_id_fkey FOREIGN KEY (pais_id) REFERENCES public.paises(id);


--
-- Name: compromisos compromisos_accion_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.compromisos
    ADD CONSTRAINT compromisos_accion_id_fkey FOREIGN KEY (accion_id) REFERENCES public.acciones(id) ON DELETE CASCADE;


--
-- Name: compromisos compromisos_acta_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.compromisos
    ADD CONSTRAINT compromisos_acta_id_fkey FOREIGN KEY (acta_id) REFERENCES public.actas(id) ON DELETE CASCADE;


--
-- Name: compromisos compromisos_pais_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.compromisos
    ADD CONSTRAINT compromisos_pais_id_fkey FOREIGN KEY (pais_id) REFERENCES public.paises(id);


--
-- Name: consentimientos consentimientos_declarado_por_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.consentimientos
    ADD CONSTRAINT consentimientos_declarado_por_fkey FOREIGN KEY (declarado_por) REFERENCES public.perfiles(id);


--
-- Name: consentimientos consentimientos_evidencia_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.consentimientos
    ADD CONSTRAINT consentimientos_evidencia_id_fkey FOREIGN KEY (evidencia_id) REFERENCES public.evidencias(id) ON DELETE CASCADE;


--
-- Name: diagnostico_versiones diagnostico_versiones_creado_por_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.diagnostico_versiones
    ADD CONSTRAINT diagnostico_versiones_creado_por_fkey FOREIGN KEY (creado_por) REFERENCES public.perfiles(id);


--
-- Name: diagnostico_versiones diagnostico_versiones_diagnostico_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.diagnostico_versiones
    ADD CONSTRAINT diagnostico_versiones_diagnostico_id_fkey FOREIGN KEY (diagnostico_id) REFERENCES public.diagnosticos(id) ON DELETE CASCADE;


--
-- Name: diagnosticos diagnosticos_actualizado_por_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.diagnosticos
    ADD CONSTRAINT diagnosticos_actualizado_por_fkey FOREIGN KEY (actualizado_por) REFERENCES public.perfiles(id);


--
-- Name: diagnosticos diagnosticos_organizacion_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.diagnosticos
    ADD CONSTRAINT diagnosticos_organizacion_id_fkey FOREIGN KEY (organizacion_id) REFERENCES public.organizaciones(id) ON DELETE CASCADE;


--
-- Name: diagnosticos diagnosticos_pais_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.diagnosticos
    ADD CONSTRAINT diagnosticos_pais_id_fkey FOREIGN KEY (pais_id) REFERENCES public.paises(id);


--
-- Name: documentos_legales documentos_legales_expediente_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.documentos_legales
    ADD CONSTRAINT documentos_legales_expediente_id_fkey FOREIGN KEY (expediente_id) REFERENCES public.expedientes_legales(id) ON DELETE CASCADE;


--
-- Name: documentos_legales documentos_legales_subido_por_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.documentos_legales
    ADD CONSTRAINT documentos_legales_subido_por_fkey FOREIGN KEY (subido_por) REFERENCES public.perfiles(id);


--
-- Name: donacion_respaldos donacion_respaldos_donacion_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.donacion_respaldos
    ADD CONSTRAINT donacion_respaldos_donacion_id_fkey FOREIGN KEY (donacion_id) REFERENCES public.donaciones(id) ON DELETE CASCADE;


--
-- Name: donacion_respaldos donacion_respaldos_subido_por_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.donacion_respaldos
    ADD CONSTRAINT donacion_respaldos_subido_por_fkey FOREIGN KEY (subido_por) REFERENCES public.perfiles(id);


--
-- Name: donaciones donaciones_organizacion_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.donaciones
    ADD CONSTRAINT donaciones_organizacion_id_fkey FOREIGN KEY (organizacion_id) REFERENCES public.organizaciones(id) ON DELETE CASCADE;


--
-- Name: donaciones donaciones_pais_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.donaciones
    ADD CONSTRAINT donaciones_pais_id_fkey FOREIGN KEY (pais_id) REFERENCES public.paises(id);


--
-- Name: donaciones donaciones_programa_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.donaciones
    ADD CONSTRAINT donaciones_programa_id_fkey FOREIGN KEY (programa_id) REFERENCES public.programas(id);


--
-- Name: donaciones donaciones_registrada_por_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.donaciones
    ADD CONSTRAINT donaciones_registrada_por_fkey FOREIGN KEY (registrada_por) REFERENCES public.perfiles(id);


--
-- Name: evidencias evidencias_pais_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.evidencias
    ADD CONSTRAINT evidencias_pais_id_fkey FOREIGN KEY (pais_id) REFERENCES public.paises(id);


--
-- Name: evidencias evidencias_subida_por_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.evidencias
    ADD CONSTRAINT evidencias_subida_por_fkey FOREIGN KEY (subida_por) REFERENCES public.perfiles(id);


--
-- Name: expedientes_legales expedientes_legales_organizacion_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.expedientes_legales
    ADD CONSTRAINT expedientes_legales_organizacion_id_fkey FOREIGN KEY (organizacion_id) REFERENCES public.organizaciones(id) ON DELETE CASCADE;


--
-- Name: expedientes_legales expedientes_legales_pais_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.expedientes_legales
    ADD CONSTRAINT expedientes_legales_pais_id_fkey FOREIGN KEY (pais_id) REFERENCES public.paises(id);


--
-- Name: lineas_accion lineas_accion_programa_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.lineas_accion
    ADD CONSTRAINT lineas_accion_programa_id_fkey FOREIGN KEY (programa_id) REFERENCES public.programas(id) ON DELETE CASCADE;


--
-- Name: organizaciones organizaciones_pais_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.organizaciones
    ADD CONSTRAINT organizaciones_pais_id_fkey FOREIGN KEY (pais_id) REFERENCES public.paises(id);


--
-- Name: perfiles perfiles_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.perfiles
    ADD CONSTRAINT perfiles_id_fkey FOREIGN KEY (id) REFERENCES auth.users(id) ON DELETE RESTRICT;


--
-- Name: perfiles perfiles_pais_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.perfiles
    ADD CONSTRAINT perfiles_pais_id_fkey FOREIGN KEY (pais_id) REFERENCES public.paises(id);


--
-- Name: planes planes_organizacion_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.planes
    ADD CONSTRAINT planes_organizacion_id_fkey FOREIGN KEY (organizacion_id) REFERENCES public.organizaciones(id) ON DELETE CASCADE;


--
-- Name: planes planes_pais_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.planes
    ADD CONSTRAINT planes_pais_id_fkey FOREIGN KEY (pais_id) REFERENCES public.paises(id);


--
-- Name: planes planes_programa_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.planes
    ADD CONSTRAINT planes_programa_id_fkey FOREIGN KEY (programa_id) REFERENCES public.programas(id);


--
-- Name: planes planes_responsable_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.planes
    ADD CONSTRAINT planes_responsable_id_fkey FOREIGN KEY (responsable_id) REFERENCES public.perfiles(id);


--
-- Name: productos_cotizacion productos_cotizacion_organizacion_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.productos_cotizacion
    ADD CONSTRAINT productos_cotizacion_organizacion_id_fkey FOREIGN KEY (organizacion_id) REFERENCES public.organizaciones(id);


--
-- Name: productos_cotizacion productos_cotizacion_pais_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.productos_cotizacion
    ADD CONSTRAINT productos_cotizacion_pais_id_fkey FOREIGN KEY (pais_id) REFERENCES public.paises(id);


--
-- Name: seguridad_eventos_auth seguridad_eventos_auth_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.seguridad_eventos_auth
    ADD CONSTRAINT seguridad_eventos_auth_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE SET NULL;


--
-- Name: solicitudes_cotizacion_detalle solicitudes_cotizacion_detalle_organizacion_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.solicitudes_cotizacion_detalle
    ADD CONSTRAINT solicitudes_cotizacion_detalle_organizacion_id_fkey FOREIGN KEY (organizacion_id) REFERENCES public.organizaciones(id);


--
-- Name: solicitudes_cotizacion_detalle solicitudes_cotizacion_detalle_producto_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.solicitudes_cotizacion_detalle
    ADD CONSTRAINT solicitudes_cotizacion_detalle_producto_id_fkey FOREIGN KEY (producto_id) REFERENCES public.productos_cotizacion(id);


--
-- Name: solicitudes_cotizacion_detalle solicitudes_cotizacion_detalle_solicitud_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.solicitudes_cotizacion_detalle
    ADD CONSTRAINT solicitudes_cotizacion_detalle_solicitud_id_fkey FOREIGN KEY (solicitud_id) REFERENCES public.solicitudes_cotizacion(id) ON DELETE CASCADE;


--
-- Name: solicitudes_cotizacion solicitudes_cotizacion_gestionada_por_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.solicitudes_cotizacion
    ADD CONSTRAINT solicitudes_cotizacion_gestionada_por_fkey FOREIGN KEY (gestionada_por) REFERENCES public.perfiles(id);


--
-- Name: solicitudes_cotizacion solicitudes_cotizacion_organizacion_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.solicitudes_cotizacion
    ADD CONSTRAINT solicitudes_cotizacion_organizacion_id_fkey FOREIGN KEY (organizacion_id) REFERENCES public.organizaciones(id);


--
-- Name: solicitudes_cotizacion solicitudes_cotizacion_pais_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.solicitudes_cotizacion
    ADD CONSTRAINT solicitudes_cotizacion_pais_id_fkey FOREIGN KEY (pais_id) REFERENCES public.paises(id);


--
-- Name: solicitudes_datos_personales solicitudes_datos_personales_pais_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.solicitudes_datos_personales
    ADD CONSTRAINT solicitudes_datos_personales_pais_id_fkey FOREIGN KEY (pais_id) REFERENCES public.paises(id);


--
-- Name: solicitudes_datos_personales solicitudes_datos_personales_registrada_por_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.solicitudes_datos_personales
    ADD CONSTRAINT solicitudes_datos_personales_registrada_por_fkey FOREIGN KEY (registrada_por) REFERENCES public.perfiles(id);


--
-- Name: solicitudes_datos_personales solicitudes_datos_personales_responsable_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.solicitudes_datos_personales
    ADD CONSTRAINT solicitudes_datos_personales_responsable_id_fkey FOREIGN KEY (responsable_id) REFERENCES public.perfiles(id);


--
-- Name: solicitudes_invitado solicitudes_invitado_revisada_por_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.solicitudes_invitado
    ADD CONSTRAINT solicitudes_invitado_revisada_por_fkey FOREIGN KEY (revisada_por) REFERENCES public.perfiles(id);


--
-- Name: rf103_guardas; Type: ROW SECURITY; Schema: private; Owner: -
--

ALTER TABLE private.rf103_guardas ENABLE ROW LEVEL SECURITY;

--
-- Name: acciones Lectura de acciones por pais; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Lectura de acciones por pais" ON public.acciones FOR SELECT TO authenticated USING (( SELECT public.puede_leer_pais(NULL::uuid) AS puede_leer_pais));


--
-- Name: auditoria Lectura de auditoria solo para administrador; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Lectura de auditoria solo para administrador" ON public.auditoria FOR SELECT TO authenticated USING (public.es_administrador());


--
-- Name: organizaciones Lectura de organizaciones por pais; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Lectura de organizaciones por pais" ON public.organizaciones FOR SELECT TO authenticated USING (( SELECT public.puede_leer_pais(NULL::uuid) AS puede_leer_pais));


--
-- Name: planes Lectura de planes por pais; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Lectura de planes por pais" ON public.planes FOR SELECT TO authenticated USING (( SELECT public.puede_leer_pais(NULL::uuid) AS puede_leer_pais));


--
-- Name: accesos_invitado; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.accesos_invitado ENABLE ROW LEVEL SECURITY;

--
-- Name: accion_indicador; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.accion_indicador ENABLE ROW LEVEL SECURITY;

--
-- Name: accion_indicador accion_indicador_alta_pais_autorizado; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY accion_indicador_alta_pais_autorizado ON public.accion_indicador FOR INSERT TO authenticated WITH CHECK (public.puede_escribir_pais(public.pais_de_accion(accion_id)));


--
-- Name: accion_indicador accion_indicador_baja_pais_autorizado; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY accion_indicador_baja_pais_autorizado ON public.accion_indicador FOR DELETE TO authenticated USING (public.puede_escribir_pais(public.pais_de_accion(accion_id)));


--
-- Name: accion_indicador accion_indicador_edicion_pais_autorizado; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY accion_indicador_edicion_pais_autorizado ON public.accion_indicador FOR UPDATE TO authenticated USING (public.puede_escribir_pais(public.pais_de_accion(accion_id))) WITH CHECK (public.puede_escribir_pais(public.pais_de_accion(accion_id)));


--
-- Name: accion_indicador accion_indicador_lectura; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY accion_indicador_lectura ON public.accion_indicador FOR SELECT TO authenticated USING (public.puede_leer_pais(public.pais_de_accion(accion_id)));


--
-- Name: acciones; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.acciones ENABLE ROW LEVEL SECURITY;

--
-- Name: acciones acciones_alta_pais_autorizado; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY acciones_alta_pais_autorizado ON public.acciones FOR INSERT TO authenticated WITH CHECK (public.puede_escribir_pais(pais_id));


--
-- Name: acciones acciones_edicion_pais_autorizado; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY acciones_edicion_pais_autorizado ON public.acciones FOR UPDATE TO authenticated USING (public.puede_escribir_pais(pais_id)) WITH CHECK (public.puede_escribir_pais(pais_id));


--
-- Name: acta_asistentes; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.acta_asistentes ENABLE ROW LEVEL SECURITY;

--
-- Name: acta_asistentes acta_asistentes_alta_pais_autorizado; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY acta_asistentes_alta_pais_autorizado ON public.acta_asistentes FOR INSERT TO authenticated WITH CHECK (public.puede_escribir_pais(public.pais_de_acta(acta_id)));


--
-- Name: acta_asistentes acta_asistentes_baja_pais_autorizado; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY acta_asistentes_baja_pais_autorizado ON public.acta_asistentes FOR DELETE TO authenticated USING (public.puede_escribir_pais(public.pais_de_acta(acta_id)));


--
-- Name: acta_asistentes acta_asistentes_edicion_pais_autorizado; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY acta_asistentes_edicion_pais_autorizado ON public.acta_asistentes FOR UPDATE TO authenticated USING (public.puede_escribir_pais(public.pais_de_acta(acta_id))) WITH CHECK (public.puede_escribir_pais(public.pais_de_acta(acta_id)));


--
-- Name: acta_asistentes acta_asistentes_lectura_personal; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY acta_asistentes_lectura_personal ON public.acta_asistentes FOR SELECT TO authenticated USING ((public.es_personal_fge() AND public.puede_leer_pais(public.pais_de_acta(acta_id))));


--
-- Name: actas; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.actas ENABLE ROW LEVEL SECURITY;

--
-- Name: actas actas_alta_pais_autorizado; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY actas_alta_pais_autorizado ON public.actas FOR INSERT TO authenticated WITH CHECK (public.puede_escribir_pais(pais_id));


--
-- Name: actas actas_edicion_pais_autorizado; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY actas_edicion_pais_autorizado ON public.actas FOR UPDATE TO authenticated USING (public.puede_escribir_pais(pais_id)) WITH CHECK (public.puede_escribir_pais(pais_id));


--
-- Name: actas actas_lectura_personal; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY actas_lectura_personal ON public.actas FOR SELECT TO authenticated USING ((public.es_personal_fge() AND public.puede_leer_pais(pais_id)));


--
-- Name: auditoria; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.auditoria ENABLE ROW LEVEL SECURITY;

--
-- Name: cobertura_temporal cobertura_alta_administrador; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY cobertura_alta_administrador ON public.cobertura_temporal FOR INSERT TO authenticated WITH CHECK (public.es_administrador());


--
-- Name: cobertura_temporal cobertura_edicion_administrador; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY cobertura_edicion_administrador ON public.cobertura_temporal FOR UPDATE TO authenticated USING (public.es_administrador()) WITH CHECK (public.es_administrador());


--
-- Name: cobertura_temporal cobertura_lectura_propia; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY cobertura_lectura_propia ON public.cobertura_temporal FOR SELECT TO authenticated USING (((coordinador_id = auth.uid()) OR public.es_administrador()));


--
-- Name: cobertura_temporal; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.cobertura_temporal ENABLE ROW LEVEL SECURITY;

--
-- Name: compromisos; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.compromisos ENABLE ROW LEVEL SECURITY;

--
-- Name: compromisos compromisos_alta_pais_autorizado; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY compromisos_alta_pais_autorizado ON public.compromisos FOR INSERT TO authenticated WITH CHECK (public.puede_escribir_pais(pais_id));


--
-- Name: compromisos compromisos_edicion_pais_autorizado; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY compromisos_edicion_pais_autorizado ON public.compromisos FOR UPDATE TO authenticated USING (public.puede_escribir_pais(pais_id)) WITH CHECK (public.puede_escribir_pais(pais_id));


--
-- Name: compromisos compromisos_lectura_personal; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY compromisos_lectura_personal ON public.compromisos FOR SELECT TO authenticated USING ((public.es_personal_fge() AND public.puede_leer_pais(pais_id)));


--
-- Name: consentimientos; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.consentimientos ENABLE ROW LEVEL SECURITY;

--
-- Name: consentimientos consentimientos_alta_pais_autorizado; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY consentimientos_alta_pais_autorizado ON public.consentimientos FOR INSERT TO authenticated WITH CHECK ((public.puede_escribir_pais(public.pais_de_evidencia(evidencia_id)) AND (declarado_por = auth.uid())));


--
-- Name: consentimientos consentimientos_lectura_personal; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY consentimientos_lectura_personal ON public.consentimientos FOR SELECT TO authenticated USING ((public.es_personal_fge() AND public.puede_leer_pais(public.pais_de_evidencia(evidencia_id))));


--
-- Name: diagnostico_versiones; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.diagnostico_versiones ENABLE ROW LEVEL SECURITY;

--
-- Name: diagnostico_versiones diagnostico_versiones_lectura_pais; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY diagnostico_versiones_lectura_pais ON public.diagnostico_versiones FOR SELECT TO authenticated USING (public.puede_leer_pais(public.pais_de_diagnostico(diagnostico_id)));


--
-- Name: diagnosticos; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.diagnosticos ENABLE ROW LEVEL SECURITY;

--
-- Name: diagnosticos diagnosticos_alta_pais; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY diagnosticos_alta_pais ON public.diagnosticos FOR INSERT TO authenticated WITH CHECK (public.puede_escribir_pais(pais_id));


--
-- Name: diagnosticos diagnosticos_edicion_pais; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY diagnosticos_edicion_pais ON public.diagnosticos FOR UPDATE TO authenticated USING (public.puede_escribir_pais(pais_id)) WITH CHECK (public.puede_escribir_pais(pais_id));


--
-- Name: diagnosticos diagnosticos_lectura_pais; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY diagnosticos_lectura_pais ON public.diagnosticos FOR SELECT TO authenticated USING (public.puede_leer_pais(pais_id));


--
-- Name: documentos_legales; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.documentos_legales ENABLE ROW LEVEL SECURITY;

--
-- Name: documentos_legales documentos_legales_alta; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY documentos_legales_alta ON public.documentos_legales FOR INSERT TO authenticated WITH CHECK (public.puede_escribir_pais(public.pais_de_expediente(expediente_id)));


--
-- Name: documentos_legales documentos_legales_edicion; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY documentos_legales_edicion ON public.documentos_legales FOR UPDATE TO authenticated USING (((eliminado_en IS NULL) AND public.puede_escribir_pais(public.pais_de_expediente(expediente_id)))) WITH CHECK (public.puede_escribir_pais(public.pais_de_expediente(expediente_id)));


--
-- Name: documentos_legales documentos_legales_lectura; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY documentos_legales_lectura ON public.documentos_legales FOR SELECT TO authenticated USING (((eliminado_en IS NULL) AND public.puede_leer_legal(public.pais_de_expediente(expediente_id))));


--
-- Name: donacion_respaldos; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.donacion_respaldos ENABLE ROW LEVEL SECURITY;

--
-- Name: donacion_respaldos donacion_respaldos_alta_pais_autorizado; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY donacion_respaldos_alta_pais_autorizado ON public.donacion_respaldos FOR INSERT TO authenticated WITH CHECK ((public.puede_escribir_pais(public.pais_de_donacion(donacion_id)) AND (subido_por = auth.uid())));


--
-- Name: donacion_respaldos donacion_respaldos_lectura_personal; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY donacion_respaldos_lectura_personal ON public.donacion_respaldos FOR SELECT TO authenticated USING ((public.es_personal_fge() AND public.puede_leer_pais(public.pais_de_donacion(donacion_id))));


--
-- Name: donaciones; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.donaciones ENABLE ROW LEVEL SECURITY;

--
-- Name: donaciones donaciones_alta_pais_autorizado; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY donaciones_alta_pais_autorizado ON public.donaciones FOR INSERT TO authenticated WITH CHECK (public.puede_escribir_pais(pais_id));


--
-- Name: donaciones donaciones_edicion_pais_autorizado; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY donaciones_edicion_pais_autorizado ON public.donaciones FOR UPDATE TO authenticated USING (public.puede_escribir_pais(pais_id)) WITH CHECK (public.puede_escribir_pais(pais_id));


--
-- Name: donaciones donaciones_lectura_personal; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY donaciones_lectura_personal ON public.donaciones FOR SELECT TO authenticated USING ((public.es_personal_fge() AND public.puede_leer_pais(pais_id)));


--
-- Name: evidencias; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.evidencias ENABLE ROW LEVEL SECURITY;

--
-- Name: evidencias evidencias_alta_pais_autorizado; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY evidencias_alta_pais_autorizado ON public.evidencias FOR INSERT TO authenticated WITH CHECK ((public.puede_escribir_pais(pais_id) AND (subida_por = auth.uid())));


--
-- Name: evidencias evidencias_edicion_pais_autorizado; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY evidencias_edicion_pais_autorizado ON public.evidencias FOR UPDATE TO authenticated USING (public.puede_escribir_pais(pais_id)) WITH CHECK (public.puede_escribir_pais(pais_id));


--
-- Name: evidencias evidencias_lectura; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY evidencias_lectura ON public.evidencias FOR SELECT TO authenticated USING ((public.puede_leer_pais(pais_id) AND (publicable OR public.es_personal_fge())));


--
-- Name: expedientes_legales; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.expedientes_legales ENABLE ROW LEVEL SECURITY;

--
-- Name: expedientes_legales expedientes_legales_alta; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY expedientes_legales_alta ON public.expedientes_legales FOR INSERT TO authenticated WITH CHECK (public.puede_escribir_pais(pais_id));


--
-- Name: expedientes_legales expedientes_legales_edicion; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY expedientes_legales_edicion ON public.expedientes_legales FOR UPDATE TO authenticated USING (((eliminado_en IS NULL) AND public.puede_escribir_pais(pais_id))) WITH CHECK (public.puede_escribir_pais(pais_id));


--
-- Name: expedientes_legales expedientes_legales_lectura; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY expedientes_legales_lectura ON public.expedientes_legales FOR SELECT TO authenticated USING (((eliminado_en IS NULL) AND public.puede_leer_legal(pais_id)));


--
-- Name: indicadores; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.indicadores ENABLE ROW LEVEL SECURITY;

--
-- Name: indicadores indicadores_lectura; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY indicadores_lectura ON public.indicadores FOR SELECT TO authenticated USING (public.puede_leer_pais(NULL::uuid));


--
-- Name: lineas_accion; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.lineas_accion ENABLE ROW LEVEL SECURITY;

--
-- Name: lineas_accion lineas_accion_alta_administrador; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY lineas_accion_alta_administrador ON public.lineas_accion FOR INSERT TO authenticated WITH CHECK (public.es_administrador());


--
-- Name: lineas_accion lineas_accion_edicion_administrador; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY lineas_accion_edicion_administrador ON public.lineas_accion FOR UPDATE TO authenticated USING (public.es_administrador()) WITH CHECK (public.es_administrador());


--
-- Name: lineas_accion lineas_accion_lectura_autenticada; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY lineas_accion_lectura_autenticada ON public.lineas_accion FOR SELECT TO authenticated USING (true);


--
-- Name: login_intentos; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.login_intentos ENABLE ROW LEVEL SECURITY;

--
-- Name: organizaciones; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.organizaciones ENABLE ROW LEVEL SECURITY;

--
-- Name: organizaciones organizaciones_alta_pais_autorizado; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY organizaciones_alta_pais_autorizado ON public.organizaciones FOR INSERT TO authenticated WITH CHECK (public.puede_escribir_pais(pais_id));


--
-- Name: organizaciones organizaciones_edicion_pais_autorizado; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY organizaciones_edicion_pais_autorizado ON public.organizaciones FOR UPDATE TO authenticated USING (public.puede_escribir_pais(pais_id)) WITH CHECK (public.puede_escribir_pais(pais_id));


--
-- Name: paises; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.paises ENABLE ROW LEVEL SECURITY;

--
-- Name: paises paises_alta_administrador; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY paises_alta_administrador ON public.paises FOR INSERT TO authenticated WITH CHECK (public.es_administrador());


--
-- Name: paises paises_edicion_administrador; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY paises_edicion_administrador ON public.paises FOR UPDATE TO authenticated USING (public.es_administrador()) WITH CHECK (public.es_administrador());


--
-- Name: paises paises_lectura_autenticada; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY paises_lectura_autenticada ON public.paises FOR SELECT TO authenticated USING (true);


--
-- Name: paises paises_lectura_publica; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY paises_lectura_publica ON public.paises FOR SELECT TO anon USING (activo);


--
-- Name: perfiles; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.perfiles ENABLE ROW LEVEL SECURITY;

--
-- Name: perfiles perfiles_alta_administrador; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY perfiles_alta_administrador ON public.perfiles FOR INSERT TO authenticated WITH CHECK (public.es_administrador());


--
-- Name: perfiles perfiles_edicion_administrador; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY perfiles_edicion_administrador ON public.perfiles FOR UPDATE TO authenticated USING (public.es_administrador()) WITH CHECK (public.es_administrador());


--
-- Name: perfiles perfiles_lectura_propia; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY perfiles_lectura_propia ON public.perfiles FOR SELECT TO authenticated USING (((id = auth.uid()) OR public.es_administrador()));


--
-- Name: planes; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.planes ENABLE ROW LEVEL SECURITY;

--
-- Name: planes planes_alta_pais_autorizado; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY planes_alta_pais_autorizado ON public.planes FOR INSERT TO authenticated WITH CHECK (public.puede_escribir_pais(pais_id));


--
-- Name: planes planes_edicion_pais_autorizado; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY planes_edicion_pais_autorizado ON public.planes FOR UPDATE TO authenticated USING (public.puede_escribir_pais(pais_id)) WITH CHECK (public.puede_escribir_pais(pais_id));


--
-- Name: productos_cotizacion; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.productos_cotizacion ENABLE ROW LEVEL SECURITY;

--
-- Name: programas; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.programas ENABLE ROW LEVEL SECURITY;

--
-- Name: programas programas_alta_administrador; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY programas_alta_administrador ON public.programas FOR INSERT TO authenticated WITH CHECK (public.es_administrador());


--
-- Name: programas programas_edicion_administrador; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY programas_edicion_administrador ON public.programas FOR UPDATE TO authenticated USING (public.es_administrador()) WITH CHECK (public.es_administrador());


--
-- Name: programas programas_lectura_autenticada; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY programas_lectura_autenticada ON public.programas FOR SELECT TO authenticated USING (true);


--
-- Name: seguridad_eventos_auth; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.seguridad_eventos_auth ENABLE ROW LEVEL SECURITY;

--
-- Name: solicitudes_cotizacion; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.solicitudes_cotizacion ENABLE ROW LEVEL SECURITY;

--
-- Name: solicitudes_cotizacion_detalle; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.solicitudes_cotizacion_detalle ENABLE ROW LEVEL SECURITY;

--
-- Name: solicitudes_datos_personales; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.solicitudes_datos_personales ENABLE ROW LEVEL SECURITY;

--
-- Name: solicitudes_invitado; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.solicitudes_invitado ENABLE ROW LEVEL SECURITY;

--
-- Name: solicitudes_datos_personales solicitudes_privacidad_alta_personal; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY solicitudes_privacidad_alta_personal ON public.solicitudes_datos_personales FOR INSERT TO authenticated WITH CHECK ((public.es_personal_fge() AND (registrada_por = auth.uid()) AND ((pais_id IS NULL) OR public.puede_escribir_pais(pais_id))));


--
-- Name: solicitudes_datos_personales solicitudes_privacidad_edicion_personal; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY solicitudes_privacidad_edicion_personal ON public.solicitudes_datos_personales FOR UPDATE TO authenticated USING ((public.es_personal_fge() AND public.puede_escribir_pais(pais_id))) WITH CHECK ((public.es_personal_fge() AND public.puede_escribir_pais(pais_id)));


--
-- Name: solicitudes_datos_personales solicitudes_privacidad_lectura_personal; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY solicitudes_privacidad_lectura_personal ON public.solicitudes_datos_personales FOR SELECT TO authenticated USING ((public.es_personal_fge() AND public.puede_leer_pais(pais_id)));


--
-- Name: SCHEMA public; Type: ACL; Schema: -; Owner: -
--

GRANT USAGE ON SCHEMA public TO postgres;
GRANT USAGE ON SCHEMA public TO anon;
GRANT USAGE ON SCHEMA public TO authenticated;
GRANT USAGE ON SCHEMA public TO service_role;


--
-- Name: FUNCTION auditar_acceso_invitado(); Type: ACL; Schema: private; Owner: -
--

REVOKE ALL ON FUNCTION private.auditar_acceso_invitado() FROM PUBLIC;


--
-- Name: FUNCTION bloquear_relacion_rf103(p_tipo text, p_id uuid); Type: ACL; Schema: private; Owner: -
--

REVOKE ALL ON FUNCTION private.bloquear_relacion_rf103(p_tipo text, p_id uuid) FROM PUBLIC;


--
-- Name: TABLE accesos_invitado; Type: ACL; Schema: public; Owner: -
--

GRANT SELECT,REFERENCES,TRIGGER,TRUNCATE,MAINTAIN ON TABLE public.accesos_invitado TO anon;
GRANT SELECT,REFERENCES,TRIGGER,TRUNCATE,MAINTAIN ON TABLE public.accesos_invitado TO authenticated;
GRANT ALL ON TABLE public.accesos_invitado TO service_role;


--
-- Name: FUNCTION contexto_acceso_invitado(p_acceso public.accesos_invitado); Type: ACL; Schema: private; Owner: -
--

REVOKE ALL ON FUNCTION private.contexto_acceso_invitado(p_acceso public.accesos_invitado) FROM PUBLIC;


--
-- Name: FUNCTION exigir_admin_invitados(); Type: ACL; Schema: private; Owner: -
--

REVOKE ALL ON FUNCTION private.exigir_admin_invitados() FROM PUBLIC;


--
-- Name: FUNCTION sesion_invitado_vigente(p_hash text); Type: ACL; Schema: private; Owner: -
--

REVOKE ALL ON FUNCTION private.sesion_invitado_vigente(p_hash text) FROM PUBLIC;


--
-- Name: FUNCTION validar_linea_accion_rf103(); Type: ACL; Schema: private; Owner: -
--

REVOKE ALL ON FUNCTION private.validar_linea_accion_rf103() FROM PUBLIC;


--
-- Name: FUNCTION validar_programa_linea_rf103(); Type: ACL; Schema: private; Owner: -
--

REVOKE ALL ON FUNCTION private.validar_programa_linea_rf103() FROM PUBLIC;


--
-- Name: FUNCTION validar_programa_plan_rf103(); Type: ACL; Schema: private; Owner: -
--

REVOKE ALL ON FUNCTION private.validar_programa_plan_rf103() FROM PUBLIC;


--
-- Name: FUNCTION actualizar_cotizacion(p_cotizacion_id uuid, p_estado text); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.actualizar_cotizacion(p_cotizacion_id uuid, p_estado text) FROM PUBLIC;
GRANT ALL ON FUNCTION public.actualizar_cotizacion(p_cotizacion_id uuid, p_estado text) TO authenticated;
GRANT ALL ON FUNCTION public.actualizar_cotizacion(p_cotizacion_id uuid, p_estado text) TO service_role;


--
-- Name: FUNCTION actualizar_solicitud_privacidad(); Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON FUNCTION public.actualizar_solicitud_privacidad() TO anon;
GRANT ALL ON FUNCTION public.actualizar_solicitud_privacidad() TO authenticated;
GRANT ALL ON FUNCTION public.actualizar_solicitud_privacidad() TO service_role;


--
-- Name: FUNCTION bloquear_modificacion_auditoria(); Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON FUNCTION public.bloquear_modificacion_auditoria() TO anon;
GRANT ALL ON FUNCTION public.bloquear_modificacion_auditoria() TO authenticated;
GRANT ALL ON FUNCTION public.bloquear_modificacion_auditoria() TO service_role;


--
-- Name: FUNCTION catalogo_institucional_publico(); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.catalogo_institucional_publico() FROM PUBLIC;
GRANT ALL ON FUNCTION public.catalogo_institucional_publico() TO anon;
GRANT ALL ON FUNCTION public.catalogo_institucional_publico() TO authenticated;
GRANT ALL ON FUNCTION public.catalogo_institucional_publico() TO service_role;


--
-- Name: FUNCTION cerrar_sesion_invitado(p_sesion text); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.cerrar_sesion_invitado(p_sesion text) FROM PUBLIC;
GRANT ALL ON FUNCTION public.cerrar_sesion_invitado(p_sesion text) TO anon;
GRANT ALL ON FUNCTION public.cerrar_sesion_invitado(p_sesion text) TO authenticated;
GRANT ALL ON FUNCTION public.cerrar_sesion_invitado(p_sesion text) TO service_role;


--
-- Name: FUNCTION cifras_publicas(); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.cifras_publicas() FROM PUBLIC;
GRANT ALL ON FUNCTION public.cifras_publicas() TO anon;
GRANT ALL ON FUNCTION public.cifras_publicas() TO authenticated;
GRANT ALL ON FUNCTION public.cifras_publicas() TO service_role;


--
-- Name: FUNCTION confirmar_envio_invitado(p_acceso_id uuid, p_emision_id uuid, p_enviado boolean, p_proveedor_id text); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.confirmar_envio_invitado(p_acceso_id uuid, p_emision_id uuid, p_enviado boolean, p_proveedor_id text) FROM PUBLIC;
GRANT ALL ON FUNCTION public.confirmar_envio_invitado(p_acceso_id uuid, p_emision_id uuid, p_enviado boolean, p_proveedor_id text) TO authenticated;
GRANT ALL ON FUNCTION public.confirmar_envio_invitado(p_acceso_id uuid, p_emision_id uuid, p_enviado boolean, p_proveedor_id text) TO service_role;


--
-- Name: FUNCTION consultar_registros_invitado(p_sesion text, p_categoria text, p_pais_id uuid, p_organizacion_id uuid, p_plan_id uuid, p_pagina integer); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.consultar_registros_invitado(p_sesion text, p_categoria text, p_pais_id uuid, p_organizacion_id uuid, p_plan_id uuid, p_pagina integer) FROM PUBLIC;
GRANT ALL ON FUNCTION public.consultar_registros_invitado(p_sesion text, p_categoria text, p_pais_id uuid, p_organizacion_id uuid, p_plan_id uuid, p_pagina integer) TO anon;
GRANT ALL ON FUNCTION public.consultar_registros_invitado(p_sesion text, p_categoria text, p_pais_id uuid, p_organizacion_id uuid, p_plan_id uuid, p_pagina integer) TO authenticated;
GRANT ALL ON FUNCTION public.consultar_registros_invitado(p_sesion text, p_categoria text, p_pais_id uuid, p_organizacion_id uuid, p_plan_id uuid, p_pagina integer) TO service_role;


--
-- Name: FUNCTION consultar_sesion_invitado(p_sesion text); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.consultar_sesion_invitado(p_sesion text) FROM PUBLIC;
GRANT ALL ON FUNCTION public.consultar_sesion_invitado(p_sesion text) TO anon;
GRANT ALL ON FUNCTION public.consultar_sesion_invitado(p_sesion text) TO authenticated;
GRANT ALL ON FUNCTION public.consultar_sesion_invitado(p_sesion text) TO service_role;


--
-- Name: FUNCTION consumir_enlace_invitado(p_token text, p_sesion text); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.consumir_enlace_invitado(p_token text, p_sesion text) FROM PUBLIC;
GRANT ALL ON FUNCTION public.consumir_enlace_invitado(p_token text, p_sesion text) TO anon;
GRANT ALL ON FUNCTION public.consumir_enlace_invitado(p_token text, p_sesion text) TO authenticated;
GRANT ALL ON FUNCTION public.consumir_enlace_invitado(p_token text, p_sesion text) TO service_role;


--
-- Name: FUNCTION controlar_edicion_historicas(); Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON FUNCTION public.controlar_edicion_historicas() TO anon;
GRANT ALL ON FUNCTION public.controlar_edicion_historicas() TO authenticated;
GRANT ALL ON FUNCTION public.controlar_edicion_historicas() TO service_role;


--
-- Name: FUNCTION crear_acta_completa(p_plan_id uuid, p_accion_id uuid, p_fecha date, p_objetivo text, p_notas text, p_asistentes_internos uuid[], p_asistentes_externos text[], p_compromisos jsonb); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.crear_acta_completa(p_plan_id uuid, p_accion_id uuid, p_fecha date, p_objetivo text, p_notas text, p_asistentes_internos uuid[], p_asistentes_externos text[], p_compromisos jsonb) FROM PUBLIC;
GRANT ALL ON FUNCTION public.crear_acta_completa(p_plan_id uuid, p_accion_id uuid, p_fecha date, p_objetivo text, p_notas text, p_asistentes_internos uuid[], p_asistentes_externos text[], p_compromisos jsonb) TO authenticated;
GRANT ALL ON FUNCTION public.crear_acta_completa(p_plan_id uuid, p_accion_id uuid, p_fecha date, p_objetivo text, p_notas text, p_asistentes_internos uuid[], p_asistentes_externos text[], p_compromisos jsonb) TO service_role;


--
-- Name: FUNCTION crear_coordinador(p_correo text, p_nombre text, p_pais_id uuid, p_password text); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.crear_coordinador(p_correo text, p_nombre text, p_pais_id uuid, p_password text) FROM PUBLIC;
GRANT ALL ON FUNCTION public.crear_coordinador(p_correo text, p_nombre text, p_pais_id uuid, p_password text) TO authenticated;
GRANT ALL ON FUNCTION public.crear_coordinador(p_correo text, p_nombre text, p_pais_id uuid, p_password text) TO service_role;


--
-- Name: FUNCTION crear_evidencia_con_consentimiento(p_id uuid, p_pais_id uuid, p_origen_tipo public.origen_evidencia, p_origen_id uuid, p_descripcion text, p_nombre_archivo text, p_ruta_storage text, p_mime_type text, p_tamano_bytes bigint, p_publicable boolean, p_incluye_personas boolean, p_declaracion text, p_incluye_menores boolean); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.crear_evidencia_con_consentimiento(p_id uuid, p_pais_id uuid, p_origen_tipo public.origen_evidencia, p_origen_id uuid, p_descripcion text, p_nombre_archivo text, p_ruta_storage text, p_mime_type text, p_tamano_bytes bigint, p_publicable boolean, p_incluye_personas boolean, p_declaracion text, p_incluye_menores boolean) FROM PUBLIC;
GRANT ALL ON FUNCTION public.crear_evidencia_con_consentimiento(p_id uuid, p_pais_id uuid, p_origen_tipo public.origen_evidencia, p_origen_id uuid, p_descripcion text, p_nombre_archivo text, p_ruta_storage text, p_mime_type text, p_tamano_bytes bigint, p_publicable boolean, p_incluye_personas boolean, p_declaracion text, p_incluye_menores boolean) TO authenticated;
GRANT ALL ON FUNCTION public.crear_evidencia_con_consentimiento(p_id uuid, p_pais_id uuid, p_origen_tipo public.origen_evidencia, p_origen_id uuid, p_descripcion text, p_nombre_archivo text, p_ruta_storage text, p_mime_type text, p_tamano_bytes bigint, p_publicable boolean, p_incluye_personas boolean, p_declaracion text, p_incluye_menores boolean) TO service_role;


--
-- Name: FUNCTION decidir_solicitud_invitado(p_solicitud_id uuid, p_decision text, p_token_hash text, p_emision_id uuid); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.decidir_solicitud_invitado(p_solicitud_id uuid, p_decision text, p_token_hash text, p_emision_id uuid) FROM PUBLIC;
GRANT ALL ON FUNCTION public.decidir_solicitud_invitado(p_solicitud_id uuid, p_decision text, p_token_hash text, p_emision_id uuid) TO authenticated;
GRANT ALL ON FUNCTION public.decidir_solicitud_invitado(p_solicitud_id uuid, p_decision text, p_token_hash text, p_emision_id uuid) TO service_role;


--
-- Name: FUNCTION donacion_bloquear_contexto_archivo(); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.donacion_bloquear_contexto_archivo() FROM PUBLIC;
GRANT ALL ON FUNCTION public.donacion_bloquear_contexto_archivo() TO service_role;


--
-- Name: FUNCTION donacion_conservar_contexto_archivos(); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.donacion_conservar_contexto_archivos() FROM PUBLIC;
GRANT ALL ON FUNCTION public.donacion_conservar_contexto_archivos() TO service_role;


--
-- Name: FUNCTION es_administrador(); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.es_administrador() FROM PUBLIC;
GRANT ALL ON FUNCTION public.es_administrador() TO authenticated;
GRANT ALL ON FUNCTION public.es_administrador() TO service_role;


--
-- Name: FUNCTION es_personal_fge(); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.es_personal_fge() FROM PUBLIC;
GRANT ALL ON FUNCTION public.es_personal_fge() TO authenticated;
GRANT ALL ON FUNCTION public.es_personal_fge() TO service_role;


--
-- Name: FUNCTION estado_bloqueo_login(p_correo text); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.estado_bloqueo_login(p_correo text) FROM PUBLIC;
GRANT ALL ON FUNCTION public.estado_bloqueo_login(p_correo text) TO service_role;


--
-- Name: FUNCTION f_unaccent(text); Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON FUNCTION public.f_unaccent(text) TO anon;
GRANT ALL ON FUNCTION public.f_unaccent(text) TO authenticated;
GRANT ALL ON FUNCTION public.f_unaccent(text) TO service_role;


--
-- Name: FUNCTION fecha_local_pais(p_pais_id uuid); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.fecha_local_pais(p_pais_id uuid) FROM PUBLIC;
GRANT ALL ON FUNCTION public.fecha_local_pais(p_pais_id uuid) TO authenticated;
GRANT ALL ON FUNCTION public.fecha_local_pais(p_pais_id uuid) TO service_role;


--
-- Name: FUNCTION guardar_programa(p_id uuid, p_nombre text, p_objetivo_general text, p_objetivos_especificos text, p_descripcion text, p_resultados_esperados text, p_referencias_ods_esg text, p_imagen_url text, p_lineas jsonb); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.guardar_programa(p_id uuid, p_nombre text, p_objetivo_general text, p_objetivos_especificos text, p_descripcion text, p_resultados_esperados text, p_referencias_ods_esg text, p_imagen_url text, p_lineas jsonb) FROM PUBLIC;
GRANT ALL ON FUNCTION public.guardar_programa(p_id uuid, p_nombre text, p_objetivo_general text, p_objetivos_especificos text, p_descripcion text, p_resultados_esperados text, p_referencias_ods_esg text, p_imagen_url text, p_lineas jsonb) TO authenticated;
GRANT ALL ON FUNCTION public.guardar_programa(p_id uuid, p_nombre text, p_objetivo_general text, p_objetivos_especificos text, p_descripcion text, p_resultados_esperados text, p_referencias_ods_esg text, p_imagen_url text, p_lineas jsonb) TO service_role;


--
-- Name: FUNCTION heredar_pais(); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.heredar_pais() FROM PUBLIC;
GRANT ALL ON FUNCTION public.heredar_pais() TO service_role;


--
-- Name: FUNCTION heredar_pais_evidencia(); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.heredar_pais_evidencia() FROM PUBLIC;
GRANT ALL ON FUNCTION public.heredar_pais_evidencia() TO service_role;


--
-- Name: FUNCTION incrementar_version(); Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON FUNCTION public.incrementar_version() TO anon;
GRANT ALL ON FUNCTION public.incrementar_version() TO authenticated;
GRANT ALL ON FUNCTION public.incrementar_version() TO service_role;


--
-- Name: FUNCTION incrementar_version_evidencia(); Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON FUNCTION public.incrementar_version_evidencia() TO anon;
GRANT ALL ON FUNCTION public.incrementar_version_evidencia() TO authenticated;
GRANT ALL ON FUNCTION public.incrementar_version_evidencia() TO service_role;


--
-- Name: FUNCTION listar_cotizaciones(p_estado text, p_pais_id uuid, p_pagina integer, p_limite integer); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.listar_cotizaciones(p_estado text, p_pais_id uuid, p_pagina integer, p_limite integer) FROM PUBLIC;
GRANT ALL ON FUNCTION public.listar_cotizaciones(p_estado text, p_pais_id uuid, p_pagina integer, p_limite integer) TO authenticated;
GRANT ALL ON FUNCTION public.listar_cotizaciones(p_estado text, p_pais_id uuid, p_pagina integer, p_limite integer) TO service_role;


--
-- Name: FUNCTION listar_multimedia_publica(p_despues uuid, p_limite integer); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.listar_multimedia_publica(p_despues uuid, p_limite integer) FROM PUBLIC;
GRANT ALL ON FUNCTION public.listar_multimedia_publica(p_despues uuid, p_limite integer) TO anon;
GRANT ALL ON FUNCTION public.listar_multimedia_publica(p_despues uuid, p_limite integer) TO authenticated;
GRANT ALL ON FUNCTION public.listar_multimedia_publica(p_despues uuid, p_limite integer) TO service_role;


--
-- Name: FUNCTION listar_organizaciones_cotizacion(); Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON FUNCTION public.listar_organizaciones_cotizacion() TO anon;
GRANT ALL ON FUNCTION public.listar_organizaciones_cotizacion() TO authenticated;
GRANT ALL ON FUNCTION public.listar_organizaciones_cotizacion() TO service_role;


--
-- Name: FUNCTION listar_productos_cotizacion(p_pais_id uuid); Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON FUNCTION public.listar_productos_cotizacion(p_pais_id uuid) TO anon;
GRANT ALL ON FUNCTION public.listar_productos_cotizacion(p_pais_id uuid) TO authenticated;
GRANT ALL ON FUNCTION public.listar_productos_cotizacion(p_pais_id uuid) TO service_role;


--
-- Name: FUNCTION listar_solicitudes_invitado(p_estado text, p_pagina integer); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.listar_solicitudes_invitado(p_estado text, p_pagina integer) FROM PUBLIC;
GRANT ALL ON FUNCTION public.listar_solicitudes_invitado(p_estado text, p_pagina integer) TO authenticated;
GRANT ALL ON FUNCTION public.listar_solicitudes_invitado(p_estado text, p_pagina integer) TO service_role;


--
-- Name: FUNCTION listar_usuarios_internos_acta(); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.listar_usuarios_internos_acta() FROM PUBLIC;
GRANT ALL ON FUNCTION public.listar_usuarios_internos_acta() TO authenticated;
GRANT ALL ON FUNCTION public.listar_usuarios_internos_acta() TO service_role;


--
-- Name: TABLE evidencias; Type: ACL; Schema: public; Owner: -
--

GRANT SELECT,INSERT,REFERENCES,TRIGGER,TRUNCATE,MAINTAIN,UPDATE ON TABLE public.evidencias TO anon;
GRANT SELECT,INSERT,REFERENCES,TRIGGER,TRUNCATE,MAINTAIN,UPDATE ON TABLE public.evidencias TO authenticated;
GRANT ALL ON TABLE public.evidencias TO service_role;


--
-- Name: FUNCTION multimedia_publica_vigente(); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.multimedia_publica_vigente() FROM PUBLIC;
GRANT ALL ON FUNCTION public.multimedia_publica_vigente() TO service_role;


--
-- Name: FUNCTION nombres_personal(p_ids uuid[]); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.nombres_personal(p_ids uuid[]) FROM PUBLIC;
GRANT ALL ON FUNCTION public.nombres_personal(p_ids uuid[]) TO authenticated;
GRANT ALL ON FUNCTION public.nombres_personal(p_ids uuid[]) TO service_role;


--
-- Name: FUNCTION objeto_evidencia_registrado(p_nombre text); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.objeto_evidencia_registrado(p_nombre text) FROM PUBLIC;
GRANT ALL ON FUNCTION public.objeto_evidencia_registrado(p_nombre text) TO authenticated;
GRANT ALL ON FUNCTION public.objeto_evidencia_registrado(p_nombre text) TO service_role;


--
-- Name: FUNCTION organizacion_de_origen_evidencia(p_tipo public.origen_evidencia, p_id uuid); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.organizacion_de_origen_evidencia(p_tipo public.origen_evidencia, p_id uuid) FROM PUBLIC;
GRANT ALL ON FUNCTION public.organizacion_de_origen_evidencia(p_tipo public.origen_evidencia, p_id uuid) TO authenticated;
GRANT ALL ON FUNCTION public.organizacion_de_origen_evidencia(p_tipo public.origen_evidencia, p_id uuid) TO service_role;


--
-- Name: FUNCTION pais_de_accion(p_accion_id uuid); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.pais_de_accion(p_accion_id uuid) FROM PUBLIC;
GRANT ALL ON FUNCTION public.pais_de_accion(p_accion_id uuid) TO authenticated;
GRANT ALL ON FUNCTION public.pais_de_accion(p_accion_id uuid) TO service_role;


--
-- Name: FUNCTION pais_de_acta(p_acta_id uuid); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.pais_de_acta(p_acta_id uuid) FROM PUBLIC;
GRANT ALL ON FUNCTION public.pais_de_acta(p_acta_id uuid) TO authenticated;
GRANT ALL ON FUNCTION public.pais_de_acta(p_acta_id uuid) TO service_role;


--
-- Name: FUNCTION pais_de_diagnostico(p_diagnostico_id uuid); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.pais_de_diagnostico(p_diagnostico_id uuid) FROM PUBLIC;
GRANT ALL ON FUNCTION public.pais_de_diagnostico(p_diagnostico_id uuid) TO authenticated;
GRANT ALL ON FUNCTION public.pais_de_diagnostico(p_diagnostico_id uuid) TO service_role;


--
-- Name: FUNCTION pais_de_donacion(p_donacion_id uuid); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.pais_de_donacion(p_donacion_id uuid) FROM PUBLIC;
GRANT ALL ON FUNCTION public.pais_de_donacion(p_donacion_id uuid) TO authenticated;
GRANT ALL ON FUNCTION public.pais_de_donacion(p_donacion_id uuid) TO service_role;


--
-- Name: FUNCTION pais_de_evidencia(p_evidencia_id uuid); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.pais_de_evidencia(p_evidencia_id uuid) FROM PUBLIC;
GRANT ALL ON FUNCTION public.pais_de_evidencia(p_evidencia_id uuid) TO authenticated;
GRANT ALL ON FUNCTION public.pais_de_evidencia(p_evidencia_id uuid) TO service_role;


--
-- Name: FUNCTION pais_de_expediente(p_expediente_id uuid); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.pais_de_expediente(p_expediente_id uuid) FROM PUBLIC;
GRANT ALL ON FUNCTION public.pais_de_expediente(p_expediente_id uuid) TO authenticated;
GRANT ALL ON FUNCTION public.pais_de_expediente(p_expediente_id uuid) TO service_role;


--
-- Name: FUNCTION pais_de_organizacion(p_organizacion_id uuid); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.pais_de_organizacion(p_organizacion_id uuid) FROM PUBLIC;
GRANT ALL ON FUNCTION public.pais_de_organizacion(p_organizacion_id uuid) TO authenticated;
GRANT ALL ON FUNCTION public.pais_de_organizacion(p_organizacion_id uuid) TO service_role;


--
-- Name: FUNCTION pais_de_origen_evidencia(p_tipo public.origen_evidencia, p_id uuid); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.pais_de_origen_evidencia(p_tipo public.origen_evidencia, p_id uuid) FROM PUBLIC;
GRANT ALL ON FUNCTION public.pais_de_origen_evidencia(p_tipo public.origen_evidencia, p_id uuid) TO service_role;
GRANT ALL ON FUNCTION public.pais_de_origen_evidencia(p_tipo public.origen_evidencia, p_id uuid) TO authenticated;


--
-- Name: FUNCTION paises_operables(); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.paises_operables() FROM PUBLIC;
GRANT ALL ON FUNCTION public.paises_operables() TO authenticated;
GRANT ALL ON FUNCTION public.paises_operables() TO service_role;


--
-- Name: TABLE perfiles; Type: ACL; Schema: public; Owner: -
--

GRANT SELECT,INSERT,REFERENCES,TRIGGER,TRUNCATE,MAINTAIN,UPDATE ON TABLE public.perfiles TO anon;
GRANT SELECT,INSERT,REFERENCES,TRIGGER,TRUNCATE,MAINTAIN,UPDATE ON TABLE public.perfiles TO authenticated;
GRANT ALL ON TABLE public.perfiles TO service_role;


--
-- Name: FUNCTION perfil_actual(); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.perfil_actual() FROM PUBLIC;
GRANT ALL ON FUNCTION public.perfil_actual() TO authenticated;
GRANT ALL ON FUNCTION public.perfil_actual() TO service_role;


--
-- Name: FUNCTION preparar_acceso_evidencia(p_evidencia_id uuid); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.preparar_acceso_evidencia(p_evidencia_id uuid) FROM PUBLIC;
GRANT ALL ON FUNCTION public.preparar_acceso_evidencia(p_evidencia_id uuid) TO authenticated;
GRANT ALL ON FUNCTION public.preparar_acceso_evidencia(p_evidencia_id uuid) TO service_role;


--
-- Name: FUNCTION preparar_acceso_evidencia_publica(p_evidencia_id uuid); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.preparar_acceso_evidencia_publica(p_evidencia_id uuid) FROM PUBLIC;
GRANT ALL ON FUNCTION public.preparar_acceso_evidencia_publica(p_evidencia_id uuid) TO service_role;


--
-- Name: FUNCTION preparar_descarga_documento_legal(p_documento_id uuid); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.preparar_descarga_documento_legal(p_documento_id uuid) FROM PUBLIC;
GRANT ALL ON FUNCTION public.preparar_descarga_documento_legal(p_documento_id uuid) TO authenticated;
GRANT ALL ON FUNCTION public.preparar_descarga_documento_legal(p_documento_id uuid) TO service_role;


--
-- Name: FUNCTION propagar_pais_evidencias(); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.propagar_pais_evidencias() FROM PUBLIC;
GRANT ALL ON FUNCTION public.propagar_pais_evidencias() TO service_role;


--
-- Name: FUNCTION propagar_pais_organizacion(); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.propagar_pais_organizacion() FROM PUBLIC;
GRANT ALL ON FUNCTION public.propagar_pais_organizacion() TO service_role;


--
-- Name: FUNCTION propagar_pais_origen_compromiso(); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.propagar_pais_origen_compromiso() FROM PUBLIC;
GRANT ALL ON FUNCTION public.propagar_pais_origen_compromiso() TO service_role;


--
-- Name: FUNCTION propagar_pais_plan(); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.propagar_pais_plan() FROM PUBLIC;
GRANT ALL ON FUNCTION public.propagar_pais_plan() TO service_role;


--
-- Name: FUNCTION proteger_ultimo_administrador(); Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON FUNCTION public.proteger_ultimo_administrador() TO anon;
GRANT ALL ON FUNCTION public.proteger_ultimo_administrador() TO authenticated;
GRANT ALL ON FUNCTION public.proteger_ultimo_administrador() TO service_role;


--
-- Name: FUNCTION puede_escribir_pais(p_pais_id uuid); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.puede_escribir_pais(p_pais_id uuid) FROM PUBLIC;
GRANT ALL ON FUNCTION public.puede_escribir_pais(p_pais_id uuid) TO authenticated;
GRANT ALL ON FUNCTION public.puede_escribir_pais(p_pais_id uuid) TO service_role;


--
-- Name: FUNCTION puede_leer_legal(p_pais_id uuid); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.puede_leer_legal(p_pais_id uuid) FROM PUBLIC;
GRANT ALL ON FUNCTION public.puede_leer_legal(p_pais_id uuid) TO authenticated;
GRANT ALL ON FUNCTION public.puede_leer_legal(p_pais_id uuid) TO service_role;


--
-- Name: FUNCTION puede_leer_pais(p_pais_id uuid); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.puede_leer_pais(p_pais_id uuid) FROM PUBLIC;
GRANT ALL ON FUNCTION public.puede_leer_pais(p_pais_id uuid) TO authenticated;
GRANT ALL ON FUNCTION public.puede_leer_pais(p_pais_id uuid) TO service_role;


--
-- Name: FUNCTION puede_subir_evidencia(p_nombre text); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.puede_subir_evidencia(p_nombre text) FROM PUBLIC;
GRANT ALL ON FUNCTION public.puede_subir_evidencia(p_nombre text) TO authenticated;
GRANT ALL ON FUNCTION public.puede_subir_evidencia(p_nombre text) TO service_role;


--
-- Name: FUNCTION reemitir_acceso_invitado(p_solicitud_id uuid, p_token_hash text, p_emision_id uuid); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.reemitir_acceso_invitado(p_solicitud_id uuid, p_token_hash text, p_emision_id uuid) FROM PUBLIC;
GRANT ALL ON FUNCTION public.reemitir_acceso_invitado(p_solicitud_id uuid, p_token_hash text, p_emision_id uuid) TO authenticated;
GRANT ALL ON FUNCTION public.reemitir_acceso_invitado(p_solicitud_id uuid, p_token_hash text, p_emision_id uuid) TO service_role;


--
-- Name: FUNCTION registrar_auditoria(); Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON FUNCTION public.registrar_auditoria() TO anon;
GRANT ALL ON FUNCTION public.registrar_auditoria() TO authenticated;
GRANT ALL ON FUNCTION public.registrar_auditoria() TO service_role;


--
-- Name: FUNCTION registrar_cambio_rol(); Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON FUNCTION public.registrar_cambio_rol() TO anon;
GRANT ALL ON FUNCTION public.registrar_cambio_rol() TO authenticated;
GRANT ALL ON FUNCTION public.registrar_cambio_rol() TO service_role;


--
-- Name: FUNCTION registrar_exportacion_reporte(p_filtros jsonb, p_tipo text); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.registrar_exportacion_reporte(p_filtros jsonb, p_tipo text) FROM PUBLIC;
GRANT ALL ON FUNCTION public.registrar_exportacion_reporte(p_filtros jsonb, p_tipo text) TO authenticated;
GRANT ALL ON FUNCTION public.registrar_exportacion_reporte(p_filtros jsonb, p_tipo text) TO service_role;


--
-- Name: FUNCTION registrar_login_exitoso(p_correo text, p_user_id uuid, p_ip text, p_user_agent text); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.registrar_login_exitoso(p_correo text, p_user_id uuid, p_ip text, p_user_agent text) FROM PUBLIC;
GRANT ALL ON FUNCTION public.registrar_login_exitoso(p_correo text, p_user_id uuid, p_ip text, p_user_agent text) TO service_role;


--
-- Name: FUNCTION registrar_login_fallido(p_correo text, p_ip text, p_user_agent text); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.registrar_login_fallido(p_correo text, p_ip text, p_user_agent text) FROM PUBLIC;
GRANT ALL ON FUNCTION public.registrar_login_fallido(p_correo text, p_ip text, p_user_agent text) TO service_role;


--
-- Name: FUNCTION registrar_logout(p_correo text, p_user_id uuid, p_ip text, p_user_agent text); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.registrar_logout(p_correo text, p_user_id uuid, p_ip text, p_user_agent text) FROM PUBLIC;
GRANT ALL ON FUNCTION public.registrar_logout(p_correo text, p_user_id uuid, p_ip text, p_user_agent text) TO authenticated;
GRANT ALL ON FUNCTION public.registrar_logout(p_correo text, p_user_id uuid, p_ip text, p_user_agent text) TO service_role;


--
-- Name: FUNCTION registrar_recuperacion_password(p_correo text, p_ip text, p_user_agent text); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.registrar_recuperacion_password(p_correo text, p_ip text, p_user_agent text) FROM PUBLIC;
GRANT ALL ON FUNCTION public.registrar_recuperacion_password(p_correo text, p_ip text, p_user_agent text) TO anon;
GRANT ALL ON FUNCTION public.registrar_recuperacion_password(p_correo text, p_ip text, p_user_agent text) TO authenticated;
GRANT ALL ON FUNCTION public.registrar_recuperacion_password(p_correo text, p_ip text, p_user_agent text) TO service_role;


--
-- Name: FUNCTION resumen_consulta_invitado(p_sesion text, p_pais_id uuid); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.resumen_consulta_invitado(p_sesion text, p_pais_id uuid) FROM PUBLIC;
GRANT ALL ON FUNCTION public.resumen_consulta_invitado(p_sesion text, p_pais_id uuid) TO anon;
GRANT ALL ON FUNCTION public.resumen_consulta_invitado(p_sesion text, p_pais_id uuid) TO authenticated;
GRANT ALL ON FUNCTION public.resumen_consulta_invitado(p_sesion text, p_pais_id uuid) TO service_role;


--
-- Name: FUNCTION revocar_acceso_invitado(p_solicitud_id uuid); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.revocar_acceso_invitado(p_solicitud_id uuid) FROM PUBLIC;
GRANT ALL ON FUNCTION public.revocar_acceso_invitado(p_solicitud_id uuid) TO authenticated;
GRANT ALL ON FUNCTION public.revocar_acceso_invitado(p_solicitud_id uuid) TO service_role;


--
-- Name: FUNCTION revocar_consentimiento_evidencia(p_evidencia_id uuid); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.revocar_consentimiento_evidencia(p_evidencia_id uuid) FROM PUBLIC;
GRANT ALL ON FUNCTION public.revocar_consentimiento_evidencia(p_evidencia_id uuid) TO authenticated;
GRANT ALL ON FUNCTION public.revocar_consentimiento_evidencia(p_evidencia_id uuid) TO service_role;


--
-- Name: FUNCTION ruta_evidencia_valida(p_nombre text); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.ruta_evidencia_valida(p_nombre text) FROM PUBLIC;
GRANT ALL ON FUNCTION public.ruta_evidencia_valida(p_nombre text) TO authenticated;
GRANT ALL ON FUNCTION public.ruta_evidencia_valida(p_nombre text) TO service_role;


--
-- Name: FUNCTION solicitar_acceso_invitado(p_nombre text, p_correo text, p_institucion text, p_motivo text); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.solicitar_acceso_invitado(p_nombre text, p_correo text, p_institucion text, p_motivo text) FROM PUBLIC;
GRANT ALL ON FUNCTION public.solicitar_acceso_invitado(p_nombre text, p_correo text, p_institucion text, p_motivo text) TO anon;
GRANT ALL ON FUNCTION public.solicitar_acceso_invitado(p_nombre text, p_correo text, p_institucion text, p_motivo text) TO authenticated;
GRANT ALL ON FUNCTION public.solicitar_acceso_invitado(p_nombre text, p_correo text, p_institucion text, p_motivo text) TO service_role;


--
-- Name: FUNCTION solicitar_cotizacion(p_organizacion_id uuid, p_pais_id uuid, p_remitente_nombre text, p_remitente_email text, p_remitente_telefono text, p_producto text, p_mensaje text, p_cantidad_estimada numeric); Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON FUNCTION public.solicitar_cotizacion(p_organizacion_id uuid, p_pais_id uuid, p_remitente_nombre text, p_remitente_email text, p_remitente_telefono text, p_producto text, p_mensaje text, p_cantidad_estimada numeric) TO anon;
GRANT ALL ON FUNCTION public.solicitar_cotizacion(p_organizacion_id uuid, p_pais_id uuid, p_remitente_nombre text, p_remitente_email text, p_remitente_telefono text, p_producto text, p_mensaje text, p_cantidad_estimada numeric) TO authenticated;
GRANT ALL ON FUNCTION public.solicitar_cotizacion(p_organizacion_id uuid, p_pais_id uuid, p_remitente_nombre text, p_remitente_email text, p_remitente_telefono text, p_producto text, p_mensaje text, p_cantidad_estimada numeric) TO service_role;


--
-- Name: FUNCTION solicitar_cotizacion_carrito(p_pais_id uuid, p_items jsonb, p_remitente_nombre text, p_remitente_email text, p_remitente_telefono text, p_mensaje text); Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON FUNCTION public.solicitar_cotizacion_carrito(p_pais_id uuid, p_items jsonb, p_remitente_nombre text, p_remitente_email text, p_remitente_telefono text, p_mensaje text) TO anon;
GRANT ALL ON FUNCTION public.solicitar_cotizacion_carrito(p_pais_id uuid, p_items jsonb, p_remitente_nombre text, p_remitente_email text, p_remitente_telefono text, p_mensaje text) TO authenticated;
GRANT ALL ON FUNCTION public.solicitar_cotizacion_carrito(p_pais_id uuid, p_items jsonb, p_remitente_nombre text, p_remitente_email text, p_remitente_telefono text, p_mensaje text) TO service_role;


--
-- Name: FUNCTION tiene_cobertura_vigente(p_pais_id uuid); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.tiene_cobertura_vigente(p_pais_id uuid) FROM PUBLIC;
GRANT ALL ON FUNCTION public.tiene_cobertura_vigente(p_pais_id uuid) TO authenticated;
GRANT ALL ON FUNCTION public.tiene_cobertura_vigente(p_pais_id uuid) TO service_role;


--
-- Name: FUNCTION validar_cobertura_temporal(); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.validar_cobertura_temporal() FROM PUBLIC;
GRANT ALL ON FUNCTION public.validar_cobertura_temporal() TO service_role;


--
-- Name: FUNCTION validar_fecha_acta(); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.validar_fecha_acta() FROM PUBLIC;
GRANT ALL ON FUNCTION public.validar_fecha_acta() TO service_role;


--
-- Name: FUNCTION validar_origen_compromiso(); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.validar_origen_compromiso() FROM PUBLIC;
GRANT ALL ON FUNCTION public.validar_origen_compromiso() TO service_role;


--
-- Name: FUNCTION validar_publicabilidad_evidencia(); Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON FUNCTION public.validar_publicabilidad_evidencia() TO anon;
GRANT ALL ON FUNCTION public.validar_publicabilidad_evidencia() TO authenticated;
GRANT ALL ON FUNCTION public.validar_publicabilidad_evidencia() TO service_role;


--
-- Name: FUNCTION validar_ruta_evidencia(); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.validar_ruta_evidencia() FROM PUBLIC;
GRANT ALL ON FUNCTION public.validar_ruta_evidencia() TO service_role;


--
-- Name: FUNCTION versionar_diagnostico(); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.versionar_diagnostico() FROM PUBLIC;
GRANT ALL ON FUNCTION public.versionar_diagnostico() TO service_role;


--
-- Name: TABLE accion_indicador; Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON TABLE public.accion_indicador TO anon;
GRANT ALL ON TABLE public.accion_indicador TO authenticated;
GRANT ALL ON TABLE public.accion_indicador TO service_role;


--
-- Name: TABLE acciones; Type: ACL; Schema: public; Owner: -
--

GRANT SELECT,INSERT,REFERENCES,TRIGGER,TRUNCATE,MAINTAIN,UPDATE ON TABLE public.acciones TO anon;
GRANT SELECT,INSERT,REFERENCES,TRIGGER,TRUNCATE,MAINTAIN,UPDATE ON TABLE public.acciones TO authenticated;
GRANT ALL ON TABLE public.acciones TO service_role;


--
-- Name: TABLE acta_asistentes; Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON TABLE public.acta_asistentes TO anon;
GRANT ALL ON TABLE public.acta_asistentes TO authenticated;
GRANT ALL ON TABLE public.acta_asistentes TO service_role;


--
-- Name: TABLE actas; Type: ACL; Schema: public; Owner: -
--

GRANT SELECT,INSERT,REFERENCES,TRIGGER,TRUNCATE,MAINTAIN,UPDATE ON TABLE public.actas TO anon;
GRANT SELECT,INSERT,REFERENCES,TRIGGER,TRUNCATE,MAINTAIN,UPDATE ON TABLE public.actas TO authenticated;
GRANT ALL ON TABLE public.actas TO service_role;


--
-- Name: TABLE auditoria; Type: ACL; Schema: public; Owner: -
--

GRANT SELECT,INSERT,REFERENCES,TRIGGER,TRUNCATE,MAINTAIN ON TABLE public.auditoria TO anon;
GRANT SELECT,INSERT,REFERENCES,TRIGGER,TRUNCATE,MAINTAIN ON TABLE public.auditoria TO authenticated;
GRANT ALL ON TABLE public.auditoria TO service_role;


--
-- Name: TABLE cobertura_temporal; Type: ACL; Schema: public; Owner: -
--

GRANT SELECT,INSERT,REFERENCES,TRIGGER,TRUNCATE,MAINTAIN,UPDATE ON TABLE public.cobertura_temporal TO anon;
GRANT SELECT,INSERT,REFERENCES,TRIGGER,TRUNCATE,MAINTAIN,UPDATE ON TABLE public.cobertura_temporal TO authenticated;
GRANT ALL ON TABLE public.cobertura_temporal TO service_role;


--
-- Name: TABLE compromisos; Type: ACL; Schema: public; Owner: -
--

GRANT SELECT,INSERT,REFERENCES,TRIGGER,TRUNCATE,MAINTAIN,UPDATE ON TABLE public.compromisos TO anon;
GRANT SELECT,INSERT,REFERENCES,TRIGGER,TRUNCATE,MAINTAIN,UPDATE ON TABLE public.compromisos TO authenticated;
GRANT ALL ON TABLE public.compromisos TO service_role;


--
-- Name: TABLE consentimientos; Type: ACL; Schema: public; Owner: -
--

GRANT SELECT,INSERT,REFERENCES,TRIGGER,TRUNCATE,MAINTAIN ON TABLE public.consentimientos TO anon;
GRANT SELECT,INSERT,REFERENCES,TRIGGER,TRUNCATE,MAINTAIN ON TABLE public.consentimientos TO authenticated;
GRANT ALL ON TABLE public.consentimientos TO service_role;


--
-- Name: TABLE diagnostico_versiones; Type: ACL; Schema: public; Owner: -
--

GRANT SELECT,REFERENCES,TRIGGER,TRUNCATE,MAINTAIN ON TABLE public.diagnostico_versiones TO anon;
GRANT SELECT,REFERENCES,TRIGGER,TRUNCATE,MAINTAIN ON TABLE public.diagnostico_versiones TO authenticated;
GRANT ALL ON TABLE public.diagnostico_versiones TO service_role;


--
-- Name: TABLE diagnosticos; Type: ACL; Schema: public; Owner: -
--

GRANT SELECT,INSERT,REFERENCES,TRIGGER,TRUNCATE,MAINTAIN,UPDATE ON TABLE public.diagnosticos TO anon;
GRANT SELECT,INSERT,REFERENCES,TRIGGER,TRUNCATE,MAINTAIN,UPDATE ON TABLE public.diagnosticos TO authenticated;
GRANT ALL ON TABLE public.diagnosticos TO service_role;


--
-- Name: TABLE documentos_legales; Type: ACL; Schema: public; Owner: -
--

GRANT SELECT,INSERT,REFERENCES,TRIGGER,TRUNCATE,MAINTAIN,UPDATE ON TABLE public.documentos_legales TO anon;
GRANT SELECT,INSERT,REFERENCES,TRIGGER,TRUNCATE,MAINTAIN,UPDATE ON TABLE public.documentos_legales TO authenticated;
GRANT ALL ON TABLE public.documentos_legales TO service_role;


--
-- Name: TABLE donacion_respaldos; Type: ACL; Schema: public; Owner: -
--

GRANT SELECT,INSERT,REFERENCES,TRIGGER,TRUNCATE,MAINTAIN ON TABLE public.donacion_respaldos TO anon;
GRANT SELECT,INSERT,REFERENCES,TRIGGER,TRUNCATE,MAINTAIN ON TABLE public.donacion_respaldos TO authenticated;
GRANT ALL ON TABLE public.donacion_respaldos TO service_role;


--
-- Name: TABLE donaciones; Type: ACL; Schema: public; Owner: -
--

GRANT SELECT,INSERT,REFERENCES,TRIGGER,TRUNCATE,MAINTAIN,UPDATE ON TABLE public.donaciones TO anon;
GRANT SELECT,INSERT,REFERENCES,TRIGGER,TRUNCATE,MAINTAIN,UPDATE ON TABLE public.donaciones TO authenticated;
GRANT ALL ON TABLE public.donaciones TO service_role;


--
-- Name: TABLE expedientes_legales; Type: ACL; Schema: public; Owner: -
--

GRANT SELECT,INSERT,REFERENCES,TRIGGER,TRUNCATE,MAINTAIN,UPDATE ON TABLE public.expedientes_legales TO anon;
GRANT SELECT,INSERT,REFERENCES,TRIGGER,TRUNCATE,MAINTAIN,UPDATE ON TABLE public.expedientes_legales TO authenticated;
GRANT ALL ON TABLE public.expedientes_legales TO service_role;


--
-- Name: TABLE indicadores; Type: ACL; Schema: public; Owner: -
--

GRANT SELECT,REFERENCES,TRIGGER,TRUNCATE,MAINTAIN ON TABLE public.indicadores TO anon;
GRANT SELECT,REFERENCES,TRIGGER,TRUNCATE,MAINTAIN ON TABLE public.indicadores TO authenticated;
GRANT ALL ON TABLE public.indicadores TO service_role;


--
-- Name: TABLE lineas_accion; Type: ACL; Schema: public; Owner: -
--

GRANT SELECT,INSERT,REFERENCES,TRIGGER,TRUNCATE,MAINTAIN,UPDATE ON TABLE public.lineas_accion TO anon;
GRANT SELECT,INSERT,REFERENCES,TRIGGER,TRUNCATE,MAINTAIN,UPDATE ON TABLE public.lineas_accion TO authenticated;
GRANT ALL ON TABLE public.lineas_accion TO service_role;


--
-- Name: TABLE login_intentos; Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON TABLE public.login_intentos TO service_role;


--
-- Name: TABLE organizaciones; Type: ACL; Schema: public; Owner: -
--

GRANT SELECT,INSERT,REFERENCES,TRIGGER,TRUNCATE,MAINTAIN,UPDATE ON TABLE public.organizaciones TO anon;
GRANT SELECT,INSERT,REFERENCES,TRIGGER,TRUNCATE,MAINTAIN,UPDATE ON TABLE public.organizaciones TO authenticated;
GRANT ALL ON TABLE public.organizaciones TO service_role;


--
-- Name: TABLE paises; Type: ACL; Schema: public; Owner: -
--

GRANT SELECT,INSERT,REFERENCES,TRIGGER,TRUNCATE,MAINTAIN,UPDATE ON TABLE public.paises TO anon;
GRANT SELECT,INSERT,REFERENCES,TRIGGER,TRUNCATE,MAINTAIN,UPDATE ON TABLE public.paises TO authenticated;
GRANT ALL ON TABLE public.paises TO service_role;


--
-- Name: TABLE planes; Type: ACL; Schema: public; Owner: -
--

GRANT SELECT,INSERT,REFERENCES,TRIGGER,TRUNCATE,MAINTAIN,UPDATE ON TABLE public.planes TO anon;
GRANT SELECT,INSERT,REFERENCES,TRIGGER,TRUNCATE,MAINTAIN,UPDATE ON TABLE public.planes TO authenticated;
GRANT ALL ON TABLE public.planes TO service_role;


--
-- Name: TABLE productos_cotizacion; Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON TABLE public.productos_cotizacion TO service_role;


--
-- Name: TABLE programas; Type: ACL; Schema: public; Owner: -
--

GRANT SELECT,INSERT,REFERENCES,TRIGGER,TRUNCATE,MAINTAIN,UPDATE ON TABLE public.programas TO anon;
GRANT SELECT,INSERT,REFERENCES,TRIGGER,TRUNCATE,MAINTAIN,UPDATE ON TABLE public.programas TO authenticated;
GRANT ALL ON TABLE public.programas TO service_role;


--
-- Name: TABLE seguridad_eventos_auth; Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON TABLE public.seguridad_eventos_auth TO service_role;


--
-- Name: TABLE solicitudes_cotizacion; Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON TABLE public.solicitudes_cotizacion TO service_role;


--
-- Name: TABLE solicitudes_cotizacion_detalle; Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON TABLE public.solicitudes_cotizacion_detalle TO service_role;


--
-- Name: TABLE solicitudes_datos_personales; Type: ACL; Schema: public; Owner: -
--

GRANT SELECT,INSERT,REFERENCES,TRIGGER,TRUNCATE,MAINTAIN,UPDATE ON TABLE public.solicitudes_datos_personales TO anon;
GRANT SELECT,INSERT,REFERENCES,TRIGGER,TRUNCATE,MAINTAIN,UPDATE ON TABLE public.solicitudes_datos_personales TO authenticated;
GRANT ALL ON TABLE public.solicitudes_datos_personales TO service_role;


--
-- Name: TABLE solicitudes_invitado; Type: ACL; Schema: public; Owner: -
--

GRANT SELECT,REFERENCES,TRIGGER,TRUNCATE,MAINTAIN ON TABLE public.solicitudes_invitado TO anon;
GRANT SELECT,REFERENCES,TRIGGER,TRUNCATE,MAINTAIN ON TABLE public.solicitudes_invitado TO authenticated;
GRANT ALL ON TABLE public.solicitudes_invitado TO service_role;


--
-- Name: DEFAULT PRIVILEGES FOR SEQUENCES; Type: DEFAULT ACL; Schema: public; Owner: -
--

ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public GRANT ALL ON SEQUENCES TO postgres;
ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public GRANT ALL ON SEQUENCES TO anon;
ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public GRANT ALL ON SEQUENCES TO authenticated;
ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public GRANT ALL ON SEQUENCES TO service_role;


--
-- Name: DEFAULT PRIVILEGES FOR SEQUENCES; Type: DEFAULT ACL; Schema: public; Owner: -
--

ALTER DEFAULT PRIVILEGES FOR ROLE supabase_admin IN SCHEMA public GRANT ALL ON SEQUENCES TO postgres;
ALTER DEFAULT PRIVILEGES FOR ROLE supabase_admin IN SCHEMA public GRANT ALL ON SEQUENCES TO anon;
ALTER DEFAULT PRIVILEGES FOR ROLE supabase_admin IN SCHEMA public GRANT ALL ON SEQUENCES TO authenticated;
ALTER DEFAULT PRIVILEGES FOR ROLE supabase_admin IN SCHEMA public GRANT ALL ON SEQUENCES TO service_role;


--
-- Name: DEFAULT PRIVILEGES FOR FUNCTIONS; Type: DEFAULT ACL; Schema: public; Owner: -
--

ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public GRANT ALL ON FUNCTIONS TO postgres;
ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public GRANT ALL ON FUNCTIONS TO anon;
ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public GRANT ALL ON FUNCTIONS TO authenticated;
ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public GRANT ALL ON FUNCTIONS TO service_role;


--
-- Name: DEFAULT PRIVILEGES FOR FUNCTIONS; Type: DEFAULT ACL; Schema: public; Owner: -
--

ALTER DEFAULT PRIVILEGES FOR ROLE supabase_admin IN SCHEMA public GRANT ALL ON FUNCTIONS TO postgres;
ALTER DEFAULT PRIVILEGES FOR ROLE supabase_admin IN SCHEMA public GRANT ALL ON FUNCTIONS TO anon;
ALTER DEFAULT PRIVILEGES FOR ROLE supabase_admin IN SCHEMA public GRANT ALL ON FUNCTIONS TO authenticated;
ALTER DEFAULT PRIVILEGES FOR ROLE supabase_admin IN SCHEMA public GRANT ALL ON FUNCTIONS TO service_role;


--
-- Name: DEFAULT PRIVILEGES FOR TABLES; Type: DEFAULT ACL; Schema: public; Owner: -
--

ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public GRANT ALL ON TABLES TO postgres;
ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public GRANT ALL ON TABLES TO anon;
ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public GRANT ALL ON TABLES TO authenticated;
ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public GRANT ALL ON TABLES TO service_role;


--
-- Name: DEFAULT PRIVILEGES FOR TABLES; Type: DEFAULT ACL; Schema: public; Owner: -
--

ALTER DEFAULT PRIVILEGES FOR ROLE supabase_admin IN SCHEMA public GRANT ALL ON TABLES TO postgres;
ALTER DEFAULT PRIVILEGES FOR ROLE supabase_admin IN SCHEMA public GRANT ALL ON TABLES TO anon;
ALTER DEFAULT PRIVILEGES FOR ROLE supabase_admin IN SCHEMA public GRANT ALL ON TABLES TO authenticated;
ALTER DEFAULT PRIVILEGES FOR ROLE supabase_admin IN SCHEMA public GRANT ALL ON TABLES TO service_role;


--
-- PostgreSQL database dump complete
--

\unrestrict esdrAcL6hfvJ8MCkMfVG1416b725SPTlYcYVda7ZfFAFuIcQXWj1jaHFOEbrTp3


COMMIT;
