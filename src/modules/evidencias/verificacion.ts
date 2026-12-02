import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '@/types/database.types';

/**
 * Verificacion de integridad del objeto subido, desde el navegador (RNF21).
 *
 * La sesion vive en cookies httpOnly, asi que el cliente de Supabase del
 * navegador es anonimo: consultar `info` del objeto desde aqui siempre
 * respondia «no encontrado» y ninguna carga se completaba. La verificacion
 * la hace el servidor con la sesion del usuario (`verificarIntegridad` de
 * storage.ts), a traves de /api/storage/sign. Se conserva la firma para que
 * upload.ts no cambie.
 */
export async function verificarIntegridad(
  _supabase: SupabaseClient<Database>,
  ruta: string,
  tamanoEsperado: number,
): Promise<boolean> {
  const respuesta = await fetch('/api/storage/sign', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    credentials: 'same-origin',
    body: JSON.stringify({ operacion: 'verificar', ruta, tamano: tamanoEsperado }),
  });

  if (!respuesta.ok) {
    const detalle = await respuesta.text().catch(() => '');
    throw new Error(detalle || 'No fue posible verificar el objeto almacenado.');
  }
  return true;
}
