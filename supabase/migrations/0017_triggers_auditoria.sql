-- =====================================================================
-- 0017 · Instalacion del trigger de auditoria sobre las tablas de gestion
--
-- PROPIEDAD: Pareja 2 (Bastian Salas y Franccesco).
-- Requerimientos: RF64, RF66, RF96 · HU05.
--
-- 0013 define la funcion registrar_auditoria() y la inmutabilidad de la
-- tabla, pero no la enganchaba a ninguna tabla real: solo la prueba 04 la
-- montaba sobre una tabla temporal. Sin esto, ninguna operacion de RF64
-- quedaba registrada. Aqui se instala sobre cada tabla que RF64 enumera y
-- que ya existe en el esquema. Vive en la base de datos para que resulte
-- imposible saltarselo desde la aplicacion por omision.
--
-- RF97: las consultas de listados no se registran (un trigger de fila no
-- se dispara en SELECT). La descarga de documentos y la exportacion de
-- reportes son eventos de aplicacion y se registran desde su modulo en
-- las fases 3 y 5.
-- =====================================================================

do $$
declare
  v_tabla text;
begin
  foreach v_tabla in array array[
    -- Cuentas, roles y coberturas (RF64: cuentas de usuario, cambios de
    -- rol, otorgamiento, extension y revocacion de coberturas — RF66).
    'perfiles',
    'cobertura_temporal',
    -- Territorio y programas.
    'paises',
    'programas',
    'lineas_accion',
    -- Organizaciones y su situacion.
    'organizaciones',
    'organizacion_programa',
    'organizacion_linea_accion',
    'diagnosticos',
    'diagnostico_versiones',
    'expedientes_legales',
    'documentos_legales',
    -- Planes, acciones, actas, compromisos, evidencias, indicadores,
    -- donaciones y solicitudes de presupuesto.
    'planes',
    'acciones',
    'actas',
    'acta_asistentes',
    'compromisos',
    'evidencias',
    'consentimientos',
    'indicadores',
    'accion_indicador',
    'donaciones',
    'donacion_respaldos',
    'solicitudes_cotizacion',
    -- Accesos de Invitado: aprobacion, rechazo, uso y revocacion.
    'solicitudes_invitado',
    'accesos_invitado'
  ]
  loop
    execute format(
      'create trigger %I after insert or update or delete on public.%I
         for each row execute function public.registrar_auditoria()',
      v_tabla || '_auditoria_trigger', v_tabla
    );
  end loop;
end
$$;
