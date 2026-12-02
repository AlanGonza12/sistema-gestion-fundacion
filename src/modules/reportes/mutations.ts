import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '@/types/database.types';
import type { Rol } from '@/lib/constants';
import { filtrosReporteSchema } from './schemas';
import { compilarReporte, type ReporteCompilado } from './compilacion';
import { generarPdfReporte, generarPdfReporteExterno } from '@/lib/pdf';
import { crearReporteExterno } from './externo';

type Client = SupabaseClient<Database>;

type RpcClient = {
  rpc: <T = unknown>(fn: string, args?: Record<string, unknown>) => Promise<{ data: T | null; error: unknown }>;
};

/**
 * Error lanzado cuando se intenta exportar o generar un reporte para un período sin datos.
 * Criterio Gate 5 / RF63: El sistema debe avisar y no emitir un documento en blanco.
 */
export class ErrorReporteVacio extends Error {
  readonly codigo = 'PERIODO_VACIO';

  constructor(mensaje: string = 'El período seleccionado no contiene registros para generar el reporte.') {
    super(mensaje);
    this.name = 'ErrorReporteVacio';
  }
}

/**
 * Error lanzado cuando la auditoría o la exportación fallan.
 */
export class ErrorExportacionReporte extends Error {
  constructor(
    mensaje: string,
    public readonly causa?: unknown
  ) {
    super(mensaje);
    this.name = 'ErrorExportacionReporte';
  }
}

/**
 * Determina si un ReporteCompilado carece totalmente de registros en todas sus entidades.
 */
export function esReporteVacio(reporte: ReporteCompilado): boolean {
  return (
    reporte.organizaciones.total === 0 &&
    reporte.planes.total === 0 &&
    reporte.acciones.total === 0 &&
    reporte.compromisos.total === 0 &&
    reporte.donaciones.total === 0 &&
    reporte.indicadores.total === 0
  );
}

/**
 * Registra en la tabla inmutable `public.auditoria` el evento de exportación de un reporte (RF64, RF97).
 *
 * Utiliza la función SECURITY DEFINER `registrar_exportacion_reporte` en PostgreSQL.
 * Este método NO debe invocarse durante la previsualización ni en caso de fallos de generación.
 */
export async function registrarExportacionReporte(
  supabase: Client,
  filtrosInput: unknown,
  tipo: 'interno' | 'externo' = 'interno'
): Promise<{ id: string }> {
  const filtros = filtrosReporteSchema.parse(filtrosInput);

  const rpc = supabase as unknown as RpcClient;
  const { data, error } = await rpc.rpc<string>('registrar_exportacion_reporte', {
    p_filtros: filtros,
    p_tipo: tipo,
  });

  if (error || !data) {
    const detalle = typeof error === 'object' && error !== null && 'message' in error
      ? (error as { message: string }).message
      : 'Error de base de datos';
    throw new ErrorExportacionReporte(`No se pudo registrar la exportación en la auditoría: ${detalle}`, error);
  }

  return { id: data };
}

export type OpcionesExportacion = {
  tipo?: 'interno' | 'externo';
  rol?: Rol | null;
};

export type ResultadoExportacion = {
  pdfBytes: Uint8Array;
  auditId: string;
  reporte: ReporteCompilado;
};

/**
 * Ejecuta el flujo completo y atómico de exportación de reporte:
 * 1. Valida los filtros (Zod).
 * 2. Compila los datos respetando RLS y visibilidad.
 * 3. Si el período está vacío, aborta lanzando ErrorReporteVacio (no emite PDF en blanco ni audita éxito).
 * 4. Genera el PDF institucional con pdf-lib (interno o externo según opciones).
 * 5. Solo tras producir un PDF válido, registra el evento en auditoría (RF64).
 */
export async function exportarReportePdf(
  supabase: Client,
  filtrosInput: unknown,
  opciones: OpcionesExportacion = {}
): Promise<ResultadoExportacion> {
  const filtros = filtrosReporteSchema.parse(filtrosInput);
  const tipo = opciones.tipo ?? 'interno';

  // 1. Compilación
  const reporte = await compilarReporte(supabase, filtros);

  // 2. Control de período vacío: aviso y bloqueo de PDF (Gate 5)
  if (esReporteVacio(reporte)) {
    throw new ErrorReporteVacio();
  }

  // 3. Generación del binario PDF
  let pdfBytes: Uint8Array;
  try {
    if (tipo === 'externo') {
      const reporteExt = crearReporteExterno(reporte, opciones.rol ?? null);
      pdfBytes = await generarPdfReporteExterno(reporteExt);
    } else {
      pdfBytes = await generarPdfReporte(reporte);
    }
  } catch (error) {
    throw new ErrorExportacionReporte('Falló la generación del documento PDF institucional.', error);
  }

  // 4. Auditoría inmutable de la exportación exitosa (RF64)
  const { id: auditId } = await registrarExportacionReporte(supabase, filtros, tipo);

  return {
    pdfBytes,
    auditId,
    reporte,
  };
}
