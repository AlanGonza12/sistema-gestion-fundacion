import { ActionError, defineAction, type ActionAPIContext } from 'astro:actions';
import { ROLES_INTERNOS } from '@/lib/constants';
import { comoActionError } from './_admin';
import { diagnosticoSchema } from '@/modules/diagnosticos/schemas';
import { guardarDiagnostico } from '@/modules/diagnosticos/mutations';

function exigirCuentaInterna(context: ActionAPIContext) {
  const { user, rol, supabase } = context.locals;
  if (!user) throw new ActionError({ code: 'UNAUTHORIZED', message: 'Sesión requerida.' });
  if (!rol || !ROLES_INTERNOS.includes(rol)) {
    throw new ActionError({ code: 'FORBIDDEN', message: 'Esta cuenta solo puede consultar la información.' });
  }
  return supabase;
}

export const diagnosticosActions = {
  guardar: defineAction({
    accept: 'json',
    input: diagnosticoSchema,
    handler: async (input, context) => {
      const supabase = exigirCuentaInterna(context);
      try {
        await guardarDiagnostico(supabase, input, context.locals.user!.id);
        return { ok: true };
      } catch (error) {
        throw comoActionError(error);
      }
    },
  }),
};
