import { z } from 'zod';
import type { Database } from '@/types/database.types';

/**
 * Cuentas de usuario (RF03, RF68). Unica fuente de validacion del dominio.
 *
 * La tabla es `perfiles`, ligada a auth.users. Desde la plataforma solo se
 * crean Coordinadores: la cuenta de Administrador es unica y no se asigna
 * (RF68), por eso ningun esquema de entrada admite el campo `rol`. Un
 * Coordinador siempre tiene pais asignado (HU01).
 */

export type Usuario = Database['public']['Tables']['perfiles']['Row'];

/** Perfil con el nombre del pais, tal como lo muestra el listado. */
export type UsuarioConPais = Usuario & { pais: { nombre: string; codigo: string } | null };

const nombre = z.string().trim().min(2, 'El nombre debe tener al menos 2 caracteres').max(120);
const paisId = z.uuid('Debe seleccionar un país');
const booleanoFormulario = z.preprocess((valor) => {
  if (valor === 'true') return true;
  if (valor === 'false') return false;
  return valor;
}, z.boolean());

export const altaCoordinadorSchema = z.object({
  correo: z.email('El correo electrónico no es válido').trim().toLowerCase(),
  nombre,
  paisId,
  // Contrasena inicial (RNF2). La persona la cambia despues con
  // «Recuperar contrasena» (RF02).
  password: z.string().min(8, 'La contraseña inicial debe tener al menos 8 caracteres').max(72),
});
export type AltaCoordinadorInput = z.infer<typeof altaCoordinadorSchema>;

/** El correo no se edita: es la identidad de la cuenta en Auth. */
export const modificarCoordinadorSchema = z.object({
  id: z.uuid('El identificador del usuario no es válido'),
  nombre,
  paisId,
});
export type ModificarCoordinadorInput = z.infer<typeof modificarCoordinadorSchema>;

/** Desactivar, nunca borrar (RF03, RNF26). */
export const cambiarEstadoUsuarioSchema = z.object({
  id: z.uuid('El identificador del usuario no es válido'),
  activo: booleanoFormulario,
});
export type CambiarEstadoUsuarioInput = z.infer<typeof cambiarEstadoUsuarioSchema>;
