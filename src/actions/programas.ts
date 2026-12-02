import { defineAction } from 'astro:actions';
import { comoActionError, exigirAdministrador } from './_admin';
import {
  actualizarProgramaSchema,
  cambiarEstadoProgramaSchema,
  crearProgramaSchema,
} from '@/modules/programas/schemas';
import {
  actualizarPrograma,
  cambiarEstadoPrograma,
  crearPrograma,
} from '@/modules/programas/mutations';

/** Administracion de Programas Institucionales (RF13-RF15, RF72-RF73). */
export const programasActions = {
  crear: defineAction({
    accept: 'form',
    input: crearProgramaSchema,
    handler: async (input, context) => {
      const { supabase } = exigirAdministrador(context);
      try {
        return { id: await crearPrograma(supabase, input) };
      } catch (error) {
        throw comoActionError(error);
      }
    },
  }),

  actualizar: defineAction({
    accept: 'form',
    input: actualizarProgramaSchema,
    handler: async (input, context) => {
      const { supabase } = exigirAdministrador(context);
      try {
        return { id: await actualizarPrograma(supabase, input) };
      } catch (error) {
        throw comoActionError(error);
      }
    },
  }),

  cambiarEstado: defineAction({
    accept: 'form',
    input: cambiarEstadoProgramaSchema,
    handler: async (input, context) => {
      const { supabase } = exigirAdministrador(context);
      try {
        return await cambiarEstadoPrograma(supabase, input);
      } catch (error) {
        throw comoActionError(error);
      }
    },
  }),
};
