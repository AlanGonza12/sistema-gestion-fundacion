import type {
  SupabaseClient,
} from '@supabase/supabase-js';

import type {
  Database,
} from '@/types/database.types';

type Client =
  SupabaseClient<Database>;

export type CompromisoRow =
  Database['public']['Tables']['compromisos']['Row'];

export type OrigenActaCompromiso = {
  id: string;
  objetivo: string;
  fecha: string;
  plan_id: string;
};

export type OrigenAccionCompromiso = {
  id: string;
  nombre: string;
  plan_id: string;
};

export type CompromisoDetalle = {
  compromiso:
    CompromisoRow;

  acta:
    OrigenActaCompromiso | null;

  accion:
    OrigenAccionCompromiso | null;
};

/**
 * Compromisos asociados a un Acta.
 */
export async function listarCompromisosPorActa(
  supabase: Client,
  actaId: string
): Promise<CompromisoRow[]> {
  const {
    data,
    error,
  } = await supabase
    .from('compromisos')
    .select('*')
    .eq(
      'acta_id',
      actaId
    )
    .is(
      'eliminado_en',
      null
    )
    .order(
      'fecha_limite',
      {
        ascending: true,
      }
    );

  if (error) {
    console.error(
      '[compromisos] Error al listar por Acta:',
      error
    );

    throw new Error(
      'No se pudieron cargar los Compromisos'
    );
  }

  return data;
}

/**
 * Compromisos asociados directamente a una Acción.
 */
export async function listarCompromisosPorAccion(
  supabase: Client,
  accionId: string
): Promise<CompromisoRow[]> {
  const {
    data,
    error,
  } = await supabase
    .from('compromisos')
    .select('*')
    .eq(
      'accion_id',
      accionId
    )
    .is(
      'eliminado_en',
      null
    )
    .order(
      'fecha_limite',
      {
        ascending: true,
      }
    );

  if (error) {
    console.error(
      '[compromisos] Error al listar por Acción:',
      error
    );

    throw new Error(
      'No se pudieron cargar los Compromisos'
    );
  }

  return data;
}

/**
 * HU17 · RF43-RF45 · RF82
 *
 * Lista todos los Compromisos visibles para la cuenta.
 * RLS decide qué registros puede consultar.
 */
export async function listarCompromisos(
  supabase: Client
): Promise<CompromisoRow[]> {
  const {
    data,
    error,
  } = await supabase
    .from('compromisos')
    .select('*')
    .is(
      'eliminado_en',
      null
    )
    .order(
      'fecha_limite',
      {
        ascending: true,
      }
    )
    .order(
      'creado_en',
      {
        ascending: false,
      }
    );

  if (error) {
    console.error(
      '[compromisos] Error al listar Compromisos:',
      error
    );

    throw new Error(
      'No se pudieron cargar los Compromisos'
    );
  }

  return data;
}

/**
 * RF45
 *
 * Recupera un Compromiso junto con sus registros
 * de origen.
 *
 * Esta función será consumida posteriormente
 * por /app/compromisos/[id].
 */
export async function obtenerCompromisoDetalle(
  supabase: Client,
  id: string
): Promise<CompromisoDetalle | null> {
  const {
    data: compromiso,
    error,
  } = await supabase
    .from('compromisos')
    .select('*')
    .eq(
      'id',
      id
    )
    .is(
      'eliminado_en',
      null
    )
    .maybeSingle();

  if (error) {
    console.error(
      '[compromisos] Error al obtener Compromiso:',
      error
    );

    throw new Error(
      'No se pudo cargar el Compromiso'
    );
  }

  if (!compromiso) {
    return null;
  }

  const [
    resultadoActa,
    resultadoAccion,
  ] = await Promise.all([
    compromiso.acta_id
      ? supabase
          .from('actas')
          .select(
            'id, objetivo, fecha, plan_id'
          )
          .eq(
            'id',
            compromiso.acta_id
          )
          .is(
            'eliminado_en',
            null
          )
          .maybeSingle()
      : Promise.resolve({
          data: null,
          error: null,
        }),

    compromiso.accion_id
      ? supabase
          .from('acciones')
          .select(
            'id, nombre, plan_id'
          )
          .eq(
            'id',
            compromiso.accion_id
          )
          .is(
            'eliminado_en',
            null
          )
          .maybeSingle()
      : Promise.resolve({
          data: null,
          error: null,
        }),
  ]);

  if (
    resultadoActa.error
  ) {
    console.error(
      '[compromisos] Error al cargar Acta de origen:',
      resultadoActa.error
    );

    throw new Error(
      'No se pudo cargar el origen del Compromiso'
    );
  }

  if (
    resultadoAccion.error
  ) {
    console.error(
      '[compromisos] Error al cargar Acción de origen:',
      resultadoAccion.error
    );

    throw new Error(
      'No se pudo cargar el origen del Compromiso'
    );
  }

  return {
    compromiso,

    acta:
      resultadoActa.data,

    accion:
      resultadoAccion.data,
  };
}