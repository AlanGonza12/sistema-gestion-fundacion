import type {
  SupabaseClient,
} from '@supabase/supabase-js';

import type {
  Database,
} from '@/types/database.types';

type Client =
  SupabaseClient<Database>;

export type ActaRow =
  Database['public']['Tables']['actas']['Row'];

export type UsuarioInternoActa = {
  id: string;
  nombre: string;
  correo: string;
};

/**
 * HU16 · RF42
 *
 * Historial completo de Actas de un Plan,
 * ordenado desde la reunión más reciente.
 */
export async function listarActas(
  supabase: Client,
  planId: string
): Promise<ActaRow[]> {
  const { data, error } =
    await supabase
      .from('actas')
      .select('*')
      .eq('plan_id', planId)
      .is('eliminado_en', null)
      .order('fecha', {
        ascending: false,
      })
      .order('creado_en', {
        ascending: false,
      });

  if (error) {
    console.error(
      '[actas] Error al listar Actas:',
      error
    );

    throw new Error(
      'No se pudieron cargar las Actas'
    );
  }

  return data;
}

/**
 * Obtiene una Acta individual.
 */
export async function obtenerActa(
  supabase: Client,
  id: string
): Promise<ActaRow | null> {
  const { data, error } =
    await supabase
      .from('actas')
      .select('*')
      .eq('id', id)
      .is('eliminado_en', null)
      .maybeSingle();

  if (error) {
    console.error(
      '[actas] Error al obtener el Acta:',
      error
    );

    throw new Error(
      'No se pudo cargar el Acta'
    );
  }

  return data;
}

/**
 * HU16 · RF41
 *
 * Usuarios internos activos disponibles para
 * seleccionarlos como asistentes.
 *
 * Se utiliza una RPC porque `perfiles` posee RLS
 * restrictivo y no corresponde abrir esa tabla
 * directamente a los Coordinadores.
 */
export async function listarUsuariosInternosActa(
  supabase: Client
): Promise<UsuarioInternoActa[]> {
  const { data, error } =
    await supabase.rpc(
      'listar_usuarios_internos_acta'
    );

  if (error) {
    console.error(
      '[actas] No se pudieron cargar los asistentes internos:',
      error
    );

    throw new Error(
      'No se pudieron cargar los usuarios disponibles'
    );
  }

  return data ?? [];
}

export type AsistenteActa = {
  id: string;
  tipo: 'interno' | 'externo';
  nombre: string;
  correo: string | null;
};

/**
 * HU16 · RF41
 *
 * Obtiene los asistentes registrados en un Acta.
 *
 * Los asistentes internos guardan `perfil_id`.
 * Los externos guardan directamente `nombre_externo`.
 */
export async function listarAsistentesActa(
  supabase: Client,
  actaId: string
): Promise<AsistenteActa[]> {
  const { data, error } =
    await supabase
      .from('acta_asistentes')
      .select(
        'id, perfil_id, nombre_externo'
      )
      .eq('acta_id', actaId)
      .order('creado_en', {
        ascending: true,
      });

  if (error) {
    console.error(
      '[actas] No se pudieron cargar los asistentes:',
      error
    );

    throw new Error(
      'No se pudieron cargar los asistentes del Acta'
    );
  }

  /**
   * La tabla perfiles posee RLS restrictivo.
   * Reutilizamos la RPC segura creada para el selector.
   */
  const usuariosInternos =
    await listarUsuariosInternosActa(
      supabase
    );

  const usuariosPorId =
    new Map(
      usuariosInternos.map(
        (usuario) => [
          usuario.id,
          usuario,
        ]
      )
    );

  return data.map(
    (asistente) => {
      if (
        asistente.perfil_id
      ) {
        const usuario =
          usuariosPorId.get(
            asistente.perfil_id
          );

        return {
          id: asistente.id,
          tipo:
            'interno' as const,

          nombre:
            usuario?.nombre ??
            'Usuario interno',

          correo:
            usuario?.correo ??
            null,
        };
      }

      return {
        id: asistente.id,
        tipo:
          'externo' as const,

        nombre:
          asistente.nombre_externo ??
          'Asistente externo',

        correo: null,
      };
    }
  );
}