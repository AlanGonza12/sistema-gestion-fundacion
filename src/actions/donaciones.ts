import { ActionError, defineAction, type ActionAPIContext } from 'astro:actions';
import { ROLES_INTERNOS } from '@/lib/constants';
import { actualizarDonacionSchema, asociarRespaldoSchema, donacionSchema } from '@/modules/donaciones/schemas';
import { actualizarDonacion, crearDonacion } from '@/modules/donaciones/mutations';
import { asociarRespaldo } from '@/modules/donaciones/respaldos';
import { comoActionError } from './_admin';

function sesion(context: ActionAPIContext) {
  const { user, rol, supabase } = context.locals;
  if (!user) throw new ActionError({ code: 'UNAUTHORIZED', message: 'Sesión requerida.' });
  if (!rol || !ROLES_INTERNOS.includes(rol)) throw new ActionError({ code: 'FORBIDDEN', message: 'Solo el personal interno puede gestionar Donaciones.' });
  return { supabase, usuarioId: user.id };
}

export const donacionesActions = {
  crear: defineAction({
    input: donacionSchema,
    handler: async (input, context) => {
      const { supabase, usuarioId } = sesion(context);
      try { return await crearDonacion(supabase, input, usuarioId); }
      catch (error) { throw comoActionError(error); }
    },
  }),
  actualizar: defineAction({
    input: actualizarDonacionSchema,
    handler: async (input, context) => {
      const { supabase } = sesion(context);
      try { return await actualizarDonacion(supabase, input); }
      catch (error) { throw comoActionError(error); }
    },
  }),
  asociarRespaldo: defineAction({
    input: asociarRespaldoSchema,
    handler: async (input, context) => {
      const { supabase, usuarioId } = sesion(context);
      try { return await asociarRespaldo(supabase, input, usuarioId); }
      catch (error) { throw comoActionError(error); }
    },
  }),
};
