-- =====================================================================
-- 0028 · Expediente legal: integridad, permisos, Storage y auditoria
--
-- PROPIEDAD: Pareja 1 (Alan y Pablo).
-- Requerimientos: RF29, RF30, RF31, RF32, RF77 · HU12.
--
-- Esta migracion completa la infraestructura necesaria para el
-- expediente legal:
--
--   - CARGADO existe solamente cuando hay archivo asociado.
--   - El bucket `legal` acepta unicamente PDF de hasta 10 MB.
--   - Invitado no puede consultar expedientes ni documentos legales.
--   - Administrador y Coordinador pueden consultarlos.
--   - La escritura respeta puede_escribir_pais().
--   - Cada preparacion de descarga queda registrada en auditoria.
--
-- IMPORTANTE:
-- Las politicas RLS y la funcion de auditoria deben ser revisadas
-- tambien por la Pareja 2 por tratarse de su hilo transversal.
-- =====================================================================


-- =====================================================================
-- 1. INTEGRIDAD DE documentos_legales
-- =====================================================================

-- La restriccion original solo comprobaba:
--
--   estado = cargado -> ruta_storage existe
--
-- Pero tambien debe cumplirse lo contrario:
--
--   ruta_storage existe -> estado = cargado
--
-- De esta forma "Cargado" queda realmente derivado de la existencia
-- del archivo, como exige RF32.

alter table public.documentos_legales
  drop constraint if exists documentos_cargado_con_archivo;

alter table public.documentos_legales
  add constraint documentos_estado_archivo_coherente
  check (
    (
      estado = 'cargado'
      and ruta_storage is not null
    )
    or
    (
      estado in ('pendiente', 'no_aplica')
      and ruta_storage is null
    )
  );


-- =====================================================================
-- 2. CONFIGURACION DEL BUCKET LEGAL
-- =====================================================================

-- RF30:
--   - solo PDF
--   - maximo 10 MB por archivo
--
-- La validacion existe tambien en Zod, pero Storage debe rechazar
-- directamente un archivo invalido aunque alguien intente saltarse
-- la interfaz.

update storage.buckets
set
  public = false,
  file_size_limit = 10485760,
  allowed_mime_types = array['application/pdf']::text[]
where id = 'legal';


-- =====================================================================
-- 3. FUNCION DE ACCESO A DOCUMENTOS LEGALES
-- =====================================================================

-- puede_leer_pais() permite lectura multipais a toda cuenta activa,
-- incluido Invitado.
--
-- El expediente legal contiene informacion personal y HU12 establece
-- que solo Administrador y Coordinador pueden acceder.

create or replace function public.puede_leer_legal(p_pais_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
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

comment on function public.puede_leer_legal(uuid) is
  'Permite consultar expediente legal solo a Administrador y Coordinador. Invitado queda excluido (HU12).';

revoke all on function public.puede_leer_legal(uuid)
from public, anon;

grant execute on function public.puede_leer_legal(uuid)
to authenticated;


-- =====================================================================
-- 4. PAIS DE UN EXPEDIENTE
-- =====================================================================

-- documentos_legales no posee pais_id directamente.
-- Su pais se obtiene desde el expediente al que pertenece.

create or replace function public.pais_de_expediente(
  p_expediente_id uuid
)
returns uuid
language sql
stable
security definer
set search_path = public
as $$
  select pais_id
  from public.expedientes_legales
  where id = p_expediente_id;
$$;

comment on function public.pais_de_expediente(uuid) is
  'Pais de un expediente legal. Utilizado por las politicas RLS de documentos_legales.';

revoke all on function public.pais_de_expediente(uuid)
from public, anon;

grant execute on function public.pais_de_expediente(uuid)
to authenticated;


-- =====================================================================
-- 5. RLS DE expedientes_legales
-- =====================================================================

alter table public.expedientes_legales
enable row level security;

drop policy if exists expedientes_legales_lectura
on public.expedientes_legales;

drop policy if exists expedientes_legales_alta
on public.expedientes_legales;

drop policy if exists expedientes_legales_edicion
on public.expedientes_legales;


-- Administrador y Coordinador pueden consultar.
-- Invitado no.

create policy expedientes_legales_lectura
on public.expedientes_legales
for select
to authenticated
using (
  eliminado_en is null
  and public.puede_leer_legal(pais_id)
);


-- Solo quien puede gestionar ese pais puede crear el expediente.

create policy expedientes_legales_alta
on public.expedientes_legales
for insert
to authenticated
with check (
  public.puede_escribir_pais(pais_id)
);


-- Solo quien puede gestionar ese pais puede modificarlo.

create policy expedientes_legales_edicion
on public.expedientes_legales
for update
to authenticated
using (
  eliminado_en is null
  and public.puede_escribir_pais(pais_id)
)
with check (
  public.puede_escribir_pais(pais_id)
);


-- No existe eliminacion fisica.

revoke delete
on public.expedientes_legales
from anon, authenticated;


-- =====================================================================
-- 6. RLS DE documentos_legales
-- =====================================================================

alter table public.documentos_legales
enable row level security;

drop policy if exists documentos_legales_lectura
on public.documentos_legales;

drop policy if exists documentos_legales_alta
on public.documentos_legales;

drop policy if exists documentos_legales_edicion
on public.documentos_legales;


create policy documentos_legales_lectura
on public.documentos_legales
for select
to authenticated
using (
  eliminado_en is null
  and public.puede_leer_legal(
    public.pais_de_expediente(expediente_id)
  )
);


create policy documentos_legales_alta
on public.documentos_legales
for insert
to authenticated
with check (
  public.puede_escribir_pais(
    public.pais_de_expediente(expediente_id)
  )
);


create policy documentos_legales_edicion
on public.documentos_legales
for update
to authenticated
using (
  eliminado_en is null
  and public.puede_escribir_pais(
    public.pais_de_expediente(expediente_id)
  )
)
with check (
  public.puede_escribir_pais(
    public.pais_de_expediente(expediente_id)
  )
);


revoke delete
on public.documentos_legales
from anon, authenticated;


-- =====================================================================
-- 7. STORAGE
-- =====================================================================

-- 0015 creo politicas compartidas para evidencias y legal.
--
-- Para impedir que Invitado lea el bucket `legal`, debemos separar las
-- politicas. Si dejaramos la politica antigua, PostgreSQL combinaria las
-- politicas permisivas con OR y el Invitado seguiria entrando.

drop policy if exists "Lectura de archivos por pais"
on storage.objects;

drop policy if exists "Escritura de archivos por pais"
on storage.objects;

drop policy if exists "Actualizacion de archivos por pais"
on storage.objects;

drop policy if exists "Eliminacion de archivos por pais"
on storage.objects;


-- ---------------------------------------------------------------------
-- EVIDENCIAS
--
-- Se conserva exactamente el comportamiento anterior.
-- ---------------------------------------------------------------------

create policy evidencias_lectura_por_pais
on storage.objects
for select
to authenticated
using (
  bucket_id = 'evidencias'
  and public.puede_leer_pais(
    (string_to_array(name, '/'))[1]::uuid
  )
);


create policy evidencias_escritura_por_pais
on storage.objects
for insert
to authenticated
with check (
  bucket_id = 'evidencias'
  and public.puede_escribir_pais(
    (string_to_array(name, '/'))[1]::uuid
  )
);


create policy evidencias_actualizacion_por_pais
on storage.objects
for update
to authenticated
using (
  bucket_id = 'evidencias'
  and public.puede_escribir_pais(
    (string_to_array(name, '/'))[1]::uuid
  )
)
with check (
  bucket_id = 'evidencias'
  and public.puede_escribir_pais(
    (string_to_array(name, '/'))[1]::uuid
  )
);


create policy evidencias_eliminacion_por_pais
on storage.objects
for delete
to authenticated
using (
  bucket_id = 'evidencias'
  and public.puede_escribir_pais(
    (string_to_array(name, '/'))[1]::uuid
  )
);


-- ---------------------------------------------------------------------
-- EXPEDIENTE LEGAL
--
-- Lectura:
-- Administrador + Coordinador.
--
-- Escritura:
-- solamente quien pueda gestionar el pais.
-- ---------------------------------------------------------------------

create policy legal_lectura_por_pais
on storage.objects
for select
to authenticated
using (
  bucket_id = 'legal'
  and public.puede_leer_legal(
    (string_to_array(name, '/'))[1]::uuid
  )
);


create policy legal_escritura_por_pais
on storage.objects
for insert
to authenticated
with check (
  bucket_id = 'legal'
  and public.puede_escribir_pais(
    (string_to_array(name, '/'))[1]::uuid
  )
);


create policy legal_actualizacion_por_pais
on storage.objects
for update
to authenticated
using (
  bucket_id = 'legal'
  and public.puede_escribir_pais(
    (string_to_array(name, '/'))[1]::uuid
  )
)
with check (
  bucket_id = 'legal'
  and public.puede_escribir_pais(
    (string_to_array(name, '/'))[1]::uuid
  )
);


create policy legal_eliminacion_por_pais
on storage.objects
for delete
to authenticated
using (
  bucket_id = 'legal'
  and public.puede_escribir_pais(
    (string_to_array(name, '/'))[1]::uuid
  )
);


-- =====================================================================
-- 8. DESCARGA AUDITADA (RF77)
-- =====================================================================

-- Una descarga no dispara triggers porque es una lectura.
--
-- Por eso la aplicacion llamara esta funcion antes de generar la URL
-- firmada. La funcion:
--
--   1. verifica sesion y rol;
--   2. verifica que exista un documento cargado;
--   3. registra la descarga en auditoria;
--   4. devuelve la ruta del objeto en Storage.
--
-- De esta forma la ruta necesaria para descargar y la auditoria salen
-- de una unica operacion controlada.

create or replace function public.preparar_descarga_documento_legal(
  p_documento_id uuid
)
returns table (
  ruta_storage text,
  tipo public.tipo_documento_legal,
  pais_id uuid
)
language plpgsql
security definer
set search_path = public
as $$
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


comment on function public.preparar_descarga_documento_legal(uuid) is
  'RF77: autoriza una descarga legal, registra el evento en auditoria y devuelve la ruta privada del archivo.';


revoke all
on function public.preparar_descarga_documento_legal(uuid)
from public, anon;

grant execute
on function public.preparar_descarga_documento_legal(uuid)
to authenticated;