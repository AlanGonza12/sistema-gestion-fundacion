import { defineAction, ActionError } from 'astro:actions';

import { usuariosActions } from './usuarios';
import { paisesActions } from './paises';
import { coberturasActions } from './coberturas';
import { programasActions } from './programas';
import { planesActions } from './planes';
import { accionesActions } from './acciones';
import { organizacionesActions } from './organizaciones';
import { diagnosticosActions } from './diagnosticos';
import { legalActions } from './legal';

import { actasActions } from './actas';
import { compromisosActions } from './compromisos';
import { donacionesActions } from './donaciones';
import { evidenciasActions } from './evidencias';
import { indicadoresActions } from './indicadores';
import { privacidadActions } from './privacidad';
import { invitadosActions } from './invitados';
import { cotizacionesActions } from './cotizaciones';

import {
  loginSchema,
  solicitarRestablecimientoSchema,
  actualizarPasswordSchema,
} from '@/modules/auth/schemas';

import {
  iniciarSesion,
  MENSAJE_CREDENCIALES_INVALIDAS,
  solicitarRestablecimientoPassword,
  actualizarPasswordRecuperada,
  MENSAJE_RECUPERACION_INVALIDA,
} from '@/modules/auth/session';

import type { ContextoSeguridad } from '@/modules/auth/seguridad';

/**
 * Astro Actions: capa HTTP delgada.
 *
 * REGLA: aqui no va logica de negocio. Una action solo debe
 *   1. verificar que hay sesion
 *   2. delegar en el modulo correspondiente
 *
 * Si un handler supera ~30 lineas, algo se filtro que pertenece a
 * src/modules/ (RNF25: separacion de capas).
 *
 * La validacion la aplica Astro con el schema de Zod antes de entrar
 * al handler, por eso `input` ya llega tipado y limpio.
 */

function obtenerContextoSeguridad(
  request: Request
): ContextoSeguridad {
  const forwardedFor =
    request.headers.get('x-forwarded-for');

  const ip =
    forwardedFor?.split(',')[0]?.trim()
    ?? request.headers.get('x-real-ip')
    ?? null;

  return {
    ip,
    userAgent: request.headers.get('user-agent'),
  };
}

export const server = {
  auth: {
    actualizarPassword: defineAction({
      accept: 'form', input: actualizarPasswordSchema,
      handler: async (input, context) => {
        try {
          return await actualizarPasswordRecuperada(context.locals.supabase, input.password);
        } catch {
          throw new ActionError({ code: 'UNAUTHORIZED', message: MENSAJE_RECUPERACION_INVALIDA });
        }
      },
    }),
    login: defineAction({
      accept: 'form',
      input: loginSchema,

      handler: async (input, context) => {
        try {
          return await iniciarSesion(
            context.locals.supabase,
            input,
            obtenerContextoSeguridad(context.request)
          );
        } catch {
          throw new ActionError({
            code: 'UNAUTHORIZED',
            message: MENSAJE_CREDENCIALES_INVALIDAS,
          });
        }
      },
    }),

    solicitarRestablecimiento: defineAction({
      accept: 'form',
      input: solicitarRestablecimientoSchema,

      handler: async (input, context) => {
        await solicitarRestablecimientoPassword(
          context.locals.supabase,
          input,
          obtenerContextoSeguridad(context.request)
        );

        return {
          ok: true,
        };
      },
    }),
  },

  organizaciones: organizacionesActions,

  diagnosticos: diagnosticosActions,

  /**
   * HU12 · Expediente legal
   *
   * actions.legal.guardar()
   * actions.legal.actualizarEstado()
   * actions.legal.solicitarSubida()
   * actions.legal.confirmarSubida()
   * actions.legal.descargar()
   */
  legal: legalActions,

  usuarios: usuariosActions,
  paises: paisesActions,
  coberturas: coberturasActions,
  programas: programasActions,
  planes: planesActions,
  acciones: accionesActions,
  actas: actasActions,
  compromisos: compromisosActions,
  donaciones: donacionesActions,
  evidencias: evidenciasActions,
  indicadores: indicadoresActions,
  privacidad: privacidadActions,
  invitados: invitadosActions,
  cotizaciones: cotizacionesActions,

  // La seguridad definitiva de estos dominios sigue en las politicas RLS.
};
