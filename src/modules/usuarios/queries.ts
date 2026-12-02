import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '@/types/database.types';
import type { Usuario, UsuarioConPais } from './schemas';

type Client = SupabaseClient<Database>;

/**
 * Lectura de cuentas (RF03). RLS decide: cada cuenta ve la suya y el
 * Administrador ve todas. Se traen activas e inactivas porque desactivar
 * no borra (RNF26) y el Administrador necesita poder reactivar.
 */
export async function listarUsuarios(supabase: Client): Promise<UsuarioConPais[]> {
  const { data, error } = await supabase
    .from('perfiles')
    .select('*, pais:paises(nombre, codigo)')
    .order('rol')
    .order('nombre');

  if (error) {
    console.error('[usuarios] No se pudo listar:', error);
    throw new Error('No se pudo cargar la lista de usuarios');
  }

  return data;
}

export async function obtenerUsuario(supabase: Client, id: string): Promise<Usuario> {
  const { data, error } = await supabase.from('perfiles').select('*').eq('id', id).single();

  if (error) {
    console.error(`[usuarios] No se pudo obtener ${id}:`, error);
    throw new Error('No se encontró el usuario');
  }

  return data;
}
