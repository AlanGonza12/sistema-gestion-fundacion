import { ActionError, defineAction, type ActionAPIContext } from 'astro:actions';
import { ROLES_INTERNOS } from '@/lib/constants';
import { comoActionError } from './_admin';
import {
  actualizarResultadoIndicadorSchema,
  asociarIndicadorSchema,
  quitarIndicadorSchema,
} from '@/modules/indicadores/schemas';
import {
  actualizarResultadoIndicador,
  asociarIndicador,
  quitarIndicador,
} from '@/modules/indicadores/mutations';

function exigirCuentaInterna(context: ActionAPIContext) {
  const { user, rol, supabase } = context.locals;
  if (!user) throw new ActionError({ code: 'UNAUTHORIZED', message: 'Sesión requerida.' });
  if (!rol || !ROLES_INTERNOS.includes(rol)) {
    throw new ActionError({ code: 'FORBIDDEN', message: 'Solo el personal interno puede gestionar Indicadores.' });
  }
  return supabase;
}

export const indicadoresActions = {
  asociar: defineAction({
    accept: 'form',
    input: asociarIndicadorSchema,
    handler: async (input, context) => {
      try { return await asociarIndicador(exigirCuentaInterna(context), input); }
      catch (error) { throw comoActionError(error); }
    },
  }),
  resultado: defineAction({
    accept: 'form',
    input: actualizarResultadoIndicadorSchema,
    handler: async (input, context) => {
      try { return await actualizarResultadoIndicador(exigirCuentaInterna(context), input); }
      catch (error) { throw comoActionError(error); }
    },
  }),
  quitar: defineAction({
    accept: 'form',
    input: quitarIndicadorSchema,
    handler: async (input, context) => {
      try { return await quitarIndicador(exigirCuentaInterna(context), input); }
      catch (error) { throw comoActionError(error); }
    },
  }),
};

