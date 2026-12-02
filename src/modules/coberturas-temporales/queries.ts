import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '@/types/database.types';
import type { CoberturaConDetalle, CoberturaTemporal } from './schemas';

type Client = SupabaseClient<Database>;

const SELECT_DETALLE = '*, coordinador:perfiles!cobertura_temporal_coordinador_id_fkey(nombre, correo), pais:paises(nombre, codigo)';

/**
 * Lectura de coberturas (RF06). RLS decide: el Coordinador ve las suyas y
 * el Administrador todas. Se traen tambien caducadas y revocadas porque
 * son el historial de quien cubrio a quien (RF66).
 */
export async function listarCoberturas(supabase: Client): Promise<CoberturaConDetalle[]> {
  const { data, error } = await supabase
    .from('cobertura_temporal')
    .select(SELECT_DETALLE)
    .order('hasta', { ascending: false });

  if (error) {
    console.error('[coberturas] No se pudo listar:', error);
    throw new Error('No se pudo cargar la lista de coberturas temporales');
  }

  return data;
}

export async function obtenerCobertura(supabase: Client, id: string): Promise<CoberturaTemporal> {
  const { data, error } = await supabase
    .from('cobertura_temporal')
    .select('*')
    .eq('id', id)
    .single();

  if (error) {
    console.error(`[coberturas] No se pudo obtener ${id}:`, error);
    throw new Error('No se encontró la cobertura temporal');
  }

  return data;
}
