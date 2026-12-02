-- =====================================================================
-- 0046 · Auditoría de exportación de reportes (RF63, RF64, RNF17)
--
-- PROPIEDAD: Pareja 1 (Alan).
-- Requerimientos: RF63, RF64, RF91 · Gate 5.
-- Pruebas: supabase/tests/38_auditoria_exportacion_reporte.sql
--
-- Los reportes consolidados se generan en la aplicación a partir de
-- múltiples fuentes (planes, acciones, compromisos, donaciones, indicadores).
-- La tabla auditoria es inmutable (0013) y no tiene INSERT directo para clientes.
-- Esta función registra la exportación autorizada de forma controlada
-- con usuario, rol, fecha, IP y filtros aplicados.
-- Las previsualizaciones y consultas de datos no pasan por aquí.
-- =====================================================================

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
