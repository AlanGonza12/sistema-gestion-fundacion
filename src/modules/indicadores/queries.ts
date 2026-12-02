import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '@/types/database.types';

type Client = SupabaseClient<Database>;

export type Indicador = Database['public']['Tables']['indicadores']['Row'];
export type IndicadorAsignado = Database['public']['Tables']['accion_indicador']['Row'] & {
  indicador: Indicador;
};

export async function listarCatalogo(supabase: Client): Promise<Indicador[]> {
  const { data, error } = await supabase.from('indicadores').select('id,nombre,unidad').order('id');
  if (error) throw new Error('No se pudo cargar el catálogo de Indicadores.');
  return data;
}

export async function listarIndicadoresDeAccion(supabase: Client, accionId: string): Promise<IndicadorAsignado[]> {
  const { data, error } = await supabase.from('accion_indicador')
    .select('accion_id,indicador_id,meta,resultado,resultado_en,indicador:indicadores(id,nombre,unidad)')
    .eq('accion_id', accionId)
    .order('indicador_id');
  if (error) throw new Error('No se pudieron cargar los Indicadores de la Acción.');
  return (data ?? []) as unknown as IndicadorAsignado[];
}


/** Meta y resultado de un indicador en una Accion del pais consultado. */
export type MetaIndicadorPais = { indicador_id: string; meta: number; resultado: number | null };

/**
 * Metas y resultados de las Acciones vigentes de un pais (RF50, RF51).
 * Agregada por la Pareja 2 (S3-T10) para la vista de indicadores; solo lee.
 */
export async function listarMetasPorPais(supabase: Client, paisId: string): Promise<MetaIndicadorPais[]> {
  const limite = 1000;
  const metas: MetaIndicadorPais[] = [];

  // La API limita cada respuesta a 1000 filas. La clave compuesta da un orden estable.
  for (let desde = 0; ; desde += limite) {
    const { data, error } = await supabase
      .from('accion_indicador')
      .select('indicador_id, meta, resultado, accion:acciones!inner(pais_id, eliminado_en)')
      .eq('accion.pais_id', paisId)
      .is('accion.eliminado_en', null)
      .order('accion_id')
      .order('indicador_id')
      .range(desde, desde + limite - 1);
    if (error) throw new Error('No se pudieron cargar las metas de los Indicadores.');
    const pagina = data ?? [];
    metas.push(...pagina.map(({ indicador_id, meta, resultado }) => ({ indicador_id, meta, resultado })));
    if (pagina.length < limite) return metas;
  }
}
