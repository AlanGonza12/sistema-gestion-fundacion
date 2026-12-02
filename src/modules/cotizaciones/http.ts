import type { AstroCookies } from 'astro';
import { z } from 'zod';
import { crearClientePublico } from '@/lib/supabase/publico';
import { actualizarCotizacion, crearSolicitudCarrito, crearSolicitudCotizacion } from './persistencia';
import { ErrorCotizaciones } from './errores';
import { actualizarCotizacionSchema, solicitudCarritoSchema, solicitudCotizacionSchema } from './schemas';
import { crearCorreoCotizaciones, type SolicitudCorreoCotizacion } from './correo';

export type ContextoCotizaciones = { request: Request; url: URL; cookies: AstroCookies; locals: App.Locals };
export function exigirOrigenCotizaciones(context: Pick<ContextoCotizaciones, 'request' | 'url'>) {
  if (context.request.method !== 'POST' || context.request.headers.get('origin') !== context.url.origin) throw new ErrorCotizaciones('Solicitud no autorizada.', 403);
}
export function exigirGestionCotizaciones(locals: App.Locals) {
  if (!locals.user) throw new ErrorCotizaciones('Sesión requerida.', 401);
  if (locals.rol !== 'administrador' && locals.rol !== 'coordinador') throw new ErrorCotizaciones('No tienes permiso para gestionar cotizaciones.', 403);
}

function destinatarioPorPais(codigo: string) {
  try {
    const mapa = JSON.parse(import.meta.env.COTIZACIONES_DESTINATARIOS || '{}') as Record<string, unknown>;
    return typeof mapa[codigo] === 'string' ? mapa[codigo] : undefined;
  } catch { return undefined; }
}

type EstadoCorreo = 'enviado' | 'no_configurado' | 'fallido';

async function intentarEnvio(enviar: () => Promise<unknown>): Promise<EstadoCorreo> {
  try { await enviar(); return 'enviado'; }
  catch { return 'fallido'; }
}

async function enviarCorreosCotizacion(paisCodigo: string, solicitud: SolicitudCorreoCotizacion) {
  if (!import.meta.env.RESEND_API_KEY || !import.meta.env.EMAIL_FROM) {
    return { estadoCorreo: 'no_configurado' as const, estadoAcuse: 'no_configurado' as const };
  }
  const destinatario = destinatarioPorPais(paisCodigo);
  const correo = crearCorreoCotizaciones(import.meta.env.RESEND_API_KEY, import.meta.env.EMAIL_FROM);
  const [estadoCorreo, estadoAcuse] = await Promise.all([
    destinatario ? intentarEnvio(() => correo.enviar({ destinatario, solicitud })) : Promise.resolve<EstadoCorreo>('no_configurado'),
    intentarEnvio(() => correo.enviarAcuse(solicitud)),
  ]);
  return { estadoCorreo, estadoAcuse };
}

export async function registrarCotizacionHttp(context: ContextoCotizaciones, input: unknown) {
  exigirOrigenCotizaciones(context);
  const solicitud = solicitudCotizacionSchema.parse(input);
  const creada = await crearSolicitudCotizacion(crearClientePublico(), solicitud);
  const correos = await enviarCorreosCotizacion(creada.paisCodigo, { ...solicitud, id: creada.id });
  return { ok: true as const, id: creada.id, ...correos };
}

export async function registrarCotizacionCarritoHttp(context: ContextoCotizaciones, input: unknown) {
  exigirOrigenCotizaciones(context);
  const solicitud = solicitudCarritoSchema.parse(input);
  const creada = await crearSolicitudCarrito(crearClientePublico(), solicitud);
  const correos = await enviarCorreosCotizacion(creada.paisCodigo, {
    id: creada.id, remitenteNombre: solicitud.remitenteNombre, remitenteEmail: solicitud.remitenteEmail,
    producto: creada.resumen, mensaje: solicitud.mensaje, cantidadEstimada: creada.cantidad,
  });
  return { ok: true as const, id: creada.id, ...correos };
}

export async function gestionarCotizacionHttp(context: ContextoCotizaciones, input: unknown) {
  exigirOrigenCotizaciones(context); exigirGestionCotizaciones(context.locals);
  const datos = actualizarCotizacionSchema.parse(input);
  return actualizarCotizacion(context.locals.supabase, datos.cotizacionId, datos.estado);
}

export function presentarErrorCotizaciones(error: unknown) {
  if (error instanceof ErrorCotizaciones) return { mensaje: error.message, status: error.status };
  if (error instanceof z.ZodError) return { mensaje: error.issues[0]?.message ?? 'Revisa los datos.', status: 400 };
  return { mensaje: 'No se pudo completar la operación. Intenta más tarde.', status: 503 };
}

export function cabecerasCotizaciones(headers: Headers) {
  headers.set('Cache-Control', 'no-store'); headers.set('Referrer-Policy', 'same-origin'); headers.set('X-Robots-Tag', 'noindex, nofollow');
}
