import { z } from 'zod';
import type { Database } from '@/types/database.types';

/**
 * Coberturas temporales (RF06, RF07, RF08, RF66, RF67). Unica fuente de
 * validacion del dominio.
 *
 * Una cobertura autoriza a un Coordinador a escribir en un pais distinto
 * del suyo durante un rango de dias. Es la unica via para cubrir una
 * ausencia: el sistema no admite compartir credenciales (RF67). Las
 * fechas son dias de calendario (DATE, RNF30): la cobertura vence sola al
 * llegar `hasta`, a las 23:59 en la hora local del pais cubierto (RF07).
 *
 * Extender es registrar un `hasta` nuevo conservando el anterior en
 * `hasta_anterior`; revocar es marcar `revocada_en`. Nada se borra.
 */

export type CoberturaTemporal = Database['public']['Tables']['cobertura_temporal']['Row'];

/** Fila con los nombres que muestra el listado. */
export type CoberturaConDetalle = CoberturaTemporal & {
  coordinador: { nombre: string; correo: string } | null;
  pais: { nombre: string; codigo: string } | null;
};

const fecha = z
  .string()
  .trim()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'La fecha debe tener el formato AAAA-MM-DD')
  .refine((v) => !Number.isNaN(Date.parse(`${v}T00:00:00Z`)), 'La fecha no es válida');

const uuid = (mensaje: string) => z.uuid(mensaje);

export const otorgarCoberturaSchema = z
  .object({
    coordinadorId: uuid('Debe seleccionar un Coordinador'),
    paisId: uuid('Debe seleccionar un país'),
    motivo: z.string().trim().min(3, 'Indique el motivo de la cobertura').max(300),
    desde: fecha,
    hasta: fecha,
  })
  .refine((c) => c.hasta >= c.desde, {
    message: 'La fecha de término no puede ser anterior a la de inicio',
    path: ['hasta'],
  });
export type OtorgarCoberturaInput = z.infer<typeof otorgarCoberturaSchema>;

/**
 * Extension (RF66): solo se indica el nuevo termino. Que sea posterior al
 * actual lo verifica la mutacion contra la fila real, y la base lo vuelve a
 * exigir con la restriccion cobertura_extension_hacia_adelante.
 */
export const extenderCoberturaSchema = z.object({
  id: uuid('El identificador de la cobertura no es válido'),
  hasta: fecha,
});
export type ExtenderCoberturaInput = z.infer<typeof extenderCoberturaSchema>;

export const revocarCoberturaSchema = z.object({
  id: uuid('El identificador de la cobertura no es válido'),
});
export type RevocarCoberturaInput = z.infer<typeof revocarCoberturaSchema>;
