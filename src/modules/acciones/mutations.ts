import type {
  PostgrestError,
  SupabaseClient,
} from '@supabase/supabase-js';

import type { Database } from '@/types/database.types';

import { actualizarConVersion } from '@/lib/concurrencia';

import type {
  ActualizarAccionInput,
  CrearAccionInput,
} from './schemas';

type Client = SupabaseClient<Database>;

/**
 * Convierte errores conocidos de Supabase/PostgreSQL
 * en mensajes más comprensibles para la interfaz.
 */
function errorAccion(
  error: PostgrestError,
  operacion: 'crear' | 'actualizar'
): Error {
  console.error(
    `[acciones] No se pudo ${operacion} la Acción:`,
    error
  );

  /**
   * RLS:
   * el usuario autenticado no tiene permiso de escritura
   * sobre el país al que pertenece el Plan.
   */
  if (error.code === '42501') {
    return new Error(
      'No tiene permiso para modificar Acciones de este país'
    );
  }

  /**
   * Violación de CHECK.
   *
   * La base también protege:
   * - fecha término >= fecha inicio;
   * - motivo obligatorio al cancelar.
   *
   * Normalmente estas condiciones ya habrán sido
   * detectadas por Zod antes de llegar aquí.
   */
  if (error.code === '23514') {
    return new Error(
      'Los datos de la Acción no cumplen las reglas requeridas'
    );
  }

  /**
   * Clave foránea inexistente.
   */
  if (error.code === '23503') {
    return new Error(
      'El Plan o responsable seleccionado ya no existe'
    );
  }

  return new Error(
    operacion === 'crear'
      ? 'No se pudo crear la Acción'
      : 'No se pudo actualizar la Acción'
  );
}

/**
 * Comprueba que el responsable:
 *
 * - exista;
 * - esté activo;
 * - sea Coordinador;
 * - pertenezca al mismo país del Plan.
 */
async function validarResponsable(
  supabase: Client,
  responsableId: string,
  paisId: string
): Promise<void> {
  const { data: responsable, error } =
    await supabase
      .from('perfiles')
      .select('id, pais_id, rol, activo')
      .eq('id', responsableId)
      .maybeSingle();

  if (
    error ||
    !responsable ||
    !responsable.activo ||
    responsable.rol !== 'coordinador' ||
    responsable.pais_id !== paisId
  ) {
    throw new Error(
      'El responsable debe ser un Coordinador activo del país del Plan'
    );
  }
}

/** RF103: la línea debe pertenecer al Programa y seguir disponible. */
async function validarLineaAccion(
  supabase: Client,
  lineaAccionId: string | null,
  programaId: string,
  lineaActualId: string | null = null
): Promise<void> {
  if (!lineaAccionId) return;

  const { data: linea, error } = await supabase
    .from('lineas_accion')
    .select('id,programa_id,eliminado_en')
    .eq('id', lineaAccionId)
    .maybeSingle();

  if (error || !linea) {
    throw new Error('La línea de acción seleccionada no existe');
  }
  if (linea.programa_id !== programaId) {
    throw new Error('La línea de acción debe pertenecer al Programa del Plan');
  }
  if (linea.eliminado_en !== null && lineaAccionId !== lineaActualId) {
    throw new Error('No se puede asignar una línea de acción archivada');
  }
}

/**
 * HU15 · RF37-RF40
 *
 * Registra una Acción dentro de un Plan.
 *
 * El país se obtiene desde el Plan. Además, PostgreSQL
 * posee un trigger que vuelve a derivar pais_id desde
 * plan_id para impedir manipulaciones mediante peticiones
 * directas al servidor.
 */
export async function crearAccion(
  supabase: Client,
  input: CrearAccionInput
): Promise<string> {
  /**
   * Primero comprobamos el Plan.
   *
   * No permitimos asociar la Acción a un Plan
   * inexistente o eliminado lógicamente.
   */
  const { data: plan, error: errorPlan } =
    await supabase
      .from('planes')
      .select('id, pais_id, programa_id')
      .eq('id', input.planId)
      .is('eliminado_en', null)
      .maybeSingle();

  if (errorPlan || !plan) {
    throw new Error(
      'El Plan no existe o ya no está disponible'
    );
  }

  await validarResponsable(
    supabase,
    input.responsableId,
    plan.pais_id
  );

  await validarLineaAccion(supabase, input.lineaAccionId, plan.programa_id);

  const { data, error } = await supabase
    .from('acciones')
    .insert({
      plan_id: input.planId,

      /**
       * La columna es obligatoria para los tipos generados
       * de Supabase. De todas formas, el trigger
       * acciones_heredar_pais reemplaza este valor por el
       * país real del Plan antes de insertar.
       */
      pais_id: plan.pais_id,

      nombre: input.nombre,

      linea_accion_id: input.lineaAccionId,

      responsable_id: input.responsableId,

      fecha_inicio: input.fechaInicio,

      fecha_termino: input.fechaTermino,

      estado: input.estado,

      motivo_cancelacion:
        input.estado === 'cancelada'
          ? input.motivoCancelacion?.trim() ?? null
          : null,
    })
    .select('id')
    .single();

  if (error) {
    throw errorAccion(error, 'crear');
  }

  return data.id;
}

/**
 * HU15 · RNF22
 *
 * Modifica una Acción usando concurrencia optimista.
 *
 * La actualización solo se realiza si la versión almacenada
 * todavía coincide con la versión que leyó el usuario.
 *
 * Si otra persona modificó la Acción mientras el formulario
 * estaba abierto, actualizarConVersion() lanza
 * ConflictoEdicionError y NO pisa los cambios.
 */
export async function actualizarAccion(
  supabase: Client,
  input: ActualizarAccionInput
): Promise<number> {
  /**
   * Necesitamos conocer el país de la Acción antes de validar
   * al nuevo responsable.
   *
   * También comprobamos que la Acción siga existiendo y que
   * no haya sido eliminada lógicamente.
   */
  const { data: accion, error: errorAccionActual } =
    await supabase
      .from('acciones')
      .select('id, pais_id, plan_id, linea_accion_id')
      .eq('id', input.id)
      .is('eliminado_en', null)
      .maybeSingle();

  if (errorAccionActual || !accion) {
    throw new Error(
      'La Acción no existe o ya no está disponible'
    );
  }

  await validarResponsable(
    supabase,
    input.responsableId,
    accion.pais_id
  );

  const { data: plan, error: errorPlan } = await supabase
    .from('planes')
    .select('programa_id')
    .eq('id', accion.plan_id)
    .maybeSingle();
  if (errorPlan || !plan) throw new Error('El Plan de la Acción ya no está disponible');

  // La referencia histórica se obtiene de la fila actual, nunca del formulario.
  // Mantiene los controles de existencia/Programa y la versión al guardar.
  await validarLineaAccion(supabase, input.lineaAccionId, plan.programa_id, accion.linea_accion_id);

  try {
    const nuevaVersion =
      await actualizarConVersion(
        supabase,
        'acciones',
        input.id,
        input.version,
        {
          nombre: input.nombre,

          linea_accion_id: input.lineaAccionId,

          responsable_id: input.responsableId,

          fecha_inicio: input.fechaInicio,

          fecha_termino: input.fechaTermino,

          estado: input.estado,

          /**
           * Si deja de estar Cancelada, eliminamos cualquier
           * motivo antiguo para mantener los datos coherentes.
           */
          motivo_cancelacion:
            input.estado === 'cancelada'
              ? input.motivoCancelacion?.trim() ?? null
              : null,
        }
      );

    return nuevaVersion;
  } catch (error) {
    /**
     * Los errores de concurrencia se dejan pasar tal cual,
     * porque la interfaz necesitará reconocer
     * ConflictoEdicionError posteriormente.
     */
    if (error instanceof Error) {
      throw error;
    }

    throw new Error(
      'No se pudo actualizar la Acción'
    );
  }
}
