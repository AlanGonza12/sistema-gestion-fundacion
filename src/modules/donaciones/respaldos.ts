import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '@/types/database.types';
import { z } from 'zod';
import { asociarRespaldoSchema, type AsociarRespaldoInput } from './schemas';
import { verificarArchivoRespaldo } from './storage';

/**
 * Punto de integración con Alan: se asocia una evidencia privada ya confirmada.
 * No se firman URLs ni se insertan evidencias anticipadamente desde Donaciones.
 * Una carga fallida no llega a esta operación y no actualiza la Donación.
 */
export async function asociarRespaldo(supabase: SupabaseClient<Database>, input: AsociarRespaldoInput, usuarioId: string) {
  const valor = asociarRespaldoSchema.parse(input);
  const { data: donacion, error: errorDonacion } = await supabase.from('donaciones')
    .select('id, pais_id, organizacion_id').eq('id', valor.donacionId).is('eliminado_en', null).maybeSingle();
  if (errorDonacion || !donacion) throw new Error('La Donación no existe o no tienes acceso a ella.');
  const { data: evidencia, error: errorEvidencia } = await supabase.from('evidencias')
    .select('ruta_storage, tamano_bytes, mime_type').eq('id', valor.evidenciaId).eq('origen_tipo', 'donacion')
    .eq('origen_id', valor.donacionId).eq('publicable', false).is('eliminado_en', null).maybeSingle();
  if (errorEvidencia || !evidencia) throw new Error('El archivo debe ser una evidencia privada de esta Donación, con carga confirmada.');
  const prefijo = `${donacion.pais_id}/${donacion.organizacion_id}/evidencias/`;
  const archivo = evidencia.ruta_storage.slice(prefijo.length);
  const [uuid, extension, extra] = archivo.split('.');
  if (!evidencia.ruta_storage.startsWith(prefijo) || !z.uuid().safeParse(uuid).success || !/^[a-z0-9]+$/i.test(extension ?? '') || extra !== undefined) {
    throw new Error('El archivo no cumple el contrato de Storage del país y Organización receptora.');
  }
  await verificarArchivoRespaldo(supabase, evidencia.ruta_storage, { tamanoBytes: evidencia.tamano_bytes, mimeType: evidencia.mime_type });
  const { data, error } = await supabase.from('donacion_respaldos').insert({
    donacion_id: valor.donacionId, tipo_respaldo: valor.tipoRespaldo,
    ruta_storage: evidencia.ruta_storage, subido_por: usuarioId,
  }).select('id').single();
  if (error) throw new Error(error.code === '42501' ? 'No tienes permiso para adjuntar respaldos en este país.' : 'No se pudo asociar el respaldo. Intenta nuevamente.');
  return { id: data.id };
}
