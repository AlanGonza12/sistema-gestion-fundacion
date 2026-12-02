import { ActionError, defineAction, type ActionAPIContext } from 'astro:actions';
import { z } from 'zod';
import { ROLES_INTERNOS } from '@/lib/constants';
import { comoActionError } from './_admin';
import { organizacionSchema, organizacionUpdateSchema } from '@/modules/organizaciones/schemas';
import {
  actualizarOrganizacion,
  archivarOrganizacion,
  crearOrganizacion,
  reactivarOrganizacion,
} from '@/modules/organizaciones/mutations';

/**
 * Solo las cuentas internas escriben Organizaciones. RLS lo rechaza igual
 * para el Invitado; esto responde con un 403 claro (RNF38).
 */
function exigirCuentaInterna(context: ActionAPIContext) {
  const { user, rol, supabase } = context.locals;
  if (!user) throw new ActionError({ code: 'UNAUTHORIZED', message: 'Sesión requerida.' });
  if (!rol || !ROLES_INTERNOS.includes(rol)) {
    throw new ActionError({ code: 'FORBIDDEN', message: 'Esta cuenta solo puede consultar la información.' });
  }
  return supabase;
}

const porId = z.object({ id: z.uuid() });

/** Organizaciones: inscripcion, edicion y archivo historico (HU09, HU10). */
export const organizacionesActions = {
  // JSON y no formulario: la ficha lleva contactos anidados (RF22).
  crear: defineAction({
    accept: 'json',
    input: organizacionSchema,
    handler: async (input, context) => {
      const supabase = exigirCuentaInterna(context);
      try {
        return await crearOrganizacion(supabase, input);
      } catch (error) {
        throw comoActionError(error);
      }
    },
  }),

  actualizar: defineAction({
    accept: 'json',
    input: organizacionUpdateSchema,
    handler: async (input, context) => {
      const supabase = exigirCuentaInterna(context);
      try {
        await actualizarOrganizacion(supabase, input);
        return { ok: true };
      } catch (error) {
        throw comoActionError(error);
      }
    },
  }),

  archivar: defineAction({
    accept: 'json',
    input: porId,
    handler: async ({ id }, context) => {
      const supabase = exigirCuentaInterna(context);
      try {
        await archivarOrganizacion(supabase, id);
        return { ok: true };
      } catch (error) {
        throw comoActionError(error);
      }
    },
  }),

  reactivar: defineAction({
    accept: 'json',
    input: porId,
    handler: async ({ id }, context) => {
      const supabase = exigirCuentaInterna(context);
      try {
        await reactivarOrganizacion(supabase, id);
        return { ok: true };
      } catch (error) {
        throw comoActionError(error);
      }
    },
  }),
};
