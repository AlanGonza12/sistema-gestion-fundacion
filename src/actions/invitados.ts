import { ActionError, defineAction } from 'astro:actions';
import { consumirEnlaceInvitadoSchema, decisionInvitadoSchema, gestionarAccesoInvitadoSchema,
  solicitudInvitadoSchema } from '@/modules/invitados/schemas';
import { consumirEnlaceInvitadoHttp, gestionarInvitadoHttp, presentarErrorInvitados,
  registrarSolicitudInvitadoHttp } from '@/modules/invitados/http';

async function comoActionInvitados<T>(operacion: () => Promise<T>): Promise<T> {
  try { return await operacion(); } catch (error) {
    const { mensaje, status } = presentarErrorInvitados(error);
    const codes = { 400: 'BAD_REQUEST', 401: 'UNAUTHORIZED', 403: 'FORBIDDEN', 409: 'CONFLICT', 503: 'SERVICE_UNAVAILABLE' } as const;
    throw new ActionError({ code: codes[status as keyof typeof codes] ?? 'INTERNAL_SERVER_ERROR', message: mensaje });
  }
}

/** S5-T02: mismo contrato HTTP para formularios y Actions registradas como invitados. */
export const invitadosActions = {
  solicitar: defineAction({ accept: 'form', input: solicitudInvitadoSchema,
    handler: (input, context) => comoActionInvitados(() => registrarSolicitudInvitadoHttp(context, input)) }),
  decidir: defineAction({ accept: 'form', input: decisionInvitadoSchema,
    handler: (input, context) => comoActionInvitados(() => gestionarInvitadoHttp(context, input.decision, input)) }),
  reenviar: defineAction({ accept: 'form', input: gestionarAccesoInvitadoSchema,
    handler: (input, context) => comoActionInvitados(() => gestionarInvitadoHttp(context, 'reenviar', input)) }),
  revocar: defineAction({ accept: 'form', input: gestionarAccesoInvitadoSchema,
    handler: (input, context) => comoActionInvitados(() => gestionarInvitadoHttp(context, 'revocar', input)) }),
  consumir: defineAction({ accept: 'form', input: consumirEnlaceInvitadoSchema,
    handler: (input, context) => comoActionInvitados(() => consumirEnlaceInvitadoHttp(context, input)) }),
};
