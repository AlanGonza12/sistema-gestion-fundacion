import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '@/types/database.types';
import type { Urgencia } from '@/lib/constants';

import { fechaLocal } from '@/lib/fechas';
import { calcularUrgencia, estaVencida } from './urgencia';

type Client = SupabaseClient<Database>;

type AccionRow = Database['public']['Tables']['acciones']['Row'];

type ResponsableRelacion = {
  id: string;
  nombre: string;
};

/**
 * La relación con perfiles puede llegar null por RLS.
 *
 * Un Coordinador puede consultar datos de otro país en modo lectura,
 * pero la política de perfiles solo permite leer directamente
 * su propio perfil.
 */
type AccionConsultaCruda = AccionRow & {
  responsable: ResponsableRelacion | null;
  linea: {
    id: string;
    nombre: string;
    eliminado_en: string | null;
  } | null;
  pais: {
    zona_horaria: string;
  } | null;
};

/**
 * Resultado normalizado para la interfaz.
 *
 * Aquí responsable siempre existe porque su nombre se completa mediante
 * nombres_personal(), que expone únicamente id y nombre del personal interno.
 */
export type AccionConsulta = AccionRow & {
  responsable: ResponsableRelacion;
  linea: {
    id: string;
    nombre: string;
    eliminado_en: string | null;
  } | null;
  pais: {
    zona_horaria: string;
  } | null;
};

/**
 * Acción lista para ser utilizada por la interfaz.
 *
 * `urgencia` y `vencida` NO existen en la tabla acciones:
 * se calculan en tiempo de consulta según RF80 y RF90.
 */
export type AccionResumen = AccionConsulta & {
  urgencia: Urgencia;
  vencida: boolean;
};

/**
 * Datos mínimos necesarios para poblar el selector de responsable
 * del formulario de Acciones.
 */
export type OpcionResponsableAccion = {
  id: string;
  nombre: string;
};

export type OpcionLineaAccion = {
  id: string;
  nombre: string;
  archivada: boolean;
};

export const seleccionarAccion = `
  *,
  responsable:perfiles!acciones_responsable_id_fkey(
    id,
    nombre
  ),
  linea:lineas_accion!acciones_linea_accion_fkey(
    id,
    nombre,
    eliminado_en
  ),
  pais:paises!acciones_pais_id_fkey(
    zona_horaria
  )
`;

/**
 * Obtiene de forma segura los nombres del personal interno.
 *
 * La tabla perfiles posee RLS restrictivo, por lo que un Coordinador
 * no puede resolver directamente el perfil de otro Coordinador.
 */
async function obtenerNombresResponsables(
  supabase: Client,
  ids: string[]
): Promise<Map<string, string>> {
  const unicos = [...new Set(ids)];

  if (unicos.length === 0) {
    return new Map();
  }

  const { data, error } = await supabase.rpc(
    'nombres_personal',
    {
      p_ids: unicos,
    }
  );

  if (error) {
    /**
     * Invitados pueden no tener acceso a la RPC.
     * La consulta principal sigue siendo válida y la interfaz
     * puede mostrar un texto neutro.
     */
    if (error.code === '42501') {
      return new Map();
    }

    console.error(
      '[acciones] No se pudieron resolver los nombres de responsables:',
      error
    );

    throw new Error(
      'No se pudieron cargar los responsables de las Acciones'
    );
  }

  return new Map(
    (data ?? []).map(
      (perfil) => [
        perfil.id,
        perfil.nombre,
      ]
    )
  );
}

/**
 * Convierte la respuesta condicionada por RLS en el contrato
 * estable que consume la interfaz.
 */
function completarResponsable(
  accion: AccionConsultaCruda,
  nombres: Map<string, string>
): AccionConsulta {
  const responsableId =
    accion.responsable?.id ??
    accion.responsable_id;

  const responsableNombre =
    accion.responsable?.nombre ??
    nombres.get(responsableId) ??
    'Responsable no disponible';

  return {
    ...accion,

    responsable: {
      id: responsableId,
      nombre: responsableNombre,
    },
  };
}

/**
 * Añade los valores derivados de seguimiento.
 *
 * Importante:
 * - "Vencida" no se almacena.
 * - La urgencia tampoco se almacena.
 * - Ambos se calculan usando fecha_termino + estado.
 * - "Hoy" es la fecha local del pais de la Accion, no la del servidor:
 *   en UTC, una Accion chilena que vence hoy apareceria vencida desde las
 *   21:00 (RF80, RNF30).
 */
export function prepararAccion(
  accion: AccionConsulta,
  instante: Date = new Date()
): AccionResumen {
  const ahora = fechaLocal(accion.pais?.zona_horaria ?? 'UTC', instante);

  return {
    ...accion,

    urgencia: calcularUrgencia(
      accion.fecha_termino,
      accion.estado,
      ahora
    ),

    vencida: estaVencida(
      accion.fecha_termino,
      accion.estado,
      ahora
    ),
  };
}

/**
 * Lista todas las Acciones vigentes pertenecientes a un Plan.
 *
 * Las Acciones eliminadas lógicamente no aparecen.
 */
export async function listarAccionesPorPlan(
  supabase: Client,
  planId: string
): Promise<AccionResumen[]> {
  const { data, error } = await supabase
    .from('acciones')
    .select(seleccionarAccion)
    .eq('plan_id', planId)
    .is('eliminado_en', null)
    .order('fecha_inicio', { ascending: true })
    .order('creado_en', { ascending: true });

  if (error) {
    console.error(
      '[acciones] No se pudieron cargar las Acciones del Plan:',
      error
    );

    throw new Error(
      'No se pudieron cargar las Acciones del Plan'
    );
  }

  const acciones =
    data as unknown as AccionConsultaCruda[];

  const nombres =
    await obtenerNombresResponsables(
      supabase,
      acciones.map(
        (accion) =>
          accion.responsable_id
      )
    );

  return acciones.map(
    (accion) =>
      prepararAccion(
        completarResponsable(
          accion,
          nombres
        )
      )
  );
}

/**
 * Obtiene una Acción específica.
 *
 * Devuelve null cuando:
 * - no existe;
 * - fue eliminada lógicamente;
 * - no es visible para el usuario según RLS.
 */
export async function obtenerAccion(
  supabase: Client,
  id: string
): Promise<AccionResumen | null> {
  const { data, error } = await supabase
    .from('acciones')
    .select(seleccionarAccion)
    .eq('id', id)
    .is('eliminado_en', null)
    .maybeSingle();

  if (error) {
    console.error(
      '[acciones] No se pudo cargar la Acción:',
      error
    );

    throw new Error(
      'No se pudo cargar la Acción'
    );
  }

  if (!data) {
    return null;
  }

  const accion =
    data as unknown as AccionConsultaCruda;

  const nombres =
    await obtenerNombresResponsables(
      supabase,
      [
        accion.responsable_id,
      ]
    );

  return prepararAccion(
    completarResponsable(
      accion,
      nombres
    )
  );
}

/**
 * Obtiene los Coordinadores activos de un país para utilizarlos
 * como responsables de una Acción.
 *
 * Sigue el mismo criterio utilizado actualmente por el módulo de Planes.
 */
export async function listarResponsablesAccion(
  supabase: Client,
  paisId: string
): Promise<OpcionResponsableAccion[]> {
  const { data, error } = await supabase
    .from('perfiles')
    .select('id, nombre')
    .eq('pais_id', paisId)
    .eq('rol', 'coordinador')
    .eq('activo', true)
    .order('nombre');

  if (error) {
    console.error(
      '[acciones] No se pudieron cargar los responsables:',
      error
    );

    throw new Error(
      'No se pudieron cargar los responsables de la Acción'
    );
  }

  return data.map((perfil) => ({
    id: perfil.id,
    nombre: perfil.nombre,
  }));
}

/**
 * Líneas del Programa de un Plan. Las archivadas solo se incluyen cuando son
 * la referencia histórica actual de una Acción, para que una edición normal
 * no la pierda accidentalmente.
 */
export async function listarLineasAccion(
  supabase: Client,
  programaId: string,
  lineaActualId?: string | null
): Promise<OpcionLineaAccion[]> {
  const { data, error } = await supabase
    .from('lineas_accion')
    .select('id,nombre,eliminado_en')
    .eq('programa_id', programaId)
    .order('orden')
    .order('nombre');

  if (error) {
    console.error('[acciones] No se pudieron cargar las líneas:', error);
    throw new Error('No se pudieron cargar las líneas de acción');
  }

  return data
    .filter((linea) => linea.eliminado_en === null || linea.id === lineaActualId)
    .map((linea) => ({
      id: linea.id,
      nombre: linea.nombre,
      archivada: linea.eliminado_en !== null,
    }));
}
