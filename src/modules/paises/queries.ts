import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '@/types/database.types';
import type { Pais } from './schemas';

type Client = SupabaseClient<Database>;

/**
 * Lectura de paises (RF04). RLS decide que ve cada cuenta: toda cuenta
 * autenticada ve todos, incluidos los desactivados, porque el
 * Administrador los gestiona desde la plataforma.
 */
export async function listarPaises(supabase: Client): Promise<Pais[]> {
  const { data, error } = await supabase.from('paises').select('*').order('nombre');

  if (error) {
    console.error('[paises] No se pudo listar:', error);
    throw new Error('No se pudo cargar la lista de países');
  }

  return data;
}

/** Solo los activos: para selectores de formularios (alta de Coordinador, coberturas). */
export async function listarPaisesActivos(supabase: Client): Promise<Pais[]> {
  const { data, error } = await supabase
    .from('paises')
    .select('*')
    .eq('activo', true)
    .order('nombre');

  if (error) {
    console.error('[paises] No se pudo listar los activos:', error);
    throw new Error('No se pudo cargar la lista de países');
  }

  return data;
}

export async function obtenerPais(supabase: Client, id: string): Promise<Pais> {
  const { data, error } = await supabase.from('paises').select('*').eq('id', id).single();

  if (error) {
    console.error(`[paises] No se pudo obtener ${id}:`, error);
    throw new Error('No se encontró el país');
  }

  return data;
}
