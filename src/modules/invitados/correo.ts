import { Resend } from 'resend';
import type { CorreoInvitados } from './contratos';
import { ErrorInvitados } from './errores';

/** RF10: texto plano, destinatario persistido y un intento identificable por emisión. */
export function contenidoCorreoInvitado(nombre: string, enlace: string) {
  return {
    subject: 'Tu acceso de consulta a Fundación Gestionar Esperanzas',
    text: `Hola, ${nombre}.\n\nTu solicitud fue aprobada. Abre este enlace para iniciar tu acceso de consulta:\n${enlace}\n\nEl enlace se utiliza una sola vez. Tu sesión durará 24 horas desde el primer ingreso y puede ser revocada por el Administrador.\n\nSi no solicitaste este acceso, ignora este correo.`,
  };
}

export function crearCorreoInvitados(apiKey: string | undefined, remitente: string | undefined): CorreoInvitados {
  return {
    async enviar(input) {
      if (!apiKey || !remitente) throw new ErrorInvitados('El correo no está configurado.', 503);
      const { data, error } = await new Resend(apiKey).emails.send({
        from: remitente, to: input.correo, ...contenidoCorreoInvitado(input.nombre, input.enlace),
      }, { idempotencyKey: `invitados/${input.emisionId}` });
      if (error || !data?.id) throw new ErrorInvitados('No se pudo enviar el correo.', 503);
      return { id: data.id };
    },
  };
}
