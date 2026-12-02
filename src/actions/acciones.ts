import {
  ActionError,
  defineAction,
  type ActionAPIContext,
} from 'astro:actions';

import { ROLES_INTERNOS } from '@/lib/constants';

import { comoActionError } from './_admin';

import {
  actualizarAccionSchema,
  crearAccionSchema,
} from '@/modules/acciones/schemas';

import {
  actualizarAccion,
  crearAccion,
} from '@/modules/acciones/mutations';

/**
 * Las Acciones son información de gestión interna.
 *
 * El Invitado solamente puede consultar información.
 * La autorización definitiva sigue estando protegida por
 * las políticas RLS de Supabase.
 */
function exigirCuentaInterna(
  context: ActionAPIContext
) {
  const { user, rol, supabase } = context.locals;

  if (!user) {
    throw new ActionError({
      code: 'UNAUTHORIZED',
      message: 'Sesión requerida.',
    });
  }

  if (!rol || !ROLES_INTERNOS.includes(rol)) {
    throw new ActionError({
      code: 'FORBIDDEN',
      message:
        'Esta cuenta solo puede consultar la información.',
    });
  }

  return supabase;
}

/**
 * HU15 · Gestión de Acciones
 *
 * La Action se mantiene deliberadamente delgada:
 *
 * 1. valida sesión/rol;
 * 2. Zod valida los datos;
 * 3. delega la lógica de negocio al módulo acciones.
 */
export const accionesActions = {
  /**
   * RF37-RF40 · RF79 · RF80
   *
   * Registra una Acción perteneciente a un Plan.
   */
  crear: defineAction({
    accept: 'form',

    input: crearAccionSchema,

    handler: async (input, context) => {
      const supabase = exigirCuentaInterna(context);

      try {
        const id = await crearAccion(
          supabase,
          input
        );

        return { id };
      } catch (error) {
        throw comoActionError(error);
      }
    },
  }),

  /**
   * HU15 · RNF22
   *
   * Edita una Acción existente utilizando la versión
   * leída por el usuario para detectar modificaciones
   * concurrentes.
   */
  actualizar: defineAction({
    accept: 'form',

    input: actualizarAccionSchema,

    handler: async (input, context) => {
      const supabase = exigirCuentaInterna(context);

      try {
        const version =
          await actualizarAccion(
            supabase,
            input
          );

        return {
          ok: true,
          version,
        };
      } catch (error) {
        throw comoActionError(error);
      }
    },
  }),
};