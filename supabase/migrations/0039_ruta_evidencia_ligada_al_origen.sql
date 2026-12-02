-- =====================================================================
-- 0039 · La ruta del archivo de una evidencia queda ligada a su origen
--
-- PROPIEDAD: Pareja 2 (Bastian Salas) · S3-T09.
-- Requerimientos: RF46, RF84 · RNF38, RNF39 · HU18.
-- Pruebas: supabase/tests/30_ruta_evidencia_ligada_al_origen.sql
-- Origen: revision del PR #11 (Diego, pareja 3), con reproduccion en el
-- comentario del PR.
--
-- 0034 fija el pais de la evidencia desde su origen, pero `ruta_storage` la
-- elegia libremente quien escribe. Y 0036 abre la lectura del binario si
-- existe una evidencia visible con esa ruta. Combinadas: un Coordinador de
-- Argentina creaba una evidencia argentina publicable apuntando al archivo
-- privado de una evidencia chilena, y el Invitado pasaba a leer ese archivo.
--
-- Correccion en dos capas:
--
--   1. Integridad (trigger): la ruta debe seguir el contrato
--      <pais_id>/<organizacion_id>/evidencias/<uuid>.<ext> con el pais y la
--      Organizacion del origen, y un archivo pertenece a una sola evidencia
--      (indice unico). Se valida al insertar y al cambiar la ruta o el
--      origen; no cuando 0025/0034 propagan un cambio de pais, porque el
--      objeto fisico no se mueve de carpeta.
--
--   2. Defensa en la politica de Storage: el archivo solo se sirve por la
--      evidencia cuya Organizacion de origen coincide con la carpeta de la
--      ruta. Se compara la Organizacion y no el pais: su id es estable y
--      determina el pais, mientras que la carpeta de pais queda con el valor
--      del momento de la subida si la Organizacion cambia de pais despues.
-- =====================================================================

-- Organizacion del registro de origen. SECURITY DEFINER: se resuelve sin RLS.
create or replace function public.organizacion_de_origen_evidencia(p_tipo public.origen_evidencia, p_id uuid)
returns uuid
language sql
stable
security definer
set search_path = public
as $$
  select case p_tipo
    when 'accion'   then (select p.organizacion_id from public.acciones a
                            join public.planes p on p.id = a.plan_id where a.id = p_id)
    when 'acta'     then (select p.organizacion_id from public.actas ac
                            join public.planes p on p.id = ac.plan_id where ac.id = p_id)
    when 'plan'     then (select organizacion_id from public.planes where id = p_id)
    when 'donacion' then (select organizacion_id from public.donaciones where id = p_id)
  end;
$$;

comment on function public.organizacion_de_origen_evidencia(public.origen_evidencia, uuid) is
  'Organizacion a la que pertenece el origen de una evidencia (accion, acta, plan o donacion).';

revoke all on function public.organizacion_de_origen_evidencia(public.origen_evidencia, uuid) from public, anon;
grant execute on function public.organizacion_de_origen_evidencia(public.origen_evidencia, uuid) to authenticated;

-- ---------------------------------------------------------------------
-- 1. Integridad de la ruta
-- ---------------------------------------------------------------------
create or replace function public.validar_ruta_evidencia()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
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

comment on function public.validar_ruta_evidencia() is
  'Trigger BEFORE: la ruta del archivo sigue el contrato con el pais y la Organizacion del origen (RF46, RNF38).';

revoke all on function public.validar_ruta_evidencia() from public, anon, authenticated;

create trigger evidencias_validar_ruta
  before insert or update on public.evidencias
  for each row execute function public.validar_ruta_evidencia();

-- Un archivo pertenece a una sola evidencia: otra no puede reutilizarlo para
-- publicarlo. Incluye las eliminadas, cuyo archivo se conserva (RNF26).
create unique index evidencias_ruta_storage_unica on public.evidencias (ruta_storage);

-- ---------------------------------------------------------------------
-- 2. Defensa en la politica de lectura del bucket
-- ---------------------------------------------------------------------
drop policy if exists evidencias_objetos_lectura on storage.objects;

create policy evidencias_objetos_lectura
  on storage.objects for select
  to authenticated
  using (
    bucket_id = 'evidencias'
    and (
      exists (
        select 1 from public.evidencias e
         where e.ruta_storage = storage.objects.name
           and e.eliminado_en is null
           -- La evidencia que habilita la lectura es de la Organizacion de
           -- la carpeta: una evidencia ajena no abre el archivo.
           and split_part(storage.objects.name, '/', 2)
               = public.organizacion_de_origen_evidencia(e.origen_tipo, e.origen_id)::text
      )
      -- Quien puede subir a esa ruta ve sus cargas sin confirmar, para
      -- poder limpiarlas (0036).
      or (public.puede_subir_evidencia(name) and not public.objeto_evidencia_registrado(name))
    )
  );
