import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '@/types/database.types';

import { ESTADOS_DOCUMENTO } from '@/lib/constants';

import {
  TIPOS_DOCUMENTO_LEGAL,
  type ActualizarEstadoDocumentoInput,
  type ExpedienteLegalInput,
} from './schemas';

/**
 * Expediente legal — capa de escritura.
 *
 * REGLA DEL PROYECTO:
 * - siempre recibe Astro.locals.supabase;
 * - nunca usa service_role;
 * - RLS sigue siendo la frontera real de seguridad.
 */

type Client = SupabaseClient<Database>;

type ExpedienteInsert =
  Database['public']['Tables']['expedientes_legales']['Insert'];

type DocumentoInsert =
  Database['public']['Tables']['documentos_legales']['Insert'];

/* ------------------------------------------------------------------ */
/* Helpers                                                             */
/* ------------------------------------------------------------------ */

/**
 * Obtiene el país real de la Organización.
 *
 * Nunca recibimos paisId desde el navegador para crear el expediente,
 * porque no debemos confiar en un país enviado por el cliente.
 */
async function obtenerPaisOrganizacion(
  supabase: Client,
  organizacionId: string
): Promise<string> {
  const { data, error } = await supabase
    .from('organizaciones')
    .select('pais_id')
    .eq('id', organizacionId)
    .single();

  if (error) throw error;

  if (!data?.pais_id) {
    throw new Error('No se pudo determinar el país de la Organización.');
  }

  return data.pais_id;
}

/**
 * Obtiene el expediente de una Organización.
 */
async function obtenerIdExpediente(
  supabase: Client,
  organizacionId: string
): Promise<string> {
  const { data, error } = await supabase
    .from('expedientes_legales')
    .select('id')
    .eq('organizacion_id', organizacionId)
    .maybeSingle();

  if (error) throw error;

  if (!data) {
    throw new Error(
      'La Organización todavía no tiene un expediente legal configurado.'
    );
  }

  return data.id;
}

/**
 * Garantiza que el expediente tenga exactamente los tres tipos base
 * requeridos por RF30.
 *
 * Si alguno ya existe, no lo modifica.
 */
async function asegurarDocumentosBase(
  supabase: Client,
  expedienteId: string
): Promise<void> {
  const { data, error } = await supabase
    .from('documentos_legales')
    .select('tipo')
    .eq('expediente_id', expedienteId);

  if (error) throw error;

  const existentes = new Set(
    (data ?? []).map((documento) => documento.tipo)
  );

  const tipos = [
    TIPOS_DOCUMENTO_LEGAL.IDENTIDAD_REPRESENTANTE,
    TIPOS_DOCUMENTO_LEGAL.IDENTIFICACION_LEGAL,
    TIPOS_DOCUMENTO_LEGAL.ESTATUTOS,
  ] as const;

  const faltantes: DocumentoInsert[] = tipos
    .filter((tipo) => !existentes.has(tipo))
    .map((tipo) => ({
      expediente_id: expedienteId,
      tipo,
      estado: ESTADOS_DOCUMENTO.PENDIENTE,
      ruta_storage: null,
    }));

  if (faltantes.length === 0) return;

  const { error: insertError } = await supabase
    .from('documentos_legales')
    .insert(faltantes);

  if (insertError) throw insertError;
}

/* ------------------------------------------------------------------ */
/* Expediente legal                                                    */
/* ------------------------------------------------------------------ */

/**
 * Crea o actualiza el expediente legal de una Organización.
 *
 * RF29:
 * - personalidad jurídica obligatoria;
 * - antecedentes adicionales cuando correspondan.
 *
 * RF32:
 * crear el expediente NO exige tener los PDF disponibles.
 */
export async function guardarExpedienteLegal(
  supabase: Client,
  input: ExpedienteLegalInput
) {
  const paisId = await obtenerPaisOrganizacion(
    supabase,
    input.organizacionId
  );

  const expediente: ExpedienteInsert = {
    organizacion_id: input.organizacionId,
    pais_id: paisId,
    personalidad_juridica: input.personalidadJuridica,
    tipo_personalidad: input.tipoPersonalidad ?? null,
    numero_registro: input.numeroRegistro ?? null,
    fecha_constitucion: input.fechaConstitucion ?? null,
    vigencia_directiva: input.vigenciaDirectiva ?? null,
  };

  /*
   * organizacion_id es único por expediente.
   *
   * Si ya existe, actualizamos sus datos.
   * Si no existe, lo creamos.
   */
  const { data, error } = await supabase
    .from('expedientes_legales')
    .upsert(expediente, {
      onConflict: 'organizacion_id',
    })
    .select('id')
    .single();

  if (error) throw error;

  await asegurarDocumentosBase(
    supabase,
    data.id
  );

  return data;
}

/* ------------------------------------------------------------------ */
/* Estados manuales                                                    */
/* ------------------------------------------------------------------ */

/**
 * Permite seleccionar únicamente:
 *
 * - Pendiente
 * - No aplica
 *
 * `Cargado` no entra por este flujo.
 */
export async function actualizarEstadoDocumentoLegal(
  supabase: Client,
  input: ActualizarEstadoDocumentoInput
) {
  const expedienteId = await obtenerIdExpediente(
    supabase,
    input.organizacionId
  );

  const { data: documento, error: consultaError } = await supabase
    .from('documentos_legales')
    .select('id, ruta_storage')
    .eq('expediente_id', expedienteId)
    .eq('tipo', input.tipo)
    .maybeSingle();

  if (consultaError) throw consultaError;

  /*
   * Normalmente el documento ya existe porque guardarExpedienteLegal()
   * genera los tres registros base.
   *
   * Dejamos este fallback para no romper expedientes antiguos.
   */
  if (!documento) {
    const nuevo: DocumentoInsert = {
      expediente_id: expedienteId,
      tipo: input.tipo,
      estado: input.estado,
      ruta_storage: null,
    };

    const { data, error } = await supabase
      .from('documentos_legales')
      .insert(nuevo)
      .select('*')
      .single();

    if (error) throw error;

    return data;
  }

  /*
   * Si ya existe un PDF, RF32 obliga a que el estado siga siendo
   * Cargado mientras el archivo continúe asociado.
   *
   * Para volver a Pendiente/No aplica primero deberá eliminarse o
   * reemplazarse correctamente el archivo mediante el flujo específico.
   */
  if (documento.ruta_storage) {
    throw new Error(
      'El documento tiene un archivo cargado y no puede cambiarse manualmente de estado.'
    );
  }

  const { data, error } = await supabase
    .from('documentos_legales')
    .update({
      estado: input.estado,
      ruta_storage: null,
    })
    .eq('id', documento.id)
    .select('*')
    .single();

  if (error) throw error;

  return data;
}

/* ------------------------------------------------------------------ */
/* Confirmación de archivo cargado                                     */
/* ------------------------------------------------------------------ */

interface MarcarDocumentoCargadoInput {
  organizacionId: string;
  tipo:
    | typeof TIPOS_DOCUMENTO_LEGAL.IDENTIDAD_REPRESENTANTE
    | typeof TIPOS_DOCUMENTO_LEGAL.IDENTIFICACION_LEGAL
    | typeof TIPOS_DOCUMENTO_LEGAL.ESTATUTOS;

  /**
   * Ruta completa dentro del bucket privado `legal`.
   *
   * Ejemplo:
   * paisId/organizacionId/expedienteId/estatutos/uuid.pdf
   */
  rutaStorage: string;
}

/**
 * Marca un documento como CARGADO después de que el flujo de Storage
 * haya confirmado que el PDF existe realmente.
 *
 * IMPORTANTE:
 * esta función NO debe llamarse directamente con datos arbitrarios
 * provenientes del navegador.
 *
 * actions/legal.ts comprobará primero la subida antes de llegar aquí.
 */
export async function marcarDocumentoCargado(
  supabase: Client,
  input: MarcarDocumentoCargadoInput
) {
  const expedienteId = await obtenerIdExpediente(
    supabase,
    input.organizacionId
  );

  const { data, error } = await supabase
    .from('documentos_legales')
    .update({
      estado: ESTADOS_DOCUMENTO.CARGADO,
      ruta_storage: input.rutaStorage,
    })
    .eq('expediente_id', expedienteId)
    .eq('tipo', input.tipo)
    .select('*')
    .single();

  if (error) throw error;

  return data;
}

/* ------------------------------------------------------------------ */
/* Ruta de Storage                                                     */
/* ------------------------------------------------------------------ */

interface CrearRutaDocumentoLegalInput {
  paisId: string;
  organizacionId: string;
  expedienteId: string;
  tipo:
    | typeof TIPOS_DOCUMENTO_LEGAL.IDENTIDAD_REPRESENTANTE
    | typeof TIPOS_DOCUMENTO_LEGAL.IDENTIFICACION_LEGAL
    | typeof TIPOS_DOCUMENTO_LEGAL.ESTATUTOS;
}

/**
 * Genera la ruta privada del PDF.
 *
 * El primer segmento SIEMPRE es paisId porque las políticas de
 * storage.objects utilizan ese segmento para aplicar aislamiento
 * territorial.
 *
 * El nombre original del archivo no se utiliza para evitar:
 * - caracteres problemáticos;
 * - colisiones;
 * - exposición innecesaria de información.
 */
export function crearRutaDocumentoLegal(
  input: CrearRutaDocumentoLegalInput
): string {
  const identificador = crypto.randomUUID();

  return [
    input.paisId,
    input.organizacionId,
    input.expedienteId,
    input.tipo,
    `${identificador}.pdf`,
  ].join('/');
}

/* ------------------------------------------------------------------ */
/* Contexto necesario para Storage                                     */
/* ------------------------------------------------------------------ */

/**
 * Devuelve IDs resueltos desde la base.
 *
 * Se utilizará en actions/legal.ts para construir una URL firmada sin
 * confiar en paisId o expedienteId enviados desde el cliente.
 */
export async function obtenerContextoSubidaLegal(
  supabase: Client,
  organizacionId: string
) {
  const paisId = await obtenerPaisOrganizacion(
    supabase,
    organizacionId
  );

  const expedienteId = await obtenerIdExpediente(
    supabase,
    organizacionId
  );

  return {
    paisId,
    expedienteId,
  };
}