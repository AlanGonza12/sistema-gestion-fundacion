import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '@/types/database.types';
import type {
  ActualizarEvidenciaInput,
  CrearEvidenciaInput,
  DeclararConsentimientoInput,
} from './schemas';
import { actualizarConVersion, ConflictoEdicionError } from '@/lib/concurrencia';

type Client = SupabaseClient<Database>;

type Origen = {
  paisId: string;
  organizacionId: string;
};

function errorEvidencia(error: unknown): Error {
  const code = typeof error === 'object' && error !== null && 'code' in error ? error.code : undefined;
  if (code === '42501') return new Error('No tienes permiso para modificar esta Evidencia.');
  if (code === '23505') return new Error('El archivo ya está asociado a otra Evidencia.');
  if (code === '23514') return new Error('Los datos de la Evidencia no cumplen las reglas requeridas.');
  if (code === '40001' || code === '40P01') return new Error('La Evidencia cambió durante el guardado. Recarga antes de volver a guardar.');
  if (error instanceof ConflictoEdicionError) return error;
  if (error instanceof Error) return error;
  return new Error('No se pudo guardar la Evidencia.');
}

async function resolverOrigen(supabase: Client, tipo: CrearEvidenciaInput['origenTipo'], id: string): Promise<Origen> {
  const cliente = supabase as unknown as SupabaseClient;
  const [pais, organizacion] = await Promise.all([
    cliente.rpc('pais_de_origen_evidencia', { p_tipo: tipo, p_id: id }),
    cliente.rpc('organizacion_de_origen_evidencia', { p_tipo: tipo, p_id: id }),
  ]);
  if (pais.error || organizacion.error || !pais.data || !organizacion.data) {
    throw new Error('El origen de la Evidencia no existe o no está disponible.');
  }
  return { paisId: pais.data as string, organizacionId: organizacion.data as string };
}

function validarRuta(ruta: string, origen: Origen) {
  const partes = ruta.split('/');
  if (partes[0] !== origen.paisId || partes[1] !== origen.organizacionId || partes[2] !== 'evidencias' || partes.length !== 4) {
    throw new Error('La ruta del archivo no corresponde al origen de la Evidencia.');
  }
}

async function confirmarArchivo(supabase: Client, ruta: string, mime: string, tamano: number) {
  const { data, error } = await supabase.storage.from('evidencias').info(ruta);
  if (error || !data) throw new Error('El archivo todavía no está confirmado en Storage.');
  const metadata = (data.metadata ?? {}) as Record<string, unknown>;
  const tamanoStorage = Number(metadata.size ?? (data as unknown as { size?: number }).size);
  const storageData = data as unknown as { mimetype?: string; contentType?: string };
  const mimeStorage = String(metadata.mimetype ?? metadata.contentType ?? storageData.mimetype ?? storageData.contentType ?? '');
  if (!Number.isFinite(tamanoStorage) || tamanoStorage !== tamano) {
    throw new Error('El tamaño del archivo no coincide con Storage.');
  }
  if (mimeStorage && mimeStorage !== mime) throw new Error('El tipo de archivo no coincide con Storage.');
}

export async function crearEvidencia(supabase: Client, input: CrearEvidenciaInput) {
  const origen = await resolverOrigen(supabase, input.origenTipo, input.origenId);
  validarRuta(input.rutaStorage, origen);
  await confirmarArchivo(supabase, input.rutaStorage, input.mimeType, input.tamanoBytes);

  const { data, error } = await (supabase as unknown as SupabaseClient).rpc('crear_evidencia_con_consentimiento', {
    p_id: crypto.randomUUID(),
    p_pais_id: origen.paisId,
    p_origen_tipo: input.origenTipo,
    p_origen_id: input.origenId,
    p_descripcion: input.descripcion,
    p_nombre_archivo: input.nombreArchivo,
    p_ruta_storage: input.rutaStorage,
    p_mime_type: input.mimeType,
    p_tamano_bytes: input.tamanoBytes,
    p_publicable: input.publicable,
    p_incluye_personas: input.incluyePersonas,
    p_declaracion: input.declaracionConsentimiento,
    p_incluye_menores: input.incluyeMenores,
  });
  if (error || !data) throw errorEvidencia(error);
  return { id: data as string };
}

export async function declararConsentimiento(supabase: Client, input: DeclararConsentimientoInput, usuarioId: string) {
  const { data: evidencia, error: evidenciaError } = await supabase
    .from('evidencias')
    .select('id,publicable')
    .eq('id', input.evidenciaId)
    .is('eliminado_en', null)
    .maybeSingle();
  if (evidenciaError || !evidencia) throw new Error('La Evidencia no existe o no está disponible.');

  const { data, error } = await supabase.from('consentimientos').insert({
    evidencia_id: input.evidenciaId,
    declaracion: input.declaracion,
    incluye_menores: input.incluyeMenores,
    declarado_por: usuarioId,
  }).select('id').single();
  if (error || !data) throw errorEvidencia(error);
  return { id: data.id };
}

export async function actualizarEvidencia(supabase: Client, input: ActualizarEvidenciaInput) {
  if (input.publicable) {
    const { data: consentimiento, error } = await supabase.from('consentimientos')
      .select('id').eq('evidencia_id', input.id).maybeSingle();
    if (error || !consentimiento) throw new Error('No se puede publicar una Evidencia sin consentimiento.');
  }
  try {
    const version = await actualizarConVersion(
      supabase,
      'evidencias',
      input.id,
      input.version,
      { descripcion: input.descripcion, publicable: input.publicable },
    );
    return { id: input.id, version };
  } catch (error) {
    throw errorEvidencia(error);
  }
}

export async function archivarEvidencia(supabase: Client, id: string) {
  const { data, error } = await supabase.from('evidencias')
    .update({ eliminado_en: new Date().toISOString(), publicable: false })
    .eq('id', id)
    .is('eliminado_en', null)
    .select('id')
    .single();
  if (error || !data) throw errorEvidencia(error);
  return { id: data.id };
}

