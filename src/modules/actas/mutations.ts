import type {
  SupabaseClient,
} from '@supabase/supabase-js';

import type {
  Database,
  Json,
} from '@/types/database.types';

import type {
  ActualizarActaInput,
  InsertarActaInput,
} from './schemas';

type Client =
  SupabaseClient<Database>;

/**
 * HU16 + HU17
 *
 * Crea el Acta, sus asistentes y sus Compromisos
 * mediante una única operación transaccional en PostgreSQL.
 */
export async function crearActa(
  supabase: Client,
  input: InsertarActaInput
) {
  const compromisos: Json =
    input.compromisos.map(
      (compromiso) => ({
        accion_id:
          compromiso.accion_id ??
          null,

        descripcion:
          compromiso.descripcion,

        responsable:
          compromiso.responsable,

        contacto:
          compromiso.contacto,

        fecha_limite:
          compromiso.fecha_limite,

        estado:
          compromiso.estado,
      })
    );

  const {
    data,
    error,
  } = await supabase
    .rpc(
      'crear_acta_completa',
      {
        p_plan_id:
          input.plan_id,

        p_accion_id:
          (input.accion_id ??
            null) as unknown as string,

        p_fecha:
          input.fecha,

        p_objetivo:
          input.objetivo,

        p_notas:
          (input.notas ??
            null) as unknown as string,

        p_asistentes_internos:
          input.asistentes_internos,

        p_asistentes_externos:
          input.asistentes_externos,

        p_compromisos:
          compromisos,
      }
    )
    .single();

  if (
    error ||
    !data
  ) {
    console.error(
      '[actas] Error al crear Acta completa:',
      error
    );

    throw new Error(
      error?.message ??
        'No se pudo crear el Acta'
    );
  }

  return {
    id:
      data.acta_id,

    pais_id:
      data.pais_id,
  };
}

/**
 * Edición básica de información del Acta.
 *
 * Para el Gate de Fase 2 el flujo crítico es la
 * creación transaccional del Acta completa.
 */
export async function actualizarActa(
  supabase: Client,
  input: Omit<
    ActualizarActaInput,
    | 'asistentes_internos'
    | 'asistentes_externos'
  >
) {
  const {
    id,
    ...datos
  } = input;

  const {
    data,
    error,
  } = await supabase
    .from('actas')
    .update(datos)
    .eq(
      'id',
      id
    )
    .select('id')
    .single();

  if (error) {
    console.error(
      '[actas] Error al actualizar Acta:',
      error
    );

    throw new Error(
      'No se pudo actualizar el Acta'
    );
  }

  return data;
}