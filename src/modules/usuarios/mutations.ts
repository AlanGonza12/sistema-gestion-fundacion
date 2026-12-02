import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '@/types/database.types';
import { ROLES } from '@/lib/constants';
import type {
  AltaCoordinadorInput,
  CambiarEstadoUsuarioInput,
  ModificarCoordinadorInput,
  Usuario,
} from './schemas';

/**
 * Escritura de cuentas (RF03, RF68).
 *
 * Crear una cuenta toca auth.users, y eso exigiria service_role, que esta
 * prohibida en src/. Por eso el alta la hace la funcion SECURITY DEFINER
 * `crear_coordinador` (migracion 0019): la aplicacion la invoca con la
 * sesion del Administrador y la base decide si puede. Modificar y
 * desactivar son escrituras normales sobre `perfiles` bajo RLS (0012); la
 * base tambien impide dejar el sistema sin Administrador (0018).
 */

type Client = SupabaseClient<Database>;

const MENSAJES_DB: Record<string, string> = {
  '42501': 'Solo el Administrador puede gestionar cuentas',
  '23505': 'Ya existe una cuenta con ese correo',
  '23503': 'El país indicado no existe o está desactivado',
  '23514': 'No se puede desactivar la última cuenta de Administrador',
};

function traducirError(error: { code?: string; message?: string }, porDefecto: string): Error {
  const mensaje = (error.code && MENSAJES_DB[error.code]) ?? porDefecto;
  return new Error(mensaje);
}

export async function crearCoordinador(
  supabase: Client,
  input: AltaCoordinadorInput
): Promise<{ id: string }> {
  const { data, error } = await supabase.rpc('crear_coordinador', {
    p_correo: input.correo,
    p_nombre: input.nombre,
    p_pais_id: input.paisId,
    p_password: input.password,
  });

  if (error) {
    console.error('[usuarios] No se pudo crear el Coordinador:', error);
    throw traducirError(error, 'No se pudo crear la cuenta');
  }

  return { id: data };
}

/**
 * Solo se editan Coordinadores desde aqui. La cuenta de Administrador se
 * gestiona por procedimiento (acta de entrega), no desde el listado.
 */
export async function modificarCoordinador(
  supabase: Client,
  input: ModificarCoordinadorInput
): Promise<Usuario> {
  const { data, error } = await supabase
    .from('perfiles')
    .update({ nombre: input.nombre, pais_id: input.paisId, actualizado_en: new Date().toISOString() })
    .eq('id', input.id)
    .eq('rol', ROLES.COORDINADOR)
    .select('*')
    .maybeSingle();

  if (error) {
    console.error('[usuarios] No se pudo modificar:', error);
    throw traducirError(error, 'No se pudo modificar la cuenta');
  }

  if (!data) throw new Error('La cuenta no existe o no es de un Coordinador');

  return data;
}

/** Desactivar, nunca borrar (RF03, RNF26). Reactivar usa la misma via. */
export async function cambiarEstadoUsuario(
  supabase: Client,
  input: CambiarEstadoUsuarioInput
): Promise<Usuario> {
  const { data, error } = await supabase
    .from('perfiles')
    .update({ activo: input.activo, actualizado_en: new Date().toISOString() })
    .eq('id', input.id)
    .select('*')
    .maybeSingle();

  if (error) {
    console.error('[usuarios] No se pudo cambiar el estado:', error);
    throw traducirError(error, 'No se pudo cambiar el estado de la cuenta');
  }

  if (!data) throw new Error('La cuenta no existe');

  return data;
}
