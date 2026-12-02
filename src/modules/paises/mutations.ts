import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '@/types/database.types';
import type { AltaPaisInput, CambiarEstadoPaisInput, ModificarPaisInput, Pais } from './schemas';

/**
 * Escritura de paises (RF04). Solo el Administrador escribe; lo decide la
 * politica RLS de 0012, no este archivo. La auditoria (RF64) la generan
 * los triggers de PostgreSQL, no se escribe desde aqui.
 */

type Client = SupabaseClient<Database>;

export async function crearPais(supabase: Client, input: AltaPaisInput): Promise<Pais> {
  const { data, error } = await supabase
    .from('paises')
    .insert({
      nombre: input.nombre,
      codigo: input.codigo,
      codigo_telefonico: input.codigoTelefonico,
      zona_horaria: input.zonaHoraria,
    })
    .select('*')
    .single();

  if (error) {
    console.error('[paises] No se pudo crear:', error);
    if (error.code === '23505') throw new Error('Ya existe un país con ese código ISO');
    if (error.code === '42501') throw new Error('Solo el Administrador puede registrar países');
    throw new Error('No se pudo registrar el país');
  }

  return data;
}

export async function modificarPais(supabase: Client, input: ModificarPaisInput): Promise<Pais> {
  const { data, error } = await supabase
    .from('paises')
    .update({
      nombre: input.nombre,
      codigo_telefonico: input.codigoTelefonico,
      zona_horaria: input.zonaHoraria,
    })
    .eq('id', input.id)
    .select('*')
    .single();

  if (error) {
    console.error('[paises] No se pudo modificar:', error);
    if (error.code === '42501') throw new Error('Solo el Administrador puede modificar países');
    throw new Error('No se pudo modificar el país');
  }

  return data;
}

/** Activar o desactivar (RNF26): un pais con organizaciones nunca se borra. */
export async function cambiarEstadoPais(
  supabase: Client,
  input: CambiarEstadoPaisInput
): Promise<Pais> {
  const { data, error } = await supabase
    .from('paises')
    .update({ activo: input.activo })
    .eq('id', input.id)
    .select('*')
    .single();

  if (error) {
    console.error('[paises] No se pudo cambiar el estado:', error);
    throw new Error('No se pudo cambiar el estado del país');
  }

  return data;
}
