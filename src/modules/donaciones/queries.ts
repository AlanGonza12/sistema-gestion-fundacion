import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '@/types/database.types';
import { filtrosDonacionesSchema, type FiltrosDonaciones } from './schemas';

type Client = SupabaseClient<Database>;
export type Donacion = Database['public']['Tables']['donaciones']['Row'] & {
  organizacion: { nombre: string } | null;
  programa: { nombre: string } | null;
};
export const DONACIONES_POR_PAGINA = 20;
export type OpcionOrganizacion = { id: string; nombre: string; pais_id: string };
export type OpcionPrograma = { id: string; nombre: string };
const COLUMNAS = 'id, organizacion_id, programa_id, pais_id, fecha, donante, tipo_donante, origen, tipo, descripcion, cantidad, unidad, valor_estimado, moneda, metodo_valorizacion, estado, registrada_por, creado_en, actualizado_en, eliminado_en, version, organizacion:organizaciones(nombre), programa:programas(nombre)' as const;

/** Lecturas con el cliente de sesión: RLS protege identidad y territorio. */
export async function listarDonaciones(supabase: Client, filtros: FiltrosDonaciones = {}) {
  const f = filtrosDonacionesSchema.parse(filtros);
  let consulta = supabase.from('donaciones').select(COLUMNAS, { count: 'exact' }).is('eliminado_en', null);
  if (f.paisId) consulta = consulta.eq('pais_id', f.paisId);
  if (f.programaId) consulta = consulta.eq('programa_id', f.programaId);
  if (f.organizacionId) consulta = consulta.eq('organizacion_id', f.organizacionId);
  if (f.estado) consulta = consulta.eq('estado', f.estado);
  if (f.tipo) consulta = consulta.eq('tipo', f.tipo);
  // Búsqueda literal; no se construye una expresión .or() desde la URL.
  if (f.q) consulta = consulta.ilike('donante', `%${f.q.replace(/[\\%_]/g, '\\$&')}%`);
  const inicio = (f.pagina - 1) * DONACIONES_POR_PAGINA;
  const { data, error, count } = await consulta.order('fecha', { ascending: false }).order('id').range(inicio, inicio + DONACIONES_POR_PAGINA - 1);
  if (error) throw new Error('No se pudieron cargar las Donaciones. Intenta nuevamente.');
  return { donaciones: (data ?? []) as Donacion[], total: count ?? 0, pagina: f.pagina };
}

export async function obtenerDonacion(supabase: Client, id: string): Promise<Donacion | null> {
  const { data, error } = await supabase.from('donaciones').select(COLUMNAS).eq('id', id).is('eliminado_en', null).maybeSingle();
  if (error) throw new Error('No se pudo cargar la Donación. Intenta nuevamente.');
  return data as Donacion | null;
}

/** Catálogo global de Programas; no requiere una asociación Organización–Programa. */
export async function opcionesDonacion(supabase: Client, paisId?: string | null) {
  let orgs = supabase.from('organizaciones').select('id, nombre, pais_id').eq('estado', 'activa').is('eliminado_en', null);
  if (paisId) orgs = orgs.eq('pais_id', paisId);
  const [organizaciones, programas] = await Promise.all([
    orgs.order('nombre'),
    supabase.from('programas').select('id, nombre').eq('estado', 'activo').is('eliminado_en', null).order('nombre'),
  ]);
  if (organizaciones.error || programas.error) throw new Error('No se pudieron cargar las opciones del formulario. Intenta nuevamente.');
  return {
    organizaciones: (organizaciones.data ?? []) as OpcionOrganizacion[],
    programas: (programas.data ?? []) as OpcionPrograma[],
  };
}

/** La ruta de Storage no se devuelve a los componentes ni se convierte en URL pública. */
export async function listarRespaldos(supabase: Client, donacionId: string) {
  const { data, error } = await supabase.from('donacion_respaldos')
    .select('id, donacion_id, tipo_respaldo, subido_por, creado_en')
    .eq('donacion_id', donacionId).order('creado_en', { ascending: false }).order('id');
  if (error) throw new Error('No se pudieron cargar los respaldos. Intenta nuevamente.');
  return data ?? [];
}

/** Evidencias privadas del origen, disponibles para asociar una vez confirmada su carga. */
export async function listarEvidenciasParaRespaldo(supabase: Client, donacionId: string) {
  const { data, error } = await supabase.from('evidencias')
    .select('id, nombre_archivo, descripcion').eq('origen_tipo', 'donacion').eq('origen_id', donacionId)
    .eq('publicable', false).is('eliminado_en', null).order('creado_en', { ascending: false }).order('id');
  if (error) throw new Error('No se pudieron cargar los archivos disponibles. Intenta nuevamente.');
  return data ?? [];
}
