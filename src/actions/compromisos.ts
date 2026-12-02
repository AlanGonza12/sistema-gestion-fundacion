import {
  ActionError,
  defineAction,
  type ActionAPIContext,
} from 'astro:actions';

import {
  ROLES_INTERNOS,
} from '@/lib/constants';

import {
  comoActionError,
} from './_admin';

import {
  actualizarCompromisoSchema,
  cambiarEstadoCompromisoSchema,
  insertarCompromisoSchema,
} from '@/modules/compromisos/schemas';

import {
  actualizarCompromiso,
  cambiarEstadoCompromiso,
  crearCompromiso,
} from '@/modules/compromisos/mutations';

function exigirCuentaInterna(
  context: ActionAPIContext
) {
  const {
    user,
    rol,
    supabase,
  } = context.locals;

  if (!user) {
    throw new ActionError({
      code:
        'UNAUTHORIZED',

      message:
        'Sesión requerida.',
    });
  }

  if (
    !rol ||
    !ROLES_INTERNOS.includes(
      rol
    )
  ) {
    throw new ActionError({
      code:
        'FORBIDDEN',

      message:
        'Solo una cuenta interna puede gestionar Compromisos.',
    });
  }

  return supabase;
}

export const compromisosActions = {
  crear: defineAction({
    accept: 'form',

    input:
      insertarCompromisoSchema,

    handler: async (
      input,
      context
    ) => {
      const supabase =
        exigirCuentaInterna(
          context
        );

      try {
        return await crearCompromiso(
          supabase,
          input
        );
      } catch (error) {
        throw comoActionError(
          error
        );
      }
    },
  }),

  actualizar: defineAction({
    accept: 'form',

    input:
      actualizarCompromisoSchema,

    handler: async (
      input,
      context
    ) => {
      const supabase =
        exigirCuentaInterna(
          context
        );

      try {
        return await actualizarCompromiso(
          supabase,
          input
        );
      } catch (error) {
        throw comoActionError(
          error
        );
      }
    },
  }),

  /**
   * RF44:
   * Pendiente ↔ Cumplido.
   *
   * RNF22:
   * exige la versión leída por el navegador.
   */
  cambiarEstado: defineAction({
    accept: 'form',

    input:
      cambiarEstadoCompromisoSchema,

    handler: async (
      input,
      context
    ) => {
      const supabase =
        exigirCuentaInterna(
          context
        );

      try {
        return await cambiarEstadoCompromiso(
          supabase,
          input
        );
      } catch (error) {
        throw comoActionError(
          error
        );
      }
    },
  }),
};