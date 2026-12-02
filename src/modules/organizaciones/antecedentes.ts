import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '@/types/database.types';
import { prepararAccion, seleccionarAccion, type AccionConsulta, type AccionResumen } from '@/modules/acciones/queries';
import type { ActaRow } from '@/modules/actas/queries';
import type { CompromisoRow } from '@/modules/compromisos/queries';

/**
 * Antecedentes de una Organizacion a traves de sus Planes (RF19, RF21).
 *
 * Acciones y Actas cuelgan de un Plan; los Compromisos, de un Acta o de una
 * Accion (RF45). Desde la ficha se consultan todos juntos, sin entrar plan
 * por plan. RLS decide que filas ve cada cuenta: el Invitado recibe las
 * Acciones, pero ni Actas ni Compromisos (0029).
 */

type Client = SupabaseClient<Database>;

/** Ids de los Planes vigentes de la Organizacion. */
async function idsPlanes(supabase: Client, organizacionId: string): Promise<string[]> {
  const { data, error } = await supabase
    .from('planes')
    .select('id')
    .eq('organizacion_id', organizacionId)
    .is('eliminado_en', null);

  if (error) {
    console.error('[organizaciones] No se pudieron cargar los Planes:', error);
    throw new Error('No se pudieron cargar los antecedentes de la Organización');
  }
  return data.map((plan) => plan.id);
}

/** Acciones de todos los Planes, por fecha de termino (RF37, RF80). */
export async function listarAccionesDeOrganizacion(
  supabase: Client,
  organizacionId: string,
): Promise<AccionResumen[]> {
  const planes = await idsPlanes(supabase, organizacionId);
  if (planes.length === 0) return [];

  const { data, error } = await supabase
    .from('acciones')
    .select(seleccionarAccion)
    .in('plan_id', planes)
    .is('eliminado_en', null)
    .order('fecha_termino', { ascending: true });

  if (error) {
    console.error('[organizaciones] No se pudieron cargar las Acciones:', error);
    throw new Error('No se pudieron cargar las Acciones de la Organización');
  }
  return (data as unknown as AccionConsulta[]).map((accion) => prepararAccion(accion));
}

/** Historial de Actas de la Organizacion, de la mas reciente a la mas antigua (RF42). */
export async function listarActasDeOrganizacion(supabase: Client, organizacionId: string): Promise<ActaRow[]> {
  const planes = await idsPlanes(supabase, organizacionId);
  if (planes.length === 0) return [];

  const { data, error } = await supabase
    .from('actas')
    .select('*')
    .in('plan_id', planes)
    .is('eliminado_en', null)
    .order('fecha', { ascending: false })
    .order('creado_en', { ascending: false });

  if (error) {
    console.error('[organizaciones] No se pudieron cargar las Actas:', error);
    throw new Error('No se pudieron cargar las Actas de la Organización');
  }
  return data;
}

/**
 * Compromisos que nacen de un Acta o de una Accion de la Organizacion
 * (RF43, RF45), por fecha limite.
 */
export async function listarCompromisosDeOrganizacion(
  supabase: Client,
  organizacionId: string,
): Promise<CompromisoRow[]> {
  const planes = await idsPlanes(supabase, organizacionId);
  if (planes.length === 0) return [];

  const [actas, acciones] = await Promise.all([
    supabase.from('actas').select('id').in('plan_id', planes),
    supabase.from('acciones').select('id').in('plan_id', planes),
  ]);
  if (actas.error || acciones.error) {
    console.error('[organizaciones] No se pudieron cargar los origenes de Compromisos:', actas.error ?? acciones.error);
    throw new Error('No se pudieron cargar los Compromisos de la Organización');
  }

  const origenes = [
    actas.data.length > 0 ? `acta_id.in.(${actas.data.map((a) => a.id).join(',')})` : null,
    acciones.data.length > 0 ? `accion_id.in.(${acciones.data.map((a) => a.id).join(',')})` : null,
  ].filter((filtro): filtro is string => filtro !== null);
  if (origenes.length === 0) return [];

  const { data, error } = await supabase
    .from('compromisos')
    .select('*')
    .or(origenes.join(','))
    .is('eliminado_en', null)
    .order('fecha_limite', { ascending: true });

  if (error) {
    console.error('[organizaciones] No se pudieron cargar los Compromisos:', error);
    throw new Error('No se pudieron cargar los Compromisos de la Organización');
  }
  return data;
}
