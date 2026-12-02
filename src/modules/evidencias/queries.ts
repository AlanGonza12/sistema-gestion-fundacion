import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '@/types/database.types';

/**
 * Consultas de evidencias (RF47, RF84 · HU18). PROPIEDAD: Pareja 2, S3-T10.
 *
 * Solo lectura de metadatos: la firma de URL vive en `storage.ts` (pareja 1)
 * y las escrituras en `mutations.ts` (pareja 3). RLS decide que filas llegan
 * (0034): el Invitado solo recibe las publicables y nunca el consentimiento.
 *
 * Se eligen columnas explicitas en vez de `*`: `ruta_storage` no viaja a la
 * interfaz, porque la ruta del objeto solo la necesita el servidor que firma.
 */

type Client = SupabaseClient<Database>;

export type OrigenEvidencia = Database['public']['Enums']['origen_evidencia'];

export type TipoArchivo = 'imagen' | 'video' | 'pdf' | 'otro';

export type EvidenciaResumen = {
  id: string;
  origenTipo: OrigenEvidencia;
  origenId: string;
  descripcion: string;
  nombreArchivo: string;
  tipoArchivo: TipoArchivo;
  tamanoBytes: number;
  publicable: boolean;
  version: number;
  creadoEn: string;
  /** Nombre de quien la subio (RF47); null cuando la cuenta no puede ver autores. */
  autor: string | null;
  /** Declaracion de consentimiento (RF83, RF98); null si no hay o la cuenta no la ve. */
  consentimiento: { incluyeMenores: boolean; declaradoEn: string } | null;
};

type FilaEvidencia = {
  id: string;
  origen_tipo: OrigenEvidencia;
  origen_id: string;
  descripcion: string;
  nombre_archivo: string;
  mime_type: string;
  tamano_bytes: number;
  publicable: boolean;
  version: number;
  creado_en: string;
  subida_por: string;
  consentimiento: { incluye_menores: boolean; creado_en: string } | { incluye_menores: boolean; creado_en: string }[] | null;
};

const COLUMNAS =
  'id, origen_tipo, origen_id, descripcion, nombre_archivo, mime_type, tamano_bytes, publicable, version, creado_en, subida_por, ' +
  'consentimiento:consentimientos(incluye_menores, creado_en)';

/** Clasifica por tipo MIME para elegir miniatura o previsualizacion. */
export function tipoArchivo(mime: string): TipoArchivo {
  if (mime.startsWith('image/')) return 'imagen';
  if (mime.startsWith('video/')) return 'video';
  if (mime === 'application/pdf') return 'pdf';
  return 'otro';
}

/**
 * Nombres de los autores. La politica de `perfiles` solo deja leer el propio
 * perfil; `nombres_personal()` (0037) entrega id y nombre del personal
 * interno y rechaza al Invitado, que no ve autores.
 */
async function nombresAutores(supabase: Client, ids: string[]): Promise<Map<string, string>> {
  if (ids.length === 0) return new Map();

  // La funcion es de 0037 y aun no figura en los tipos generados.
  const { data, error } = await (supabase as unknown as SupabaseClient).rpc('nombres_personal', {
    p_ids: [...new Set(ids)],
  });

  if (error) {
    if (error.code === '42501') return new Map();
    console.error('[evidencias] No se pudieron cargar los autores:', error);
    throw new Error('No se pudieron cargar las evidencias');
  }
  return new Map((data as { id: string; nombre: string }[]).map((p) => [p.id, p.nombre]));
}

function aResumen(fila: FilaEvidencia, autores: Map<string, string>): EvidenciaResumen {
  // Un 1:1 puede llegar como objeto o como arreglo segun como PostgREST
  // infiera la relacion.
  const consentimiento = Array.isArray(fila.consentimiento) ? (fila.consentimiento[0] ?? null) : fila.consentimiento;

  return {
    id: fila.id,
    origenTipo: fila.origen_tipo,
    origenId: fila.origen_id,
    descripcion: fila.descripcion,
    nombreArchivo: fila.nombre_archivo,
    tipoArchivo: tipoArchivo(fila.mime_type),
    tamanoBytes: fila.tamano_bytes,
    publicable: fila.publicable,
    version: fila.version,
    creadoEn: fila.creado_en,
    autor: autores.get(fila.subida_por) ?? null,
    consentimiento: consentimiento
      ? { incluyeMenores: consentimiento.incluye_menores, declaradoEn: consentimiento.creado_en }
      : null,
  };
}

/**
 * Evidencias de un registro de origen, de la mas reciente a la mas antigua
 * (RF47). Con `soloPublicables` filtra lo que puede salir del sistema (RF84).
 */
export async function listarEvidenciasPorOrigen(
  supabase: Client,
  origenTipo: OrigenEvidencia,
  origenId: string,
  opciones: { soloPublicables?: boolean } = {},
): Promise<EvidenciaResumen[]> {
  let consulta = supabase
    .from('evidencias')
    .select(COLUMNAS)
    .eq('origen_tipo', origenTipo)
    .eq('origen_id', origenId)
    .is('eliminado_en', null);

  if (opciones.soloPublicables) consulta = consulta.eq('publicable', true);

  // `id` desempata las subidas del mismo instante: el orden no debe variar entre cargas.
  const { data, error } = await consulta.order('creado_en', { ascending: false }).order('id');

  if (error) {
    console.error('[evidencias] No se pudieron listar las evidencias:', error);
    throw new Error('No se pudieron cargar las evidencias');
  }

  const filas = data as unknown as FilaEvidencia[];
  const autores = await nombresAutores(supabase, filas.map((f) => f.subida_por));
  return filas.map((fila) => aResumen(fila, autores));
}

/** Una evidencia, o null si no existe, fue eliminada o la cuenta no la ve. */
export async function obtenerEvidencia(supabase: Client, id: string): Promise<EvidenciaResumen | null> {
  const { data, error } = await supabase
    .from('evidencias')
    .select(COLUMNAS)
    .eq('id', id)
    .is('eliminado_en', null)
    .maybeSingle();

  if (error) {
    console.error('[evidencias] No se pudo cargar la evidencia:', error);
    throw new Error('No se pudo cargar la evidencia');
  }
  if (!data) return null;

  const fila = data as unknown as FilaEvidencia;
  const autores = await nombresAutores(supabase, [fila.subida_por]);
  return aResumen(fila, autores);
}

export type ContextoOrigen = {
  tipo: OrigenEvidencia;
  id: string;
  /** Texto para el encabezado y las migas: "Acción: Taller de cocina". */
  etiqueta: string;
  /** Pagina del registro de origen, para volver a ella. */
  href: string;
  paisId: string;
};

const NOMBRE_ORIGEN: Record<OrigenEvidencia, string> = {
  accion: 'Acción',
  acta: 'Acta',
  plan: 'Plan',
  donacion: 'Donación',
};

/**
 * Datos del registro de origen para presentar sus evidencias. Devuelve null
 * si no existe o la cuenta no lo ve (RLS). El pais lo da el propio origen,
 * igual que el trigger de 0034.
 */
export async function obtenerContextoOrigen(
  supabase: Client,
  tipo: OrigenEvidencia,
  id: string,
): Promise<ContextoOrigen | null> {
  const base = { tipo, id };

  if (tipo === 'accion') {
    const { data } = await supabase.from('acciones').select('nombre, plan_id, pais_id').eq('id', id).is('eliminado_en', null).maybeSingle();
    return data
      ? { ...base, etiqueta: `${NOMBRE_ORIGEN.accion}: ${data.nombre}`, href: `/app/planes/${data.plan_id}/acciones/${id}`, paisId: data.pais_id }
      : null;
  }
  if (tipo === 'acta') {
    const { data } = await supabase.from('actas').select('objetivo, fecha, pais_id').eq('id', id).is('eliminado_en', null).maybeSingle();
    return data
      ? { ...base, etiqueta: `${NOMBRE_ORIGEN.acta}: ${data.objetivo}`, href: `/app/actas/${id}`, paisId: data.pais_id }
      : null;
  }
  if (tipo === 'plan') {
    const { data } = await supabase.from('planes').select('nombre, pais_id').eq('id', id).is('eliminado_en', null).maybeSingle();
    return data ? { ...base, etiqueta: `${NOMBRE_ORIGEN.plan}: ${data.nombre}`, href: `/app/planes/${id}`, paisId: data.pais_id } : null;
  }
  const { data } = await supabase.from('donaciones').select('descripcion, pais_id').eq('id', id).is('eliminado_en', null).maybeSingle();
  return data
    ? { ...base, etiqueta: `${NOMBRE_ORIGEN.donacion}: ${data.descripcion}`, href: `/app/donaciones/${id}`, paisId: data.pais_id }
    : null;
}
