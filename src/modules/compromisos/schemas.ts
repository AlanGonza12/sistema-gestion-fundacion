import { z } from 'zod';

import {
  ESTADOS_COMPROMISO,
} from '@/lib/constants';

const dateRegex =
  /^\d{4}-\d{2}-\d{2}$/;

export const estadoCompromisoSchema =
  z.enum([
    ESTADOS_COMPROMISO.PENDIENTE,
    ESTADOS_COMPROMISO.CUMPLIDO,
  ]);

export const compromisoBaseSchema =
  z.object({
    acta_id: z.uuid(
        'UUID de acta inválido'
      )
      .optional()
      .nullable(),

    accion_id: z.uuid(
        'UUID de acción inválido'
      )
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
        dateRegex,
        'El formato de fecha debe ser YYYY-MM-DD'
      ),

    estado:
      estadoCompromisoSchema.default(
        ESTADOS_COMPROMISO.PENDIENTE
      ),

    version: z.coerce
      .number()
      .int()
      .positive(
        'La versión no es válida'
      )
      .default(1),
  });

/**
 * RF45:
 * Todo Compromiso debe conservar su origen.
 *
 * Puede pertenecer:
 * - a un Acta;
 * - a una Acción;
 * - o a ambas.
 *
 * Pero nunca puede existir sin origen.
 */
export const insertarCompromisoSchema =
  compromisoBaseSchema.superRefine(
    (datos, contexto) => {
      if (
        !datos.acta_id &&
        !datos.accion_id
      ) {
        contexto.addIssue({
          code: 'custom',
          path: ['acta_id'],
          message:
            'El Compromiso debe estar asociado a un Acta o una Acción',
        });
      }
    }
  );

export const actualizarCompromisoSchema =
  compromisoBaseSchema.extend({
    id: z.uuid(
        'UUID de compromiso inválido'
      ),
  });

/**
 * RF44 · RNF22
 *
 * Schema mínimo para alternar únicamente el estado.
 */
export const cambiarEstadoCompromisoSchema =
  z.object({
    id: z.uuid(
        'UUID de compromiso inválido'
      ),

    estado:
      estadoCompromisoSchema,

    version: z.coerce
      .number()
      .int()
      .positive(
        'La versión no es válida'
      ),
  });

export type CompromisoBase =
  z.infer<
    typeof compromisoBaseSchema
  >;

export type InsertarCompromisoInput =
  z.infer<
    typeof insertarCompromisoSchema
  >;

export type ActualizarCompromisoInput =
  z.infer<
    typeof actualizarCompromisoSchema
  >;

export type CambiarEstadoCompromisoInput =
  z.infer<
    typeof cambiarEstadoCompromisoSchema
  >;