import { defineAction } from 'astro:actions';
import {
  extenderCoberturaSchema,
  otorgarCoberturaSchema,
  revocarCoberturaSchema,
} from '@/modules/coberturas-temporales/schemas';
import {
  extenderCobertura,
  otorgarCobertura,
  revocarCobertura,
} from '@/modules/coberturas-temporales/mutations';
import { comoActionError, exigirAdministrador } from './_admin';

/** Coberturas temporales (RF06, RF08, RF66, RF67). Capa delgada: valida sesion y delega. */
export const coberturasActions = {
  otorgar: defineAction({
    accept: 'form',
    input: otorgarCoberturaSchema,
    handler: async (input, context) => {
      const { supabase, user } = exigirAdministrador(context);
      try {
        return await otorgarCobertura(supabase, input, user.id);
      } catch (error) {
        throw comoActionError(error);
      }
    },
  }),

  extender: defineAction({
    accept: 'form',
    input: extenderCoberturaSchema,
    handler: async (input, context) => {
      const { supabase } = exigirAdministrador(context);
      try {
        return await extenderCobertura(supabase, input);
      } catch (error) {
        throw comoActionError(error);
      }
    },
  }),

  revocar: defineAction({
    accept: 'form',
    input: revocarCoberturaSchema,
    handler: async (input, context) => {
      const { supabase } = exigirAdministrador(context);
      try {
        return await revocarCobertura(supabase, input);
      } catch (error) {
        throw comoActionError(error);
      }
    },
  }),
};
