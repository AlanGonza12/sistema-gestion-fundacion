import { createClient } from '@supabase/supabase-js';
import type { Database } from '@/types/database.types';

/**
 * ############################################################
 * #  ADVERTENCIA - LEER ANTES DE USAR                        #
 * ############################################################
 *
 * Este cliente usa SUPABASE_SERVICE_ROLE_KEY, que IGNORA
 * COMPLETAMENTE las politicas RLS. Con el, un Operador de Chile
 * podria leer y modificar datos de Argentina y Uruguay sin que
 * nada lo impida.
 *
 * REGLA DEL PROYECTO (RNF41):
 *
 *   PERMITIDO importar desde:
 *     - scripts/
 *     - supabase/functions/
 *
 *   PROHIBIDO importar desde:
 *     - src/pages/
 *     - src/actions/
 *     - src/modules/
 *     - src/components/
 *     - src/middleware.ts
 *
 * Si RLS te bloquea una consulta, la politica esta mal escrita:
 * ARREGLA LA POLITICA. No uses este cliente para saltarla.
 * Hacerlo destruye el aislamiento por pais sin que la aplicacion
 * muestre ningun sintoma visible.
 *
 * Todo uso de este archivo debe justificarse en la revision de codigo.
 */
export function createSupabaseAdminClient() {
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!key) {
    throw new Error('Falta SUPABASE_SERVICE_ROLE_KEY en el entorno.');
  }

  return createClient<Database>(process.env.PUBLIC_SUPABASE_URL!, key, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
}
