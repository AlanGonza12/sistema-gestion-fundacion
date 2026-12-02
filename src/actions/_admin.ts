import { ActionError, type ActionAPIContext } from 'astro:actions';
import { ROLES } from '@/lib/constants';
import { ConflictoEdicionError } from '@/lib/concurrencia';

/**
 * Guardas comunes de las Actions de administracion (RF03, RF04, RF06).
 *
 * Esto no es la frontera de seguridad: la autorizacion real vive en RLS
 * (RNF38). Aqui solo se evita llegar a la base con una peticion que va a
 * fallar de todos modos, para responder con un mensaje claro.
 */
export function exigirAdministrador(context: ActionAPIContext) {
  const { supabase, user, rol } = context.locals;

  if (!user) {
    throw new ActionError({ code: 'UNAUTHORIZED', message: 'Sesión requerida.' });
  }

  if (rol !== ROLES.ADMINISTRADOR) {
    throw new ActionError({
      code: 'FORBIDDEN',
      message: 'Solo el Administrador del Sistema puede realizar esta operación.',
    });
  }

  return { supabase, user };
}

/** Convierte un error del modulo en una respuesta de Action legible. */
export function comoActionError(error: unknown): ActionError {
  if (error instanceof ActionError) return error;
  // RNF22: el segundo en guardar recibe una advertencia, no un error generico.
  if (error instanceof ConflictoEdicionError) {
    return new ActionError({ code: 'CONFLICT', message: error.message });
  }
  const message = error instanceof Error ? error.message : 'No se pudo completar la operación.';
  return new ActionError({ code: 'BAD_REQUEST', message });
}
