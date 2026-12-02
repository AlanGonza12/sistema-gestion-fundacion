import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '@/types/database.types';
import { ESTADOS_ORGANIZACION } from '@/lib/constants';

/**
 * MODULO DE EJEMPLO - capa de LECTURA.
 *
 * Regla del proyecto: estas funciones reciben siempre el cliente Supabase de
 * la petición (Astro.locals.supabase). Nunca crean su propio cliente y nunca
 * usan service_role: así RLS aplica el aislamiento por país y no hay que
 * repetir filtros de seguridad en cada consulta.
 */

type Client = SupabaseClient<Database>;

/**
 * Organizaciones activas del contexto del usuario.
 *
 * RF26 y HU10:
 * Las históricas no aparecen aquí ni cuentan en el Dashboard.
 */
export async function listarOrganizaciones(
  supabase: Client,
  filtros?: { paisId?: string | null; q?: string; programaId?: string }
) {
  let query = supabase
    .from('organizaciones')
    .select('id, nombre, tipo, region, comuna, pais_id, estado')
    .eq('estado', ESTADOS_ORGANIZACION.ACTIVA)
    .is('eliminado_en', null)
    .order('nombre');

  // La lectura es multipais (RF05c): el filtro por pais es el pais
  // consultado en el selector, no una restriccion de seguridad.
  if (filtros?.paisId) query = query.eq('pais_id', filtros.paisId);

  if (filtros?.q) query = query.ilike('nombre_normalizado', `%${escaparLike(normalizar(filtros.q))}%`);

  if (filtros?.programaId) {
    const { data: planes, error } = await supabase
      .from('planes')
      .select('organizacion_id')
      .eq('programa_id', filtros.programaId)
      .is('eliminado_en', null);
    if (error) throw error;

    if (planes.length === 0) return [];

    const organizacionesIds = Array.from(new Set(planes.map((a) => a.organizacion_id)));
    query = query.in('id', organizacionesIds);
  }

  const { data, error } = await query;

  if (error) throw error;
  return data;
}

export type OrganizacionResumen = Awaited<ReturnType<typeof listarOrganizaciones>>[number];

/**
 * Organizaciones historicas (RF26, HU10), del pais consultado; con paisId
 * nulo, las de todos los paises. Se consultan en solo lectura: el trigger de
 * 0026 solo admite reactivarlas.
 */
export async function listarOrganizacionesHistoricas(
  supabase: Client,
  filtros?: { paisId?: string | null }
) {
  let query = supabase
    .from('organizaciones')
    .select(
      'id, nombre, tipo, region, comuna, pais_id, estado, archivada_en'
    )
    .eq('estado', ESTADOS_ORGANIZACION.HISTORICA)
    .order('nombre');

  if (filtros?.paisId) {
    query = query.eq('pais_id', filtros.paisId);
  }

  const { data, error } = await query;

  if (error) throw error;

  return data;
}


/**
 * Búsqueda por nombre (RF20).
 *
 * Insensible a mayúsculas y acentos.
 */
export async function buscarOrganizacionesPorNombre(
  supabase: Client,
  texto: string
) {
  const { data, error } = await supabase
    .from('organizaciones')
    .select(
      'id, nombre, tipo, region, comuna, pais_id, estado'
    )
    .ilike(
      'nombre_normalizado',
      `%${normalizar(texto)}%`
    )
    .order('nombre');

  if (error) throw error;

  return data;
}


/**
 * Obtiene una organización por ID.
 */
export async function obtenerOrganizacion(
  supabase: Client,
  id: string
) {
  const { data, error } = await supabase
    .from('organizaciones')
    .select('*')
    .eq('id', id)
    .single();

  if (error) throw error;

  return data;
}


/**
 * Ficha de una Organizacion (RF21, RF22). Devuelve null si no existe o si fue
 * eliminada, para que la pagina responda 404 en vez de 500.
 */
export async function obtenerFichaOrganizacion(supabase: Client, id: string) {
  const { data, error } = await supabase
    .from('organizaciones')
    .select('*, pais:paises!organizaciones_pais_id_fkey(id, nombre)')
    .eq('id', id)
    .is('eliminado_en', null)
    .maybeSingle();

  if (error) throw error;
  return data;
}

/**
 * Escapa los comodines de LIKE: sin esto, buscar "50%" o "a_b" filtra por
 * patrones en vez de por el texto escrito.
 */
function escaparLike(texto: string): string {
  return texto.replace(/[\\%_]/g, (c) => `\\${c}`);
}

/**
 * Misma normalización que PostgreSQL (unaccent).
 */
function normalizar(texto: string): string {
  return texto
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

export type ConteosOrganizaciones = {
  activas: number;
  historicas: number;
  total: number;
};

/**
 * Conteo tipado de organizaciones activas e históricas por país (RF17, RF26).
 *
 * Separa activas de históricas según los estados definidos.
 * Si paisId es nulo o indefinido, cuenta sobre el universo que RLS permite ver.
 * Si no hay datos, devuelve conteos en 0 sin arrojar error.
 * Si la consulta a la base de datos falla, propaga el error sin ocultarlo.
 */
export async function contarOrganizacionesPorPais(
  supabase: Client,
  paisId?: string | null
): Promise<ConteosOrganizaciones> {
  let queryActivas = supabase
    .from('organizaciones')
    .select('id', { count: 'exact', head: true })
    .eq('estado', ESTADOS_ORGANIZACION.ACTIVA)
    .is('eliminado_en', null);

  let queryHistoricas = supabase
    .from('organizaciones')
    .select('id', { count: 'exact', head: true })
    .eq('estado', ESTADOS_ORGANIZACION.HISTORICA)
    .is('eliminado_en', null);

  if (paisId) {
    queryActivas = queryActivas.eq('pais_id', paisId);
    queryHistoricas = queryHistoricas.eq('pais_id', paisId);
  }

  const [{ count: activas, error: errorActivas }, { count: historicas, error: errorHistoricas }] =
    await Promise.all([queryActivas, queryHistoricas]);

  if (errorActivas) throw errorActivas;
  if (errorHistoricas) throw errorHistoricas;

  const totalActivas = activas ?? 0;
  const totalHistoricas = historicas ?? 0;

  return {
    activas: totalActivas,
    historicas: totalHistoricas,
    total: totalActivas + totalHistoricas,
  };
}