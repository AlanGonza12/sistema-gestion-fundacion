-- =====================================================================
-- 0024 · Catalogo institucional de Programas y vinculacion atomica
--
-- PROPIEDAD: Pareja 3 (Bastian Zamora y Sofia).
-- Requerimientos: RF13-RF15, RF33, RF71-RF73, RF78.
-- Fuente de contenido: documento "PROGRAMAS FGE (1).docx" entregado por FGE.
-- =====================================================================

-- Los seis Programas son datos administrables. Se cargan en una migracion
-- para que tambien existan al desplegar Supabase; `seed.sql` queda reservado
-- para los datos voluminosos de desarrollo.
insert into public.programas (
  nombre,
  objetivo_general,
  objetivos_especificos,
  descripcion,
  resultados_esperados,
  referencias_ods_esg
)
values
  (
    'Programa de Formalización',
    'Acompañar a las organizaciones comunitarias en su proceso de formalización y fortalecimiento institucional.',
    E'Definir valores institucionales.\nConformar equipos directivos.\nCapacitar para la mejora continua.\nGestionar trámites administrativos.\nFortalecer la comunicación en redes sociales.',
    'Acompañamiento para que las organizaciones desarrollen una estructura formal, capacidades de gestión y mejores canales de comunicación.',
    'Organizaciones más autónomas, capaces de articularse con organismos públicos y privados, recibir donaciones y ampliar su alcance.',
    null
  ),
  (
    'Espacios con Valor',
    'Gestionar recursos que mejoren los espacios donde las organizaciones de la red desarrollan sus actividades.',
    E'Fortalecer la infraestructura.\nGenerar condiciones dignas para las familias.',
    'Programa de mejoramiento de infraestructura para los espacios de atención comunitaria.',
    'Espacios adecuados, sostenibles y capaces de brindar un servicio de calidad a la comunidad.',
    null
  ),
  (
    'Referentes al Frente',
    'Promover la gestión y el liderazgo de los dirigentes sociales.',
    E'Crear espacios de aprendizaje colectivo.\nAcompañar individualmente a los líderes en el área de la salud.',
    'Programa de fortalecimiento de líderes comunitarios mediante formación y acompañamiento.',
    'Líderes con mejores herramientas para impulsar el desarrollo y la transformación social de sus comunidades.',
    null
  ),
  (
    'Una vuelta +',
    'Promover la economía circular mediante la transformación de materiales corporativos en desuso en productos con impacto ambiental y social medible.',
    E'Fortalecer organizaciones comunitarias y sus proyectos productivos.\nReducir el impacto ambiental.\nGenerar beneficios medibles para las empresas participantes.',
    'Programa que vincula a empresas y organizaciones comunitarias para valorizar residuos y desarrollar productos corporativos sostenibles.',
    'Materiales recuperados y transformados, productos elaborados, organizaciones beneficiadas, personas impactadas e ingresos genuinos.',
    E'ODS 8: Trabajo decente y crecimiento económico.\nODS 10: Reducción de las desigualdades.\nODS 12: Producción y consumo responsables.\nODS 13: Acción por el clima.\nODS 17: Alianzas para lograr los objetivos.\nESG: economía circular, gestión responsable de residuos, compras sostenibles e impacto social en comunidades vulnerables.'
  ),
  (
    'Voluntariado Corporativo «Una hora para salvar al mundo»',
    'Articular acciones de voluntariado con el ámbito corporativo.',
    E'Involucrar a colaboradores de empresas.\nPromover la inclusión social.',
    'Programa de voluntariado corporativo que conecta a equipos de empresas con organizaciones comunitarias.',
    'Colaboradores movilizados en actividades conjuntas que fortalecen la solidaridad, la cohesión social y el apoyo comunitario.',
    null
  ),
  (
    'Donación de Recursos a Organizaciones Comunitarias',
    'Proveer apoyo y recursos a las organizaciones comunitarias.',
    E'Organizar campañas recurrentes.\nEntregar asistencia permanente según las necesidades de cada organización.',
    'Programa para canalizar alimentos y otros recursos hacia organizaciones comunitarias.',
    'Organizaciones abastecidas mediante campañas especiales y asistencia permanente.',
    null
  )
on conflict (nombre) do update set
  objetivo_general = excluded.objetivo_general,
  objetivos_especificos = excluded.objetivos_especificos,
  descripcion = excluded.descripcion,
  resultados_esperados = excluded.resultados_esperados,
  referencias_ods_esg = excluded.referencias_ods_esg,
  actualizado_en = now();

with catalogo(programa, nombre, resultado, orden) as (
  values
    ('Programa de Formalización', 'Definición de valores institucionales', 'Principios establecidos para guiar la actuación de la organización.', 1),
    ('Programa de Formalización', 'Conformación de equipos directivos', 'Estructuras de liderazgo efectivas conformadas.', 2),
    ('Programa de Formalización', 'Capacitación para la mejora continua', 'Organización con formación para adaptarse y crecer.', 3),
    ('Programa de Formalización', 'Gestión de trámites administrativos', 'Personalidad jurídica y trámites necesarios para operar legalmente gestionados.', 4),
    ('Programa de Formalización', 'Comunicación y redes sociales', 'Comunicación digital activa y mayor alcance del trabajo de la organización.', 5),
    ('Espacios con Valor', 'Fortalecimiento de la infraestructura', 'Servicios prestados en condiciones adecuadas y sostenibles.', 1),
    ('Espacios con Valor', 'Condiciones dignas para las familias', 'Entorno de atención mejorado y servicio comunitario de calidad.', 2),
    ('Referentes al Frente', 'Talleres y aprendizaje colectivo', 'Experiencias y buenas prácticas compartidas entre dirigentes.', 1),
    ('Referentes al Frente', 'Acompañamiento individual en salud', 'Líderes con apoyo emocional y psicológico en el área de la salud.', 2),
    ('Una vuelta +', 'Fortalecimiento de proyectos productivos', 'Producción ampliada e ingresos incrementados en las organizaciones participantes.', 1),
    ('Una vuelta +', 'Valorización de residuos', 'Materiales corporativos en desuso transformados en productos útiles y trazables.', 2),
    ('Una vuelta +', 'Diferenciación corporativa', 'Productos personalizados y alineados con la estrategia de sostenibilidad de la empresa.', 3),
    ('Una vuelta +', 'Medición de impacto', 'Indicadores de material recuperado, productos elaborados, organizaciones y personas beneficiadas registrados.', 4),
    ('Voluntariado Corporativo «Una hora para salvar al mundo»', 'Involucramiento de colaboradores', 'Sentido de comunidad y solidaridad fortalecido mediante actividades conjuntas.', 1),
    ('Voluntariado Corporativo «Una hora para salvar al mundo»', 'Promoción de la inclusión social', 'Acciones corporativas ejecutadas en favor de la cohesión social y las organizaciones comunitarias.', 2),
    ('Donación de Recursos a Organizaciones Comunitarias', 'Campañas recurrentes', 'Donaciones organizadas en fechas de especial necesidad, como regreso a clases o festividades.', 1),
    ('Donación de Recursos a Organizaciones Comunitarias', 'Asistencia permanente', 'Alimentos y otros recursos entregados de acuerdo con las necesidades de las organizaciones.', 2)
)
insert into public.lineas_accion (programa_id, nombre, resultado_esperado, orden)
select p.id, c.nombre, c.resultado, c.orden
from catalogo c
join public.programas p on p.nombre = c.programa
on conflict (programa_id, nombre) do update set
  resultado_esperado = excluded.resultado_esperado,
  orden = excluded.orden,
  eliminado_en = null,
  actualizado_en = now();

-- Imagen institucional publica; la base rechaza cualquier formato distinto
-- de WebP y cualquier archivo que supere 600 KiB, aunque el cliente falle.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('programas', 'programas', true, 614400, array['image/webp'])
on conflict (id) do update set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

create policy "Programas imagenes alta administrador"
on storage.objects for insert to authenticated
with check (bucket_id = 'programas' and public.es_administrador());

create policy "Programas imagenes edicion administrador"
on storage.objects for update to authenticated
using (bucket_id = 'programas' and public.es_administrador())
with check (bucket_id = 'programas' and public.es_administrador());

create policy "Programas imagenes baja administrador"
on storage.objects for delete to authenticated
using (bucket_id = 'programas' and public.es_administrador());

-- Una funcion evita que la asociacion Programa/lineas quede a medias. Una
-- excepcion revierte todas las inserciones realizadas en la llamada.
create or replace function public.vincular_programa_lineas(
  p_organizacion_id uuid,
  p_programa_id uuid,
  p_lineas_ids uuid[]
)
returns table (programa_asociado boolean, lineas_agregadas integer)
language plpgsql
security invoker
set search_path = public
as $func$
declare
  v_pais_id uuid;
  v_programa_existia boolean;
  v_total_lineas integer;
begin
  if coalesce(array_length(p_lineas_ids, 1), 0) = 0 then
    raise exception 'Debe seleccionar al menos una linea de accion';
  end if;

  select pais_id into v_pais_id
  from public.organizaciones
  where id = p_organizacion_id and estado = 'activa' and eliminado_en is null;

  if v_pais_id is null then
    raise exception 'La Organizacion no existe o no esta activa';
  end if;
  if not public.puede_escribir_pais(v_pais_id) then
    raise exception 'No tiene permiso para modificar Organizaciones de este pais';
  end if;
  if not exists (
    select 1 from public.programas
    where id = p_programa_id and estado = 'activo' and eliminado_en is null
  ) then
    raise exception 'El Programa no existe o no esta activo';
  end if;

  select count(*) into v_total_lineas
  from public.lineas_accion
  where id = any(p_lineas_ids)
    and programa_id = p_programa_id
    and eliminado_en is null;

  if v_total_lineas <> (
    select count(distinct linea_id) from unnest(p_lineas_ids) as t(linea_id)
  ) then
    raise exception 'Las lineas seleccionadas no pertenecen al Programa';
  end if;

  select exists (
    select 1 from public.organizacion_programa
    where organizacion_id = p_organizacion_id and programa_id = p_programa_id
  ) into v_programa_existia;

  insert into public.organizacion_programa (organizacion_id, programa_id)
  values (p_organizacion_id, p_programa_id)
  on conflict do nothing;

  with nuevas as (
    insert into public.organizacion_linea_accion (organizacion_id, linea_accion_id)
    select p_organizacion_id, linea_id
    from unnest(p_lineas_ids) as t(linea_id)
    on conflict do nothing
    returning 1
  )
  select count(*)::integer into lineas_agregadas from nuevas;

  programa_asociado := not v_programa_existia;
  return next;
end;
$func$;

revoke all on function public.vincular_programa_lineas(uuid, uuid, uuid[]) from public, anon;
grant execute on function public.vincular_programa_lineas(uuid, uuid, uuid[]) to authenticated;

create or replace function public.vincular_programas_lineas(
  p_organizacion_id uuid,
  p_selecciones jsonb
)
returns table (programas_asociados integer, lineas_agregadas integer)
language plpgsql
security invoker
set search_path = public
as $func$
declare
  v_seleccion jsonb;
  v_programa_asociado boolean;
  v_lineas_agregadas integer;
begin
  if p_selecciones is null
    or jsonb_typeof(p_selecciones) <> 'array'
    or jsonb_array_length(p_selecciones) = 0 then
    raise exception 'Debe seleccionar al menos un Programa';
  end if;
  programas_asociados := 0;
  lineas_agregadas := 0;
  for v_seleccion in select value from jsonb_array_elements(p_selecciones)
  loop
    select resultado.programa_asociado, resultado.lineas_agregadas
    into v_programa_asociado, v_lineas_agregadas
    from public.vincular_programa_lineas(
      p_organizacion_id,
      (v_seleccion->>'programaId')::uuid,
      array(select value::uuid from jsonb_array_elements_text(v_seleccion->'lineasIds') as t(value))
    ) as resultado;
    programas_asociados := programas_asociados + case when v_programa_asociado then 1 else 0 end;
    lineas_agregadas := lineas_agregadas + v_lineas_agregadas;
  end loop;
  return next;
end;
$func$;

revoke all on function public.vincular_programas_lineas(uuid, jsonb) from public, anon;
grant execute on function public.vincular_programas_lineas(uuid, jsonb) to authenticated;

-- Alta y edicion transaccional del Programa y sus lineas. Las lineas que se
-- quitan del formulario se archivan para conservar asociaciones historicas.
create or replace function public.guardar_programa(
  p_id uuid,
  p_nombre text,
  p_objetivo_general text,
  p_objetivos_especificos text,
  p_descripcion text,
  p_resultados_esperados text,
  p_referencias_ods_esg text,
  p_imagen_url text,
  p_lineas jsonb
)
returns uuid
language plpgsql
security invoker
set search_path = public
as $func$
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
$func$;

revoke all on function public.guardar_programa(uuid, text, text, text, text, text, text, text, jsonb)
  from public, anon;
grant execute on function public.guardar_programa(uuid, text, text, text, text, text, text, text, jsonb)
  to authenticated;
