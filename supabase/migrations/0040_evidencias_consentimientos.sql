-- S3-T04 · Evidencias, Consentimientos e Indicadores: operaciones atomicas.
-- PROPIEDAD: Pareja 3. La presentacion y Storage se mantienen en los frentes
-- de la Pareja 2 y Pareja 1, respectivamente.

-- Una Evidencia con personas identificables se crea junto con la declaracion
-- de consentimiento en la misma transaccion. La funcion es INVOKER para que
-- las politicas RLS de 0034 sigan siendo la frontera de autorizacion.
create or replace function public.crear_evidencia_con_consentimiento(
  p_id uuid,
  p_pais_id uuid,
  p_origen_tipo public.origen_evidencia,
  p_origen_id uuid,
  p_descripcion text,
  p_nombre_archivo text,
  p_ruta_storage text,
  p_mime_type text,
  p_tamano_bytes bigint,
  p_publicable boolean,
  p_incluye_personas boolean,
  p_declaracion text,
  p_incluye_menores boolean
)
returns uuid
language plpgsql
security invoker
set search_path = public
as $$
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

revoke all on function public.crear_evidencia_con_consentimiento(
  uuid, uuid, public.origen_evidencia, uuid, text, text, text, text,
  bigint, boolean, boolean, text, boolean
) from public, anon;
grant execute on function public.crear_evidencia_con_consentimiento(
  uuid, uuid, public.origen_evidencia, uuid, text, text, text, text,
  bigint, boolean, boolean, text, boolean
) to authenticated;

