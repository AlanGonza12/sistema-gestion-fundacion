import { ActionError, defineAction } from 'astro:actions';
import { comoActionError } from './_admin';
import { crearPlanSchema, cambiarProgramaPlanSchema } from '@/modules/planes/schemas';
import { crearPlan, cambiarProgramaPlan } from '@/modules/planes/mutations';

export const planesActions = {
  cambiarPrograma: defineAction({
    accept: 'form', input: cambiarProgramaPlanSchema,
    handler: async (input, context) => {
      if (!context.locals.user) throw new ActionError({ code: 'UNAUTHORIZED', message: 'Sesión requerida.' });
      try { return { version: await cambiarProgramaPlan(context.locals.supabase, input) }; }
      catch (error) { throw comoActionError(error); }
    },
  }),
  crear: defineAction({
    accept: 'form',
    input: crearPlanSchema,
    handler: async (input, context) => {
      if (!context.locals.user) {
        throw new ActionError({ code: 'UNAUTHORIZED', message: 'Sesión requerida.' });
      }
      try {
        return { id: await crearPlan(context.locals.supabase, input) };
      } catch (error) {
        throw comoActionError(error);
      }
    },
  }),
};
