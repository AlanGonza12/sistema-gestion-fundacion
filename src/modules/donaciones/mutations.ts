import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '@/types/database.types';
import { actualizarConVersion, ConflictoEdicionError } from '@/lib/concurrencia';
import { actualizarDonacionSchema, donacionSchema, type ActualizarDonacionInput, type DonacionInput } from './schemas';

type Client = SupabaseClient<Database>;

function errorDonacion(error: unknown): Error {
  if (error instanceof ConflictoEdicionError) return error;
  const code = typeof error === 'object' && error !== null && 'code' in error ? error.code : undefined;
  if (code === '42501') return new Error('No tienes permiso para modificar Donaciones de este país.');
  if (code === '23503') return new Error('La Organización o el Programa seleccionado ya no existe.');
  if (code === '23514' || code === '22P02') return new Error('Los datos de la Donación no cumplen las reglas requeridas.');
  if (code === '40001' || code === '40P01') return new Error('La información cambió durante el guardado. Recarga antes de volver a guardar.');
  if (error instanceof Error) return error;
  return new Error('No se pudo guardar la Donación. Intenta nuevamente.');
}

function campos(input: DonacionInput) {
  return {
    organizacion_id: input.organizacionId, programa_id: input.programaId, fecha: input.fecha,
    donante: input.donante, tipo_donante: input.tipoDonante, origen: input.origen,
    tipo: input.tipo, descripcion: input.descripcion, cantidad: input.cantidad, unidad: input.unidad,
    valor_estimado: input.valorEstimado, moneda: input.moneda, metodo_valorizacion: input.metodoValorizacion,
    estado: input.estado,
  };
}

async function validarPrograma(supabase: Client, programaId: string | null) {
  if (!programaId) return;
  const { data, error } = await supabase.from('programas').select('id').eq('id', programaId)
    .eq('estado', 'activo').is('eliminado_en', null).maybeSingle();
  if (error || !data) throw new Error('El Programa seleccionado no está disponible.');
}

/** País y autor proceden del servidor; la auditoría la escribe el trigger de 0017. */
export async function crearDonacion(supabase: Client, input: DonacionInput, usuarioId: string) {
  const valor = donacionSchema.parse(input);
  const { data: org, error: errorOrg } = await supabase.from('organizaciones').select('id, pais_id')
    .eq('id', valor.organizacionId).eq('estado', 'activa').is('eliminado_en', null).maybeSingle();
  if (errorOrg || !org) throw new Error('La Organización receptora no está disponible.');
  await validarPrograma(supabase, valor.programaId);
  const { data, error } = await supabase.from('donaciones').insert({ ...campos(valor), pais_id: org.pais_id, registrada_por: usuarioId }).select('id').single();
  if (error) throw errorDonacion(error);
  return { id: data.id };
}

export async function actualizarDonacion(supabase: Client, input: ActualizarDonacionInput) {
  const valor = actualizarDonacionSchema.parse(input);
  const { data: actual, error } = await supabase.from('donaciones').select('id, version, organizacion_id, programa_id')
    .eq('id', valor.id).is('eliminado_en', null).maybeSingle();
  if (error) throw errorDonacion(error);
  if (!actual) throw new Error('La Donación no existe o no tienes acceso a ella.');
  if (actual.version !== valor.version) throw new ConflictoEdicionError(actual.version);
  let paisDestino: string | undefined;
  if (actual.organizacion_id !== valor.organizacionId) {
    // No se reubican binarios ni se cambian los antecedentes de un respaldo.
    const [respaldos, evidencias] = await Promise.all([
      supabase.from('donacion_respaldos').select('id').eq('donacion_id', valor.id).limit(1),
      supabase.from('evidencias').select('id').eq('origen_tipo', 'donacion').eq('origen_id', valor.id).limit(1),
    ]);
    if (respaldos.error || evidencias.error) throw new Error('No se pudo comprobar el contexto de los respaldos. Intenta nuevamente.');
    if (respaldos.data?.length || evidencias.data?.length) throw new Error('La Donación ya tiene archivos asociados. Cambiar su Organización requiere reubicar los archivos con el servicio de Storage.');
    const { data: org, error: errorOrg } = await supabase.from('organizaciones').select('pais_id')
      .eq('id', valor.organizacionId).eq('estado', 'activa').is('eliminado_en', null).maybeSingle();
    if (errorOrg || !org) throw new Error('La Organización receptora no está disponible.');
    paisDestino = org.pais_id;
  }
  // Mantener un Programa histórico cerrado no equivale a asignarlo de nuevo.
  if (actual.programa_id !== valor.programaId) await validarPrograma(supabase, valor.programaId);
  try {
    const version = await actualizarConVersion(supabase, 'donaciones', valor.id, valor.version, {
      ...campos(valor), ...(paisDestino ? { pais_id: paisDestino } : {}),
    });
    return { id: valor.id, version };
  } catch (error) {
    throw errorDonacion(error);
  }
}
