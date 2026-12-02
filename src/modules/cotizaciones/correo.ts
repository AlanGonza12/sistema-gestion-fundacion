import { Resend } from 'resend';
import { ErrorCotizaciones } from './errores';

export type CorreoCotizacion = { destinatario: string; solicitud: { id: string; remitenteNombre: string; remitenteEmail: string; producto: string; mensaje: string; cantidadEstimada: number | null } };
export type SolicitudCorreoCotizacion = CorreoCotizacion['solicitud'];

export function contenidoCorreoCotizacion(solicitud: CorreoCotizacion['solicitud']) {
  return { subject: `Nueva solicitud de cotización · ${solicitud.producto}`, text: `Solicitud ${solicitud.id}\n\nRemitente: ${solicitud.remitenteNombre} <${solicitud.remitenteEmail}>\nProducto o servicio: ${solicitud.producto}\nCantidad estimada: ${solicitud.cantidadEstimada ?? 'No indicada'}\n\n${solicitud.mensaje}` };
}

export function crearCorreoCotizaciones(apiKey: string | undefined, remitente: string | undefined) {
  async function enviar(destinatario: string, contenido: { subject: string; text: string }, clave: string) {
    if (!apiKey || !remitente) throw new ErrorCotizaciones('El correo no está configurado.', 503);
    const { data, error } = await new Resend(apiKey).emails.send({ from: remitente, to: destinatario, ...contenido }, { idempotencyKey: clave });
    if (error || !data?.id) throw new ErrorCotizaciones('No se pudo enviar el correo.', 503);
    return { id: data.id };
  }

  return {
    enviar(input: CorreoCotizacion) {
      return enviar(input.destinatario, contenidoCorreoCotizacion(input.solicitud), `cotizaciones/${input.solicitud.id}`);
    },
    enviarAcuse(solicitud: SolicitudCorreoCotizacion) {
      return enviar(solicitud.remitenteEmail, contenidoAcuseCotizacion(solicitud), `cotizaciones/${solicitud.id}/acuse`);
    },
  };
}

export function contenidoAcuseCotizacion(solicitud: SolicitudCorreoCotizacion) {
  return {
    subject: 'Recibimos tu solicitud de cotización · FGE',
    text: `Hola, ${solicitud.remitenteNombre}.\n\nRecibimos tu solicitud de cotización en Fundación Gestionar Esperanzas.\n\nReferencia: ${solicitud.id}\nProductos o servicios: ${solicitud.producto}\nCantidad: ${solicitud.cantidadEstimada ?? 'No indicada'}\n\nEl equipo revisará tu solicitud y se pondrá en contacto contigo a través de los datos que indicaste. Conserva esta referencia para tus consultas.\n\nEste correo confirma la recepción de la solicitud; los precios y las condiciones se acuerdan durante su atención.`,
  };
}
