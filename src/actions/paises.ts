import { defineAction } from 'astro:actions';
import {
  altaPaisSchema,
  cambiarEstadoPaisSchema,
  modificarPaisSchema,
} from '@/modules/paises/schemas';
import { cambiarEstadoPais, crearPais, modificarPais } from '@/modules/paises/mutations';
import { comoActionError, exigirAdministrador } from './_admin';

/** Paises (RF04). Capa delgada: valida sesion y delega. */
export const paisesActions = {
  crear: defineAction({
    accept: 'form',
    input: altaPaisSchema,
    handler: async (input, context) => {
      const { supabase } = exigirAdministrador(context);
      try {
        return await crearPais(supabase, input);
      } catch (error) {
        throw comoActionError(error);
      }
    },
  }),

  modificar: defineAction({
    accept: 'form',
    input: modificarPaisSchema,
    handler: async (input, context) => {
      const { supabase } = exigirAdministrador(context);
      try {
        return await modificarPais(supabase, input);
      } catch (error) {
        throw comoActionError(error);
      }
    },
  }),

  cambiarEstado: defineAction({
    accept: 'form',
    input: cambiarEstadoPaisSchema,
    handler: async (input, context) => {
      const { supabase } = exigirAdministrador(context);
      try {
        return await cambiarEstadoPais(supabase, input);
      } catch (error) {
        throw comoActionError(error);
      }
    },
  }),
};
