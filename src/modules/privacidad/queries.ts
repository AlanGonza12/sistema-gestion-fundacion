import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '@/types/database.types';

type Client = SupabaseClient<Database>;

export async function listarSolicitudesPrivacidad(supabase: Client) {
  const { data, error } = await (supabase as unknown as SupabaseClient)
    .from('solicitudes_datos_personales')
    .select('id,tipo,solicitante,datos_afectados,detalle,estado,resolucion,pais_id,responsable_id,registrada_por,creado_en,actualizado_en,resuelto_en,version')
    .order('creado_en', { ascending: false });
  if (error) throw new Error('No se pudieron cargar las solicitudes de datos personales.');
  return data ?? [];
}
