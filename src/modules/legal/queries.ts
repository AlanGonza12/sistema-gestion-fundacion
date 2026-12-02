import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '@/types/database.types';

/**
 * Expediente legal — capa de lectura.
 *
 * REGLA DEL PROYECTO:
 * Estas funciones reciben siempre el cliente Supabase asociado a la
 * petición. Nunca crean un cliente propio ni utilizan service_role.
 *
 * De esta forma las políticas RLS siguen siendo la frontera real de
 * seguridad.
 */

type Client = SupabaseClient<Database>;

export type ExpedienteLegal =
  Database['public']['Tables']['expedientes_legales']['Row'];

export type DocumentoLegal =
  Database['public']['Tables']['documentos_legales']['Row'];

export interface ExpedienteLegalCompleto {
  expediente: ExpedienteLegal | null;
  documentos: DocumentoLegal[];
}

/**
 * Obtiene el expediente legal vigente de una Organización.
 *
 * Una Organización puede no tener todavía expediente configurado,
 * por eso utilizamos maybeSingle() en vez de single().
 */
export async function obtenerExpedienteLegal(
  supabase: Client,
  organizacionId: string
): Promise<ExpedienteLegal | null> {
  const { data, error } = await supabase
    .from('expedientes_legales')
    .select('*')
    .eq('organizacion_id', organizacionId)
    .maybeSingle();

  if (error) throw error;

  return data;
}

/**
 * Lista los documentos asociados a un expediente legal.
 *
 * El orden por tipo hace que la interfaz se mantenga estable:
 * identidad representante, identificación legal y estatutos.
 */
export async function listarDocumentosLegales(
  supabase: Client,
  expedienteId: string
): Promise<DocumentoLegal[]> {
  const { data, error } = await supabase
    .from('documentos_legales')
    .select('*')
    .eq('expediente_id', expedienteId)
    .order('tipo');

  if (error) throw error;

  return data ?? [];
}

/**
 * Obtiene un documento legal por su identificador.
 *
 * Se utilizará principalmente en operaciones relacionadas con
 * descarga y consulta.
 *
 * RLS decide si el usuario autenticado puede verlo.
 */
export async function obtenerDocumentoLegal(
  supabase: Client,
  documentoId: string
): Promise<DocumentoLegal | null> {
  const { data, error } = await supabase
    .from('documentos_legales')
    .select('*')
    .eq('id', documentoId)
    .maybeSingle();

  if (error) throw error;

  return data;
}

/**
 * Obtiene en una sola llamada de dominio toda la información que
 * necesita la pantalla del expediente legal.
 *
 * Si todavía no existe expediente:
 *
 *   expediente = null
 *   documentos = []
 *
 * La creación corresponde a mutations.ts, no a esta capa.
 */
export async function obtenerExpedienteLegalCompleto(
  supabase: Client,
  organizacionId: string
): Promise<ExpedienteLegalCompleto> {
  const expediente = await obtenerExpedienteLegal(
    supabase,
    organizacionId
  );

  if (!expediente) {
    return {
      expediente: null,
      documentos: [],
    };
  }

  const documentos = await listarDocumentosLegales(
    supabase,
    expediente.id
  );

  return {
    expediente,
    documentos,
  };
}