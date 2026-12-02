import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '@/types/database.types';

type Client = SupabaseClient<Database>;

/**
 * Obtiene el diagnóstico vigente de una Organización.
 * Devuelve null si aún no se ha registrado ninguno.
 */
export async function obtenerDiagnosticoActual(supabase: Client, organizacionId: string) {
  const { data, error } = await supabase
    .from('diagnosticos')
    .select('*, actualizado_por_perfil:perfiles!diagnosticos_actualizado_por_fkey(nombre)')
    .eq('organizacion_id', organizacionId)
    .is('eliminado_en', null)
    .maybeSingle();

  if (error) throw error;
  return data;
}

/**
 * Obtiene el historial de versiones de un diagnóstico.
 * RF76: cada actualización conserva la versión anterior con fecha y autor.
 */
export async function listarVersionesDiagnostico(supabase: Client, diagnosticoId: string) {
  const { data, error } = await supabase
    .from('diagnostico_versiones')
    .select('*, creado_por:perfiles!diagnostico_versiones_creado_por_fkey(id, nombre)')
    .eq('diagnostico_id', diagnosticoId)
    .order('creado_en', { ascending: false });

  if (error) throw error;
  return data;
}
