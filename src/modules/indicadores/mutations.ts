import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '@/types/database.types';
import { INDICADORES, UNIDADES_INDICADOR } from '@/lib/constants';
import type {
  ActualizarResultadoIndicadorInput,
  AsociarIndicadorInput,
  QuitarIndicadorInput,
} from './schemas';

type Client = SupabaseClient<Database>;

function errorIndicador(error: unknown): Error {
  const code = typeof error === 'object' && error !== null && 'code' in error ? error.code : undefined;
  if (code === '42501') return new Error('No tienes permiso para modificar Indicadores de este país.');
  if (code === '23505') return new Error('El Indicador ya está asociado a esta Acción.');
  if (code === '23514') return new Error('La meta o el resultado no cumplen las reglas requeridas.');
  if (error instanceof Error) return error;
  return new Error('No se pudo guardar el Indicador.');
}

function validarCatalogo(indicadorId: string) {
  if (!(Object.values(INDICADORES) as string[]).includes(indicadorId)) {
    throw new Error('El Indicador no pertenece al catálogo institucional.');
  }
}

export async function asociarIndicador(supabase: Client, input: AsociarIndicadorInput) {
  validarCatalogo(input.indicadorId);
  const { data: catalogo, error: errorCatalogo } = await supabase.from('indicadores')
    .select('id,unidad').eq('id', input.indicadorId).maybeSingle();
  if (errorCatalogo || !catalogo || catalogo.unidad !== UNIDADES_INDICADOR[input.indicadorId]) {
    throw new Error('El Indicador no está disponible en el catálogo institucional.');
  }
  const { data, error } = await supabase.from('accion_indicador').insert({
    accion_id: input.accionId,
    indicador_id: input.indicadorId,
    meta: input.meta,
  }).select('accion_id,indicador_id').single();
  if (error || !data) throw errorIndicador(error);
  return data;
}

export async function actualizarResultadoIndicador(supabase: Client, input: ActualizarResultadoIndicadorInput) {
  validarCatalogo(input.indicadorId);
  const { data, error } = await supabase.from('accion_indicador').update({
    resultado: input.resultado,
    resultado_en: input.resultado === null ? null : new Date().toISOString(),
  }).eq('accion_id', input.accionId).eq('indicador_id', input.indicadorId)
    .select('accion_id,indicador_id,resultado,resultado_en').single();
  if (error || !data) throw errorIndicador(error);
  return data;
}

export async function quitarIndicador(supabase: Client, input: QuitarIndicadorInput) {
  validarCatalogo(input.indicadorId);
  const { error } = await supabase.from('accion_indicador')
    .delete().eq('accion_id', input.accionId).eq('indicador_id', input.indicadorId);
  if (error) throw errorIndicador(error);
  return { ok: true };
}

