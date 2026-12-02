import { defineAction } from 'astro:actions';
import {
  altaCoordinadorSchema,
  cambiarEstadoUsuarioSchema,
  modificarCoordinadorSchema,
} from '@/modules/usuarios/schemas';
import {
  cambiarEstadoUsuario,
  crearCoordinador,
  modificarCoordinador,
} from '@/modules/usuarios/mutations';
import { comoActionError, exigirAdministrador } from './_admin';

/** Cuentas de Coordinador (RF03, RF68). Capa delgada: valida sesion y delega. */
export const usuariosActions = {
  crear: defineAction({
    accept: 'form',
    input: altaCoordinadorSchema,
    handler: async (input, context) => {
      const { supabase } = exigirAdministrador(context);
      try {
        return await crearCoordinador(supabase, input);
      } catch (error) {
        throw comoActionError(error);
      }
    },
  }),

  modificar: defineAction({
    accept: 'form',
    input: modificarCoordinadorSchema,
    handler: async (input, context) => {
      const { supabase } = exigirAdministrador(context);
      try {
        return await modificarCoordinador(supabase, input);
      } catch (error) {
        throw comoActionError(error);
      }
    },
  }),

  cambiarEstado: defineAction({
    accept: 'form',
    input: cambiarEstadoUsuarioSchema,
    handler: async (input, context) => {
      const { supabase } = exigirAdministrador(context);
      try {
        return await cambiarEstadoUsuario(supabase, input);
      } catch (error) {
        throw comoActionError(error);
      }
    },
  }),
};
