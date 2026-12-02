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
  actualizarActaSchema,
  insertarActaSchema,
} from '@/modules/actas/schemas';

import {
  actualizarActa,
  crearActa,
} from '@/modules/actas/mutations';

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
      code: 'UNAUTHORIZED',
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
      code: 'FORBIDDEN',
      message:
        'Solo una cuenta interna puede gestionar Actas.',
    });
  }

  return supabase;
}

export const actasActions = {
  /**
   * HU16 + HU17
   *
   * PostgreSQL crea Acta + asistentes + compromisos
   * dentro de una única transacción.
   */
  crear: defineAction({
    input:
      insertarActaSchema,

    handler: async (
      input,
      context
    ) => {
      const supabase =
        exigirCuentaInterna(
          context
        );

      try {
        const acta =
          await crearActa(
            supabase,
            input
          );

        return {
          id:
            acta.id,
        };
      } catch (error) {
        throw comoActionError(
          error
        );
      }
    },
  }),

  actualizar: defineAction({
    input:
      actualizarActaSchema,

    handler: async (
      input,
      context
    ) => {
      const supabase =
        exigirCuentaInterna(
          context
        );

      try {
        const {
          asistentes_internos:
            _asistentesInternos,

          asistentes_externos:
            _asistentesExternos,

          ...datos
        } = input;

        const resultado =
          await actualizarActa(
            supabase,
            datos
          );

        return {
          id:
            resultado.id,
        };
      } catch (error) {
        throw comoActionError(
          error
        );
      }
    },
  }),
};