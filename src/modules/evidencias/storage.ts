import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '@/types/database.types';
import { firmarDocumentoPrivado } from '@/lib/storage-privado';

type Client = SupabaseClient<Database>;
type OrigenEvidencia = Database['public']['Enums']['origen_evidencia'];

export async function resolverUbicacion(supabase: Client, origenTipo: OrigenEvidencia, origenId: string) {
  let pais_id: string | undefined;
  let organizacion_id: string | undefined;

  if (origenTipo === 'plan') {
    const { data, error } = await supabase.from('planes').select('pais_id, organizacion_id').eq('id', origenId).single();
    if (error) throw new Error('No autorizado');
    pais_id = data.pais_id;
    organizacion_id = data.organizacion_id;
  } else if (origenTipo === 'accion') {
    const { data, error } = await supabase.from('acciones').select('planes(pais_id, organizacion_id)').eq('id', origenId).single();
    if (error) throw new Error('No autorizado');
    const plan = Array.isArray(data.planes) ? data.planes[0] : data.planes;
    if (plan) {
      pais_id = plan.pais_id;
      organizacion_id = plan.organizacion_id;
    }
  } else if (origenTipo === 'acta') {
    const { data, error } = await supabase.from('actas').select('planes(pais_id, organizacion_id)').eq('id', origenId).single();
    if (error) throw new Error('No autorizado');
    const plan = Array.isArray(data.planes) ? data.planes[0] : data.planes;
    if (plan) {
      pais_id = plan.pais_id;
      organizacion_id = plan.organizacion_id;
    }
  } else if (origenTipo === 'donacion') {
    const { data, error } = await supabase.from('donaciones').select('pais_id, organizacion_id').eq('id', origenId).single();
    if (error) throw new Error('No autorizado');
    pais_id = data.pais_id;
    organizacion_id = data.organizacion_id;
  } else {
    throw new Error('Origen desconocido');
  }

  if (!pais_id || !organizacion_id) {
    throw new Error('No autorizado');
  }

  return { pais_id, organizacion_id };
}

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const ALLOWED_EXTS = ['jpg', 'jpeg', 'png', 'webp', 'pdf', 'mp4', 'mov', 'webm'];

export async function firmarSubida(
  supabase: Client,
  params: { origenTipo: OrigenEvidencia; origenId: string; uuid: string; extension: string }
) {
  if (!UUID_REGEX.test(params.uuid)) {
    throw new Error('UUID inválido');
  }
  
  const ext = params.extension.toLowerCase();
  if (!ALLOWED_EXTS.includes(ext)) {
    throw new Error('Extensión no admitida');
  }

  const ubicacion = await resolverUbicacion(supabase, params.origenTipo, params.origenId);
  const ruta = `${ubicacion.pais_id}/${ubicacion.organizacion_id}/evidencias/${params.uuid}.${ext}`;

  const { data, error } = await supabase.storage.from('evidencias').createSignedUploadUrl(ruta);
  if (error) {
    throw new Error('No se pudo firmar la carga: ' + error.message);
  }

  return { ruta, signedUrl: data.signedUrl, token: data.token };
}

/**
 * Firma la descarga de una evidencia por cinco minutos (RNF39).
 *
 * La ruta se obtiene de `preparar_acceso_evidencia()` (0043), que comprueba
 * el permiso y registra el acceso en la auditoria (RF97) en la misma
 * llamada: no hay forma de firmar sin dejar el registro. Antes se insertaba
 * en `auditoria` desde aqui, pero esa tabla solo la escribe la base y RLS
 * descartaba el registro sin error.
 */
export async function firmarDescarga(supabase: Client, evidenciaId: string) {
  return firmarDocumentoPrivado(supabase, 'evidencia', evidenciaId);
}

export async function verificarIntegridad(supabase: Client, ruta: string, tamanoEsperado: number) {
  const { data, error } = await supabase.storage.from('evidencias').info(ruta);
  if (error) {
    throw new Error('No se pudo verificar el objeto en Storage: ' + error.message);
  }

  // data usually contains size metadata. Adjust based on supabase-js response.
  // The structure is roughly { metadata: { size: number, mimetype: string }, ... }
  // or { size: number, ... }
  // We'll check both just in case.
  const size = data.size ?? data.metadata?.size;
  
  if (size === undefined) {
    throw new Error('Objeto inexistente o sin metadatos');
  }

  if (size !== tamanoEsperado) {
    // Es un objeto truncado o corrupto, lo borramos
    await limpiarSubidaFallida(supabase, ruta);
    throw new Error('Objeto incompleto (tamaño no coincide)');
  }

  return true;
}

export async function limpiarSubidaFallida(supabase: Client, ruta: string) {
  // Limpia el objeto si quedo trunco
  await supabase.storage.from('evidencias').remove([ruta]);
}
