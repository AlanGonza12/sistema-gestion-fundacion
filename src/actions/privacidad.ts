import { ActionError, defineAction, type ActionAPIContext } from 'astro:actions';
import { ROLES_INTERNOS } from '@/lib/constants';
import { comoActionError } from './_admin';
import {
  crearSolicitudPrivacidadSchema,
  resolverSolicitudPrivacidadSchema,
} from '@/modules/privacidad/schemas';
import {
  crearSolicitudPrivacidad,
  resolverSolicitudPrivacidad,
} from '@/modules/privacidad/mutations';

function exigirCuentaInterna(context: ActionAPIContext) {
  const { user, rol, supabase } = context.locals;
  if (!user) throw new ActionError({ code: 'UNAUTHORIZED', message: 'Sesión requerida.' });
  if (!rol || !ROLES_INTERNOS.includes(rol)) {
    throw new ActionError({ code: 'FORBIDDEN', message: 'Solo el personal interno puede gestionar solicitudes.' });
  }
  return { supabase, user };
}

export const privacidadActions = {
  crear: defineAction({
    accept: 'form',
    input: crearSolicitudPrivacidadSchema,
    handler: async (input, context) => {
      try {
        const { supabase, user } = exigirCuentaInterna(context);
        return await crearSolicitudPrivacidad(supabase, input, user.id);
      } catch (error) { throw comoActionError(error); }
    },
  }),
  resolver: defineAction({
    accept: 'form',
    input: resolverSolicitudPrivacidadSchema,
    handler: async (input, context) => {
      try {
        const { supabase } = exigirCuentaInterna(context);
        return await resolverSolicitudPrivacidad(supabase, input);
      } catch (error) { throw comoActionError(error); }
    },
  }),
};
