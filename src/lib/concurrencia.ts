import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '@/types/database.types';

/**
 * Control de concurrencia optimista (RNF22).
 *
 * Tres coordinadores sobre la misma informacion hacen probable que dos editen
 * a la vez. La migracion 0028 hace que `version` suba sola en cada UPDATE de
 * estas tablas; aqui el cliente guarda condicionado a la version que leyo, de
 * modo que el segundo en guardar recibe una advertencia en lugar de pisar el
 * cambio del primero.
 */
export type TablaVersionada =
  | 'organizaciones'
  | 'planes'
  | 'acciones'
  | 'compromisos'
  | 'donaciones'
  | 'evidencias'
  | 'solicitudes_datos_personales';

/** El registro cambio desde que el usuario lo leyo. La interfaz debe advertir, no reintentar a ciegas. */
export class ConflictoEdicionError extends Error {
  constructor(readonly versionActual: number) {
    super('Otra persona modifico este registro mientras lo editabas. Recarga para ver los cambios.');
    this.name = 'ConflictoEdicionError';
  }
}

/**
 * Actualiza una fila solo si sigue en `versionLeida`. Devuelve la version nueva.
 *
 * Un UPDATE bloqueado por RLS tambien afecta 0 filas sin dar error, igual que
 * uno con version vieja. Se distingue releyendo la fila: si su version cambio,
 * es un conflicto; si no, la causa es el permiso o que el registro ya no existe.
 */
export async function actualizarConVersion(
  supabase: SupabaseClient<Database>,
  tabla: TablaVersionada,
  id: string,
  versionLeida: number,
  cambios: Record<string, unknown>,
): Promise<number> {
  // `from()` recibe un nombre de tabla dinamico, que el cliente tipado no admite.
  const cliente = supabase as unknown as SupabaseClient;

  const { data, error } = await cliente
    .from(tabla)
    .update(cambios)
    .eq('id', id)
    .eq('version', versionLeida)
    .select('version');

  if (error) throw error;
  if (data && data.length > 0) return data[0].version as number;

  const { data: actual, error: errorLectura } = await cliente
    .from(tabla)
    .select('version')
    .eq('id', id)
    .maybeSingle();

  if (errorLectura) throw errorLectura;
  if (actual && actual.version !== versionLeida) {
    throw new ConflictoEdicionError(actual.version as number);
  }
  throw new Error('No tiene permiso para modificar este registro o ya no existe.');
}
