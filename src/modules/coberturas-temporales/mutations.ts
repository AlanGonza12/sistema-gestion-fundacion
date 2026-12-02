import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '@/types/database.types';
import { calcularEstadoCobertura, coberturaModificable, fechaLocal } from './estado';
import type {
  CoberturaTemporal,
  ExtenderCoberturaInput,
  OtorgarCoberturaInput,
  RevocarCoberturaInput,
} from './schemas';

/**
 * Escritura de coberturas (RF06, RF08, RF66, RF67).
 *
 * Solo el Administrador otorga, extiende o revoca; lo decide la politica
 * RLS de 0012. Nada se borra: extender registra un termino nuevo y guarda
 * el anterior, revocar marca la fecha. Ambas operaciones quedan en la
 * auditoria por el trigger de 0017 (RF66), no desde aqui.
 */

type Client = SupabaseClient<Database>;

const MENSAJES_DB: Record<string, string> = {
  '42501': 'Solo el Administrador puede gestionar coberturas temporales',
  '23514': 'El nuevo término debe ser posterior al actual',
  '23505': 'Ese Coordinador ya tiene una cobertura vigente sobre ese país en esas fechas',
  '23503': 'El Coordinador o el país indicados no existen',
};

function traducirError(error: { code?: string }, porDefecto: string): Error {
  return new Error((error.code && MENSAJES_DB[error.code]) ?? porDefecto);
}

export async function otorgarCobertura(
  supabase: Client,
  input: OtorgarCoberturaInput,
  otorgadaPor: string
): Promise<CoberturaTemporal> {
  const { data: coordinador, error: errorCoordinador } = await supabase
    .from('perfiles')
    .select('id, rol, pais_id, activo')
    .eq('id', input.coordinadorId)
    .eq('rol', 'coordinador')
    .maybeSingle();

  if (errorCoordinador || !coordinador?.activo) {
    throw new Error('Debe seleccionar un Coordinador activo');
  }
  if (coordinador.pais_id === input.paisId) {
    throw new Error('El país adicional debe ser distinto del país principal');
  }

  const { data: pais, error: errorPais } = await supabase
    .from('paises')
    .select('id')
    .eq('id', input.paisId)
    .eq('activo', true)
    .maybeSingle();
  if (errorPais || !pais) throw new Error('Debe seleccionar un país activo');

  const { data, error } = await supabase
    .from('cobertura_temporal')
    .insert({
      coordinador_id: input.coordinadorId,
      pais_id: input.paisId,
      motivo: input.motivo,
      desde: input.desde,
      hasta: input.hasta,
      otorgada_por: otorgadaPor,
    })
    .select('*')
    .single();

  if (error) {
    console.error('[coberturas] No se pudo otorgar:', error);
    throw traducirError(error, 'No se pudo otorgar la cobertura temporal');
  }

  return data;
}

/**
 * Extension (RF66): el termino vigente pasa a `hasta_anterior` para que
 * quede el rastro. Solo sobre una cobertura que aun rige.
 */
export async function extenderCobertura(
  supabase: Client,
  input: ExtenderCoberturaInput
): Promise<CoberturaTemporal> {
  const { cobertura: actual, hoy } = await cargarCobertura(supabase, input.id);
  validarExtension(actual, input.hasta, hoy);

  const { data, error } = await supabase
    .from('cobertura_temporal')
    .update({ hasta_anterior: actual.hasta, hasta: input.hasta })
    .eq('id', input.id)
    .eq('hasta', actual.hasta)
    .is('revocada_en', null)
    .select('*')
    .single();

  if (error) {
    console.error('[coberturas] No se pudo extender:', error);
    throw traducirError(error, 'No se pudo extender la cobertura temporal');
  }

  return data;
}

/** Revocacion anticipada (RF66): desde ese instante el Coordinador deja de escribir. */
export async function revocarCobertura(
  supabase: Client,
  input: RevocarCoberturaInput
): Promise<CoberturaTemporal> {
  const { cobertura, hoy } = await cargarCobertura(supabase, input.id);
  if (!coberturaModificable(cobertura, hoy)) {
    throw new Error('La cobertura ya caducó o fue revocada; otorgue una nueva');
  }

  const { data, error } = await supabase
    .from('cobertura_temporal')
    .update({ revocada_en: new Date().toISOString() })
    .eq('id', input.id)
    .is('revocada_en', null)
    .select('*')
    .single();

  if (error) {
    console.error('[coberturas] No se pudo revocar:', error);
    throw traducirError(error, 'No se pudo revocar la cobertura temporal');
  }

  return data;
}

/**
 * Carga la cobertura y verifica que aun rija. «Hoy» se mide en la fecha
 * local del pais cubierto, igual que lo hace la base (RF07).
 */
async function cargarCobertura(supabase: Client, id: string) {
  const { data, error } = await supabase
    .from('cobertura_temporal')
    .select('*, pais:paises(zona_horaria)')
    .eq('id', id)
    .maybeSingle();

  if (error || !data) throw new Error('No se encontró la cobertura temporal');

  return {
    cobertura: data,
    hoy: fechaLocal(data.pais?.zona_horaria ?? 'UTC'),
  };
}

export function validarExtension(
  cobertura: CoberturaTemporal,
  nuevoHasta: string,
  hoy: string
): void {
  const estado = calcularEstadoCobertura(cobertura, hoy);
  if (estado !== 'vigente' && estado !== 'extendida') {
    throw new Error('Solo se puede extender una cobertura vigente');
  }
  if (nuevoHasta <= cobertura.hasta) {
    throw new Error('El nuevo término debe ser posterior al actual');
  }
}
