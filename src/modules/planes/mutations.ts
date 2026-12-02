import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '@/types/database.types';
import type { CrearPlanInput } from './schemas';
import type { CambiarProgramaPlanInput } from './schemas';
import { actualizarConVersion } from '@/lib/concurrencia';
import { puedeEscribirPais } from '@/modules/auth/permisos';

type Client = SupabaseClient<Database>;

/** RF103: nunca retira referencias implícitamente; el trigger comprueba la relación al guardar. */
export async function cambiarProgramaPlan(supabase: Client, input: CambiarProgramaPlanInput): Promise<number> {
  const { data: plan, error } = await supabase.from('planes').select('id,pais_id')
    .eq('id', input.id).is('eliminado_en', null).maybeSingle();
  if (error || !plan) throw new Error('El Plan no existe o ya no está disponible.');
  if (!await puedeEscribirPais(supabase, plan.pais_id)) throw new Error('No tiene permiso para modificar este Plan.');
  const { data: programa, error: errorPrograma } = await supabase.from('programas').select('id,estado')
    .eq('id', input.programaId).is('eliminado_en', null).maybeSingle();
  if (errorPrograma || programa?.estado !== 'activo') throw new Error('Selecciona un Programa activo.');
  try {
    return await actualizarConVersion(supabase, 'planes', input.id, input.version, { programa_id: input.programaId });
  } catch (error) {
    const codigo = (error as { code?: string })?.code;
    if (codigo === '23514') throw new Error('El Plan conserva Acciones con líneas incompatibles. Quita esas referencias explícitamente antes de cambiar el Programa.');
    if (codigo === '42501') throw new Error('No tiene permiso para modificar este Plan.');
    if (error instanceof Error) throw error;
    throw new Error('No se pudo cambiar el Programa del Plan.');
  }
}

/** Crea el Plan sin exigir Acciones en el mismo momento (RF34-RF35). */
export async function crearPlan(supabase: Client, input: CrearPlanInput): Promise<string> {
  const [organizacionResp, programaResp, responsableResp] = await Promise.all([
    supabase
      .from('organizaciones')
      .select('id,pais_id,estado')
      .eq('id', input.organizacionId)
      .is('eliminado_en', null)
      .maybeSingle(),
    supabase
      .from('programas')
      .select('id,estado')
      .eq('id', input.programaId)
      .is('eliminado_en', null)
      .maybeSingle(),
    supabase
      .from('perfiles')
      .select('id,pais_id,rol,activo')
      .eq('id', input.responsableId)
      .maybeSingle(),
  ]);

  const organizacion = organizacionResp.data;
  if (organizacionResp.error || !organizacion || organizacion.estado !== 'activa') {
    throw new Error('La Organización no existe o no está activa');
  }
  if (programaResp.error || programaResp.data?.estado !== 'activo') {
    throw new Error('Solo se pueden crear Planes con Programas activos');
  }
  const responsable = responsableResp.data;
  if (
    responsableResp.error ||
    !responsable?.activo ||
    responsable.rol !== 'coordinador' ||
    responsable.pais_id !== organizacion.pais_id
  ) {
    throw new Error('El responsable debe ser un Coordinador activo del país de la Organización');
  }

  const { data, error } = await supabase
    .from('planes')
    .insert({
      organizacion_id: input.organizacionId,
      programa_id: input.programaId,
      pais_id: organizacion.pais_id,
      nombre: input.nombre,
      situacion: input.situacion,
      objetivo_general: input.objetivoGeneral,
      objetivos_especificos: input.objetivosEspecificos,
      resultado_esperado: input.resultadoEsperado,
      responsable_id: input.responsableId,
      fecha_inicio: input.fechaInicio,
      fecha_termino: input.fechaTermino,
    })
    .select('id')
    .single();

  if (error) {
    console.error('[planes] No se pudo crear:', error);
    throw new Error(error.code === '42501' ? 'No tiene permiso para crear Planes en este país' : 'No se pudo crear el Plan');
  }
  return data.id;
}
