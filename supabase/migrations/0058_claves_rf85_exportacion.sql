-- RF85: coincide exactamente con las claves versionadas de constants.ts; corrige 0057 local.
create or replace function public.registrar_exportacion_reporte(
  p_filtros jsonb,
  p_tipo text default 'interno'
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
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
$$;

comment on function public.registrar_exportacion_reporte(jsonb, text) is
  'RF64/RF63: Registra una exportación autorizada de Reporte en la auditoría inmutable.';

revoke all on function public.registrar_exportacion_reporte(jsonb, text) from public, anon;
grant execute on function public.registrar_exportacion_reporte(jsonb, text) to authenticated;
