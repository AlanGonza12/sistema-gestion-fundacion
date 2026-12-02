import { z } from 'zod';
import { ESTADOS_ACCION } from '@/lib/constants';

const id = (etiqueta: string) => z.uuid(`${etiqueta} no es válido`);

const texto = (etiqueta: string, maximo: number) =>
  z
    .string()
    .trim()
    .min(2, `${etiqueta} es obligatorio`)
    .max(maximo, `${etiqueta} es demasiado extenso`);

const fecha = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'La fecha no es válida');

/**
 * RF38:
 * Estados que una persona puede asignar manualmente a una Acción.
 *
 * "Vencida" NO forma parte de este enum porque es una condición derivada
 * de la fecha de término (RF80).
 */
export const estadoAccionSchema = z.enum(
  [
    ESTADOS_ACCION.NO_INICIADA,
    ESTADOS_ACCION.EN_DESARROLLO,
    ESTADOS_ACCION.CANCELADA,
    ESTADOS_ACCION.CUMPLIDA,
  ],
  {
    error: 'El estado de la Acción no es válido',
  }
);

const camposAccion = {
  nombre: texto('El nombre', 180),

  /** RF103: una Acción puede no tener línea, pero nunca recibe una vacía. */
  lineaAccionId: z.preprocess(
    (value) => value === '' || value === undefined ? null : value,
    z.uuid('La línea de acción no es válida').nullable()
  ),

  responsableId: id('El responsable'),

  fechaInicio: fecha,

  fechaTermino: fecha,

  estado: estadoAccionSchema,

  motivoCancelacion: z
    .string()
    .trim()
    .optional(),
};

type DatosReglasAccion = {
  fechaInicio: string;
  fechaTermino: string;
  estado: z.infer<typeof estadoAccionSchema>;
  motivoCancelacion?: string;
};

/**
 * Reglas de negocio compartidas entre creación y edición.
 */
function validarReglasAccion(
  datos: DatosReglasAccion,
  contexto: z.RefinementCtx
) {
  /**
   * RF79:
   * La fecha de término no puede ser anterior a la fecha de inicio.
   */
  if (datos.fechaTermino < datos.fechaInicio) {
    contexto.addIssue({
      code: 'custom',
      path: ['fechaTermino'],
      message:
        'La fecha de término no puede ser anterior a la fecha de inicio',
    });
  }

  /**
   * RF39:
   * Si la Acción está Cancelada, el motivo es obligatorio.
   */
  if (
    datos.estado === ESTADOS_ACCION.CANCELADA &&
    !datos.motivoCancelacion?.trim()
  ) {
    contexto.addIssue({
      code: 'custom',
      path: ['motivoCancelacion'],
      message: 'Debe ingresar un motivo para cancelar la acción',
    });
  }
}

/**
 * HU15 · RF37-RF40 · RF79 · RF80
 *
 * Schema utilizado al crear una Acción.
 */
export const crearAccionSchema = z
  .object({
    planId: id('El Plan'),

    ...camposAccion,
  })
  .superRefine(validarReglasAccion);

/**
 * Schema utilizado al editar una Acción.
 *
 * `version` permite aplicar posteriormente el control de concurrencia
 * optimista exigido por RNF22.
 */
export const actualizarAccionSchema = z
  .object({
    id: id('La Acción'),

    version: z.coerce
      .number()
      .int()
      .positive('La versión no es válida'),

    ...camposAccion,
  })
  .superRefine(validarReglasAccion);

export type CrearAccionInput = z.infer<typeof crearAccionSchema>;

export type ActualizarAccionInput = z.infer<
  typeof actualizarAccionSchema
>;

export type EstadoAccionInput = z.infer<
  typeof estadoAccionSchema
>;
