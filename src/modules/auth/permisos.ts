import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '@/types/database.types';

type Client = SupabaseClient<Database>;

/**
 * Permiso de escritura por pais, para decidir que ofrece la interfaz (RF18).
 *
 * ADVERTENCIA: esto NO es la frontera de seguridad. La frontera son las
 * politicas RLS, que invocan la misma funcion puede_escribir_pais() (RNF38).
 * Aqui solo se evita mostrar un boton de edicion que el servidor va a
 * rechazar, que es lo que verifica el Gate 1 con un Coordinador de Chile
 * consultando Argentina.
 *
 * Se consulta a la base de datos en vez de replicar la regla en TypeScript:
 * la cobertura temporal vence a las 23:59 de la hora local del pais (RF07), y
 * una segunda implementacion de ese corte terminaria desfasada de RLS.
 */
export async function puedeEscribirPais(supabase: Client, paisId: string): Promise<boolean> {
  const { data, error } = await supabase.rpc('puede_escribir_pais', { p_pais_id: paisId });

  // Ante un error se oculta la edicion: mostrarla de mas solo lleva a un
  // rechazo del servidor, ocultarla de mas no expone nada.
  if (error) {
    console.error('[permisos] No se pudo resolver la escritura del pais:', error);
    return false;
  }

  return data === true;
}

/**
 * Paises, de entre los recibidos, en que el usuario puede escribir.
 *
 * Para listados con filas de varios paises (Administrador sin pais elegido):
 * una consulta por pais distinto, no una por fila. Son tres paises como
 * maximo (RF04).
 */
export async function paisesConEscritura(
  supabase: Client,
  paisIds: readonly string[]
): Promise<Set<string>> {
  const distintos = [...new Set(paisIds)];
  const permisos = await Promise.all(distintos.map((id) => puedeEscribirPais(supabase, id)));
  return new Set(distintos.filter((_, i) => permisos[i]));
}
