import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '@/types/database.types';

type Client = SupabaseClient<Database>;
type ProgramaRow = Database['public']['Tables']['programas']['Row'];
type LineaRow = Database['public']['Tables']['lineas_accion']['Row'];

export type ProgramaConLineas = ProgramaRow & { lineas: LineaRow[] };

export async function listarProgramas(supabase: Client): Promise<ProgramaConLineas[]> {
  const { data, error } = await supabase
    .from('programas')
    .select('*, lineas_accion(*)')
    .is('eliminado_en', null)
    .order('nombre');

  if (error) throw new Error('No se pudieron cargar los Programas');

  return data.map(({ lineas_accion, ...programa }) => ({
    ...programa,
    lineas: lineas_accion
      .filter((linea) => linea.eliminado_en === null)
      .sort((a, b) => a.orden - b.orden || a.nombre.localeCompare(b.nombre)),
  }));
}

export async function obtenerPrograma(
  supabase: Client,
  id: string
): Promise<ProgramaConLineas | null> {
  const { data, error } = await supabase
    .from('programas')
    .select('*, lineas_accion(*)')
    .eq('id', id)
    .is('eliminado_en', null)
    .maybeSingle();

  if (error) throw new Error('No se pudo cargar el Programa');
  if (!data) return null;

  const { lineas_accion, ...programa } = data;
  return {
    ...programa,
    lineas: lineas_accion
      .filter((linea) => linea.eliminado_en === null)
      .sort((a, b) => a.orden - b.orden || a.nombre.localeCompare(b.nombre)),
  };
}

export function programaDisponibleParaPlan(programa: Pick<ProgramaRow, 'estado' | 'eliminado_en'>) {
  return programa.estado === 'activo' && programa.eliminado_en === null;
}
