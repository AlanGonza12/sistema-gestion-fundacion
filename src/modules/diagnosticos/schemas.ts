import { z } from 'zod';

/**
 * Diagnóstico de la organización (RF27, RF28, HU11).
 *
 * Reglas:
 *  - Solo espacio_fisico es obligatorio (boolean).
 *  - Textos opcionales: máximo 500 caracteres, excepto observaciones que admite 1000.
 *  - RF28/RNF28: si se ingresan raciones, la periodicidad es obligatoria.
 *    El servidor rechaza raciones negativas; Zod también lo hace aquí.
 */

export const periodicidadEnum = z.enum(['diaria', 'semanal', 'mensual'], {
  error: 'Seleccione la periodicidad.',
});

export const diagnosticoSchema = z
  .object({
    organizacionId: z.uuid(),

    // Identidad institucional
    mision:  z.string().trim().max(500, 'Máximo 500 caracteres.').optional(),
    vision:  z.string().trim().max(500, 'Máximo 500 caracteres.').optional(),

    // Infraestructura y recursos
    espacioFisico:          z.boolean({ error: 'Indique si la organización cuenta con espacio físico.' }),
    infraestructura:        z.string().trim().max(500, 'Máximo 500 caracteres.').optional(),
    espaciosDisponibles:    z.string().trim().max(500, 'Máximo 500 caracteres.').optional(),
    recursosExistentes:     z.string().trim().max(500, 'Máximo 500 caracteres.').optional(),

    // Situación
    danosDetectados:        z.string().trim().max(500, 'Máximo 500 caracteres.').optional(),
    necesidadesPrioritarias:z.string().trim().max(500, 'Máximo 500 caracteres.').optional(),

    // Campo más largo: observaciones hasta 1000 (HU11)
    observaciones:          z.string().trim().max(1000, 'Máximo 1000 caracteres.').optional(),

    // RF28/RNF28: solo para comedores/merenderos. Entero positivo: cero
    // raciones se registra dejando el campo vacio (pruebas del sprint 2).
    raciones:      z.number({ error: 'Debe ser un número.' }).int('Debe ser un entero.').positive('Debe ser mayor que cero.').optional(),
    periodicidad:  periodicidadEnum.optional(),
  })
  .refine(
    // RNF28: si hay raciones, la periodicidad es obligatoria
    (d) => d.raciones == null || d.periodicidad != null,
    { path: ['periodicidad'], message: 'Si ingresa raciones, debe indicar la periodicidad.' }
  );

export type DiagnosticoInput = z.infer<typeof diagnosticoSchema>;
