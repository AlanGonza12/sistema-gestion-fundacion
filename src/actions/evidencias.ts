import { ActionError, defineAction, type ActionAPIContext } from 'astro:actions';
import { ROLES_INTERNOS } from '@/lib/constants';
import { comoActionError } from './_admin';
import {
  actualizarEvidenciaSchema,
  crearEvidenciaSchema,
  declararConsentimientoSchema,
  idEvidenciaSchema,
} from '@/modules/evidencias/schemas';
import {
  actualizarEvidencia,
  archivarEvidencia,
  crearEvidencia,
  declararConsentimiento,
} from '@/modules/evidencias/mutations';

function exigirCuentaInterna(context: ActionAPIContext) {
  const { user, rol, supabase } = context.locals;
  if (!user) throw new ActionError({ code: 'UNAUTHORIZED', message: 'Sesión requerida.' });
  if (!rol || !ROLES_INTERNOS.includes(rol)) {
    throw new ActionError({ code: 'FORBIDDEN', message: 'Solo el personal interno puede gestionar Evidencias.' });
  }
  return supabase;
}

export const evidenciasActions = {
  crear: defineAction({
    accept: 'form',
    input: crearEvidenciaSchema,
    handler: async (input, context) => {
      try { return await crearEvidencia(exigirCuentaInterna(context), input); }
      catch (error) { throw comoActionError(error); }
    },
  }),
  actualizar: defineAction({
    accept: 'form',
    input: actualizarEvidenciaSchema,
    handler: async (input, context) => {
      try { return await actualizarEvidencia(exigirCuentaInterna(context), input); }
      catch (error) { throw comoActionError(error); }
    },
  }),
  declararConsentimiento: defineAction({
    accept: 'form',
    input: declararConsentimientoSchema,
    handler: async (input, context) => {
      try {
        const supabase = exigirCuentaInterna(context);
        return await declararConsentimiento(supabase, input, context.locals.user!.id);
      }
      catch (error) { throw comoActionError(error); }
    },
  }),
  archivar: defineAction({
    accept: 'form',
    input: idEvidenciaSchema,
    handler: async (input, context) => {
      try { return await archivarEvidencia(exigirCuentaInterna(context), input.id); }
      catch (error) { throw comoActionError(error); }
    },
  }),
};

