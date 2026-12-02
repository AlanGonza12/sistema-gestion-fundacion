import type { PostgrestError, SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '@/types/database.types';
import type { DiagnosticoInput } from './schemas';
import { obtenerDiagnosticoActual } from './queries';
import { obtenerFichaOrganizacion } from '../organizaciones/queries';

type Client = SupabaseClient<Database>;

function errorLegible(error: PostgrestError, accion: string): Error {
  console.error(`[diagnosticos] No se pudo ${accion}:`, error);
  if (error.code === '42501') return new Error('No tiene permiso para modificar diagnósticos de este país.');
  return new Error(`No se pudo ${accion} el diagnóstico.`);
}

/**
 * Guarda o actualiza el diagnóstico de la Organización.
 * Si ya existe, guarda la versión anterior en diagnostico_versiones (RF76).
 */
export async function guardarDiagnostico(supabase: Client, input: DiagnosticoInput, usuarioId: string) {
  // 1. Obtener diagnóstico actual para ver si es insert o update
  const diagnosticoActual = await obtenerDiagnosticoActual(supabase, input.organizacionId);
  
  const cambios = {
    organizacion_id: input.organizacionId,
    mision: input.mision ?? null,
    vision: input.vision ?? null,
    espacio_fisico: input.espacioFisico,
    infraestructura: input.infraestructura ?? null,
    espacios_disponibles: input.espaciosDisponibles ?? null,
    recursos_existentes: input.recursosExistentes ?? null,
    danos_detectados: input.danosDetectados ?? null,
    necesidades_prioritarias: input.necesidadesPrioritarias ?? null,
    observaciones: input.observaciones ?? null,
    raciones: input.raciones ?? null,
    periodicidad: input.periodicidad ?? null,
    actualizado_por: usuarioId,
  };

  if (!diagnosticoActual) {
    // Es la primera vez que se crea. Necesitamos el pais_id de la organización.
    const org = await obtenerFichaOrganizacion(supabase, input.organizacionId);
    if (!org) throw new Error('Organización no encontrada.');

    const { error } = await supabase
      .from('diagnosticos')
      .insert({
        ...cambios,
        pais_id: org.pais_id,
      });

    if (error) throw errorLegible(error, 'crear');
  } else {
    // RF76: la version anterior la guarda el trigger de 0033 en la misma
    // transaccion, y tambien fija actualizado_en con la hora de la base.
    const { data, error } = await supabase
      .from('diagnosticos')
      .update(cambios)
      .eq('id', diagnosticoActual.id)
      .select('id');

    if (error) throw errorLegible(error, 'actualizar');
    // Un UPDATE que RLS bloquea afecta 0 filas sin error (RNF38).
    if (!data || data.length === 0) {
      throw new Error('No tiene permiso para modificar diagnósticos de este país.');
    }
  }
}
