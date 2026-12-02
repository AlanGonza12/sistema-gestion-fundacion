-- =====================================================================
-- 0043 · El acceso al archivo de una evidencia queda auditado
--
-- PROPIEDAD: Pareja 2 (Bastian Salas) · S3-T09, revision del cierre de la
-- Fase 3.
-- Requerimientos: RF84, RF97 · RNF38, RNF39 · Gate 3.
-- Pruebas: supabase/tests/32_acceso_auditado_evidencias.sql
--
-- firmarDescarga() (src/modules/evidencias/storage.ts) registraba la
-- apertura con un INSERT directo en `auditoria`. Esa tabla no tiene
-- politica de insercion: la auditoria solo la escribe la base (0013,
-- 0017). RLS rechazaba el INSERT y, como el error no se revisaba, ningun
-- acceso a una evidencia quedaba registrado, contra RF97 y el Gate 3.
--
-- Igual que el expediente legal (preparar_descarga_documento_legal, 0028),
-- una funcion de la base comprueba el permiso, registra el acceso y
-- devuelve la ruta en una sola llamada: no hay forma de obtener la ruta
-- para firmar sin dejar el registro. Los listados no pasan por aqui, asi
-- que una consulta de galeria no se audita (RF97).
--
-- Permiso: el mismo de la lectura de `evidencias` (0034) y del binario
-- (0036, 0039): personal interno del pais consultable, o cualquier cuenta
-- activa si la evidencia es publicable.
-- =====================================================================

create or replace function public.preparar_acceso_evidencia(p_evidencia_id uuid)
returns table (ruta_storage text, mime_type text)
language plpgsql
security definer
set search_path = public
as $$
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

comment on function public.preparar_acceso_evidencia(uuid) is
  'Comprueba el permiso, registra el acceso en la auditoria (RF97) y devuelve la ruta para firmar la descarga.';

revoke all on function public.preparar_acceso_evidencia(uuid) from public, anon;
grant execute on function public.preparar_acceso_evidencia(uuid) to authenticated;

-- ---------------------------------------------------------------------
-- La Action de alta de evidencias (src/modules/evidencias/mutations.ts,
-- S3-T04) resuelve el pais del origen con pais_de_origen_evidencia(). 0034
-- la dejo solo para el trigger y la Action fallaba siempre con «el origen no
-- existe». Solo devuelve el pais de un registro, que la lectura multipais ya
-- permite consultar (RF05c), igual que organizacion_de_origen_evidencia()
-- (0039).
-- ---------------------------------------------------------------------
grant execute on function public.pais_de_origen_evidencia(public.origen_evidencia, uuid) to authenticated;
