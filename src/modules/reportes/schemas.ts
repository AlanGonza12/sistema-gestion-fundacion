import { z } from 'zod';
import { INDICADORES } from '@/lib/constants';

/**
 * Validador de formato de fecha ISO YYYY-MM-DD (RNF30: fechas DATE sin hora).
 */
const fechaDateSchema = z
  .string({ message: 'La fecha es obligatoria' })
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Formato de fecha inválido (debe ser YYYY-MM-DD)')
  .refine((val) => {
    const [año, mes, dia] = val.split('-').map(Number);
    if (!año || !mes || !dia) return false;
    const fecha = new Date(año, mes - 1, dia);
    return (
      fecha.getFullYear() === año &&
      fecha.getMonth() === mes - 1 &&
      fecha.getDate() === dia
    );
  }, 'Fecha de calendario inexistente');

/**
 * Esquema de validación para los filtros de generación de Reportes (RF61, RF62).
 *
 * Exige un rango de fechas coherente (fechaTermino >= fechaInicio).
 * Filtros por país, organización y programa son opcionales pero estrictamente tipados.
 */
export const filtrosReporteSchema = z
  .object({
    fechaInicio: fechaDateSchema,
    fechaTermino: fechaDateSchema,
    paisId: z.uuid('El ID de país debe ser un UUID válido').nullable().optional(),
    organizacionId: z
      .uuid('El ID de organización debe ser un UUID válido')
      .nullable()
      .optional(),
    programaId: z
      .uuid('El ID de programa debe ser un UUID válido')
      .nullable()
      .optional(),
    // El catálogo RF85 usa claves de texto cerradas, no UUIDs.
    indicadoresIds: z.array(z.enum(INDICADORES, { error: 'Selecciona indicadores del catálogo autorizado.' }))
      .max(100, 'Selecciona como máximo 100 indicadores').optional(),
  })
  .refine((data) => data.fechaTermino >= data.fechaInicio, {
    message: 'La fecha de término no puede ser anterior a la fecha de inicio',
    path: ['fechaTermino'],
  });

export type FiltrosReporte = z.infer<typeof filtrosReporteSchema>;
