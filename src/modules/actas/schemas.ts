import { z } from 'zod';

function fechaLocalHoy(): string {
  const ahora = new Date();

  const anio = ahora.getFullYear();
  const mes = String(
    ahora.getMonth() + 1
  ).padStart(2, '0');

  const dia = String(
    ahora.getDate()
  ).padStart(2, '0');

  return `${anio}-${mes}-${dia}`;
}

const fechaSchema = z
  .string()
  .min(1, 'La fecha es obligatoria')
  .regex(
    /^\d{4}-\d{2}-\d{2}$/,
    'El formato de fecha debe ser YYYY-MM-DD'
  )
  .refine(
    (fecha) =>
      fecha <= fechaLocalHoy(),
    {
      message:
        'La fecha del acta no puede ser futura',
    }
  );

export const compromisoAnidadoSchema =
  z.object({
    accion_id: z.uuid('UUID de acción inválido')
      .optional()
      .nullable(),

    descripcion: z
      .string()
      .trim()
      .min(
        5,
        'La descripción debe tener al menos 5 caracteres'
      ),

    responsable: z
      .string()
      .trim()
      .min(
        1,
        'El responsable es obligatorio'
      ),

    contacto: z
      .string()
      .trim()
      .min(
        1,
        'El contacto es obligatorio'
      ),

    fecha_limite: z
      .string()
      .regex(
        /^\d{4}-\d{2}-\d{2}$/,
        'El formato de fecha debe ser YYYY-MM-DD'
      ),

    estado: z
      .enum([
        'pendiente',
        'cumplido',
      ])
      .default('pendiente'),
  });

const camposActa = {
  plan_id: z.uuid('UUID de plan inválido'),

  accion_id: z.uuid('UUID de acción inválido')
    .optional()
    .nullable(),

  fecha: fechaSchema,

  asistentes_internos: z
    .array(
      z.uuid(
          'Debe ser un UUID válido'
        )
    )
    .default([]),

  asistentes_externos: z
    .array(
      z
        .string()
        .trim()
        .min(
          1,
          'El nombre del asistente externo no puede estar vacío'
        )
    )
    .default([]),

  objetivo: z
    .string()
    .trim()
    .min(
      5,
      'El objetivo debe tener al menos 5 caracteres'
    ),

  notas: z
    .string()
    .trim()
    .optional()
    .nullable(),
};

function validarAsistentes(
  datos: {
    asistentes_internos: string[];
    asistentes_externos: string[];
  },
  contexto: z.RefinementCtx
) {
  /**
   * HU16 · RF41
   *
   * Debe existir al menos un asistente:
   * - usuario interno, o
   * - asistente externo.
   */
  if (
    datos.asistentes_internos.length === 0 &&
    datos.asistentes_externos.length === 0
  ) {
    contexto.addIssue({
      code: 'custom',
      path: ['asistentes_internos'],
      message:
        'Debe completar todos los campos obligatorios para registrar el Acta',
    });

    contexto.addIssue({
      code: 'custom',
      path: ['asistentes_externos'],
      message:
        'Debe completar todos los campos obligatorios para registrar el Acta',
    });
  }
}

export const actaBaseSchema = z
  .object(camposActa)
  .superRefine(validarAsistentes);

export const insertarActaSchema = z
  .object({
    ...camposActa,

    compromisos: z
      .array(
        compromisoAnidadoSchema
      )
      .default([]),
  })
  .superRefine(validarAsistentes);

export const actualizarActaSchema = z
  .object({
    ...camposActa,

    id: z.uuid(
        'UUID de acta inválido'
      ),
  })
  .superRefine(validarAsistentes);

export type ActaBase =
  z.infer<
    typeof actaBaseSchema
  >;

export type InsertarActaInput =
  z.infer<
    typeof insertarActaSchema
  >;

export type ActualizarActaInput =
  z.infer<
    typeof actualizarActaSchema
  >;

export type CompromisoAnidadoInput =
  z.infer<
    typeof compromisoAnidadoSchema
  >;