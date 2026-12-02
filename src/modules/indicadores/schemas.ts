import { z } from 'zod';
import { INDICADORES } from '@/lib/constants';

const indicador = z.enum([
  INDICADORES.BENEFICIARIOS,
  INDICADORES.PARTICIPANTES,
  INDICADORES.CAPACITACIONES,
  INDICADORES.RACIONES,
  INDICADORES.ACCIONES_EJECUTADAS,
]);

const numero = z.preprocess(
  (value) => typeof value === 'string' && value.trim() !== '' ? Number(value) : value,
  z.number().nonnegative('No se admiten valores negativos').refine(Number.isFinite, 'Debe ser un número válido')
);

export const asociarIndicadorSchema = z.object({
  accionId: z.uuid(),
  indicadorId: indicador,
  meta: numero,
});

export const actualizarResultadoIndicadorSchema = z.object({
  accionId: z.uuid(),
  indicadorId: indicador,
  resultado: z.preprocess(
    (value) => value === '' || value === undefined ? null : value,
    numero.nullable()
  ),
});

export const quitarIndicadorSchema = z.object({
  accionId: z.uuid(),
  indicadorId: indicador,
});

export type AsociarIndicadorInput = z.infer<typeof asociarIndicadorSchema>;
export type ActualizarResultadoIndicadorInput = z.infer<typeof actualizarResultadoIndicadorSchema>;
export type QuitarIndicadorInput = z.infer<typeof quitarIndicadorSchema>;

