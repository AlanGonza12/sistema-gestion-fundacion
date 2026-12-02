-- =====================================================================
-- 0031 · Creación transaccional de Actas
--
-- HU16 · HU17 · RF41-RF45 · RF81 · RNF38
--
-- Acta + asistentes + compromisos se crean dentro de una misma
-- transacción PostgreSQL. Si cualquier parte falla, no se persiste nada.
-- =====================================================================

create or replace function public.crear_acta_completa(
  p_plan_id uuid,
  p_accion_id uuid,
  p_fecha date,
  p_objetivo text,
  p_notas text,
  p_asistentes_internos uuid[],
  p_asistentes_externos text[],
  p_compromisos jsonb
)
returns table (
  acta_id uuid,
  pais_id uuid
)
language plpgsql
security invoker
set search_path = public
as $$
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

comment on function public.crear_acta_completa(
  uuid,
  uuid,
  date,
  text,
  text,
  uuid[],
  text[],
  jsonb
) is
  'Crea Acta, asistentes y compromisos en una única operación transaccional (HU16, HU17).';

revoke all
  on function public.crear_acta_completa(
    uuid,
    uuid,
    date,
    text,
    text,
    uuid[],
    text[],
    jsonb
  )
  from public, anon;

grant execute
  on function public.crear_acta_completa(
    uuid,
    uuid,
    date,
    text,
    text,
    uuid[],
    text[],
    jsonb
  )
  to authenticated;