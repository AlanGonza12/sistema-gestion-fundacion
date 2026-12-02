import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '@/types/database.types';

/**
 * Solo comprueba un objeto existente usando la sesión y la política de 0036.
 * Firma, subida, confirmación y acceso auditado siguen en el contrato de Alan.
 */
export async function verificarArchivoRespaldo(supabase: SupabaseClient<Database>, ruta: string, esperado: { tamanoBytes: number; mimeType: string }) {
  const { data, error } = await supabase.storage.from('evidencias').info(ruta);
  if (error || !data || data.size !== esperado.tamanoBytes || data.contentType !== esperado.mimeType) {
    throw new Error('El archivo no está disponible o su carga no está completa. La Donación conserva sus datos y estado.');
  }
}
