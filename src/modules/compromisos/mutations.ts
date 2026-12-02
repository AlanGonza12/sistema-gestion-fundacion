import type {
  SupabaseClient,
} from '@supabase/supabase-js';

import type {
  Database,
} from '@/types/database.types';

import {
  actualizarConVersion,
} from '@/lib/concurrencia';

import type {
  ActualizarCompromisoInput,
  CambiarEstadoCompromisoInput,
  InsertarCompromisoInput,
} from './schemas';

type Client =
  SupabaseClient<Database>;

export async function crearCompromiso(
  supabase: Client,
  input: InsertarCompromisoInput
) {
  let paisId: string;

  if (input.acta_id) {
    const {
      data,
      error,
    } = await supabase
      .from('actas')
      .select('pais_id')
      .eq(
        'id',
        input.acta_id
      )
      .maybeSingle();

    if (
      error ||
      !data
    ) {
      throw new Error(
        'Acta no encontrada'
      );
    }

    paisId =
      data.pais_id;
  } else if (
    input.accion_id
  ) {
    const {
      data,
      error,
    } = await supabase
      .from('acciones')
      .select('pais_id')
      .eq(
        'id',
        input.accion_id
      )
      .maybeSingle();

    if (
      error ||
      !data
    ) {
      throw new Error(
        'Acción no encontrada'
      );
    }

    paisId =
      data.pais_id;
  } else {
    throw new Error(
      'Debe proveer acta_id o accion_id'
    );
  }

  const {
    data,
    error,
  } = await supabase
    .from('compromisos')
    .insert({
      ...input,

      pais_id:
        paisId,
    })
    .select(
      'id, version'
    )
    .single();

  if (error) {
    console.error(
      '[compromisos] Error al crear compromiso:',
      error
    );

    throw new Error(
      'No se pudo crear el compromiso'
    );
  }

  return data;
}

/**
 * Utilizado al crear una Acta con varios
 * compromisos en una misma operación lógica.
 */
export async function crearMultiplesCompromisos(
  supabase: Client,
  inputs: (
    InsertarCompromisoInput & {
      pais_id: string;
    }
  )[]
) {
  if (
    inputs.length === 0
  ) {
    return [];
  }

  const {
    data,
    error,
  } = await supabase
    .from('compromisos')
    .insert(inputs)
    .select(
      'id, version'
    );

  if (error) {
    console.error(
      '[compromisos] Error al crear múltiples compromisos:',
      error
    );

    throw new Error(
      'No se pudieron crear los compromisos'
    );
  }

  return data;
}

/**
 * HU17 · RNF22
 *
 * Actualización completa usando el mecanismo
 * compartido de concurrencia optimista.
 *
 * PostgreSQL incrementa `version` mediante trigger.
 * Por eso NO debe incrementarse manualmente aquí.
 */
export async function actualizarCompromiso(
  supabase: Client,
  input: ActualizarCompromisoInput
) {
  const {
    id,
    version,
    ...datos
  } = input;

  const nuevaVersion =
    await actualizarConVersion(
      supabase,
      'compromisos',
      id,
      version,
      datos
    );

  return {
    id,
    version:
      nuevaVersion,
  };
}

/**
 * RF44 · RNF22
 *
 * Cambia exclusivamente Pendiente ↔ Cumplido.
 */
export async function cambiarEstadoCompromiso(
  supabase: Client,
  input: CambiarEstadoCompromisoInput
) {
  const nuevaVersion =
    await actualizarConVersion(
      supabase,
      'compromisos',
      input.id,
      input.version,
      {
        estado:
          input.estado,
      }
    );

  return {
    id: input.id,

    estado:
      input.estado,

    version:
      nuevaVersion,
  };
}