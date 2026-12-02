import { z } from 'zod';

/**
 * Esquemas de autenticacion.
 *
 * Este modulo es la unica fuente de validacion para los formularios de
 * acceso y recuperacion. Supabase Auth resuelve el hash de contrasenas
 * (RNF2); la aplicacion solo valida forma y mensajes.
 */

export const loginSchema = z.object({
  email: z.email('Correo invalido').trim().toLowerCase(),
  password: z.string().min(1, 'La contrasena es obligatoria'),
  redirectTo: z.string().optional(),
});

export type LoginInput = z.infer<typeof loginSchema>;

export const solicitarRestablecimientoSchema = z.object({
  email: z.email('Correo invalido').trim().toLowerCase(),
});

export type SolicitarRestablecimientoInput = z.infer<
  typeof solicitarRestablecimientoSchema
>;

export const actualizarPasswordSchema = z
  .object({
    password: z.string().min(8, 'La contrasena debe tener al menos 8 caracteres'),
    confirmacion: z.string().min(1, 'Confirma la contrasena'),
  })
  .refine((input) => input.password === input.confirmacion, {
    path: ['confirmacion'],
    message: 'Las contrasenas no coinciden',
  });

export type ActualizarPasswordInput = z.infer<typeof actualizarPasswordSchema>;
