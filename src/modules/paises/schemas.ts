import { z } from 'zod';
import type { Database } from '@/types/database.types';

/**
 * Paises (RF04). Unica fuente de validacion del dominio: la usan el
 * formulario, la Action y los tipos.
 *
 * Un pais lleva nombre, codigo telefonico y zona horaria (RF04). La zona
 * horaria no es decorativa: con ella se resuelve el corte de las 23:59 que
 * cierra una cobertura temporal (RF07) y se presentan las horas de la
 * auditoria (RNF30). Un pais nunca se elimina, se desactiva (RNF26).
 */

export type Pais = Database['public']['Tables']['paises']['Row'];

const codigoIso = z
  .string()
  .trim()
  .length(2, 'El código ISO tiene exactamente 2 letras (CL, AR, UY)')
  .regex(/^[A-Za-z]{2}$/, 'El código ISO solo lleva letras')
  .transform((v) => v.toUpperCase());

const nombre = z.string().trim().min(2, 'El nombre debe tener al menos 2 caracteres').max(80);
const booleanoFormulario = z.preprocess((valor) => {
  if (valor === 'true') return true;
  if (valor === 'false') return false;
  return valor;
}, z.boolean());

/** Prefijo internacional: «+» seguido de 1 a 4 dígitos (RF04). */
const codigoTelefonico = z
  .string()
  .trim()
  .regex(/^\+\d{1,4}$/, 'El código telefónico va con «+» y de 1 a 4 dígitos (ej: +56)');

/** Identificador IANA, p. ej. America/Santiago. Se valida contra Intl. */
const zonaHoraria = z
  .string()
  .trim()
  .min(1, 'La zona horaria es obligatoria')
  .refine(esZonaHorariaValida, 'La zona horaria debe ser un identificador IANA (ej: America/Santiago)');

export function esZonaHorariaValida(zona: string): boolean {
  try {
    new Intl.DateTimeFormat('es', { timeZone: zona });
    return true;
  } catch {
    return false;
  }
}

export const altaPaisSchema = z.object({
  nombre,
  codigo: codigoIso,
  codigoTelefonico,
  zonaHoraria,
});
export type AltaPaisInput = z.infer<typeof altaPaisSchema>;

/** El codigo ISO no se edita: identifica al pais en toda la plataforma. */
export const modificarPaisSchema = z.object({
  id: z.uuid('El identificador del país no es válido'),
  nombre,
  codigoTelefonico,
  zonaHoraria,
});
export type ModificarPaisInput = z.infer<typeof modificarPaisSchema>;

export const cambiarEstadoPaisSchema = z.object({
  id: z.uuid('El identificador del país no es válido'),
  activo: booleanoFormulario,
});
export type CambiarEstadoPaisInput = z.infer<typeof cambiarEstadoPaisSchema>;
