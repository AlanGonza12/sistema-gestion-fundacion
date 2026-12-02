import type { AstroCookies } from 'astro';
import { z } from 'zod';
import { crearCorreoInvitados } from './correo';
import { decidirSolicitudInvitado, reenviarAccesoInvitado, revocarAccesoInvitado, solicitarAccesoInvitado } from './mutations';
import { clienteAdministradorInvitados, crearClienteInvitados, crearRepositorioInvitados } from './persistencia';
import { consumirEnlaceInvitado } from './sesion';
import { COOKIE_INVITADO } from './secretos';
import { ErrorInvitados } from './errores';
import { gestionarAccesoInvitadoSchema, solicitudInvitadoSchema } from './schemas';

export type ContextoInvitados = { request: Request; url: URL; cookies: AstroCookies; locals: App.Locals };
export function exigirOrigenInvitados(context: Pick<ContextoInvitados, 'request' | 'url'>) {
  if (context.request.method !== 'POST' || context.request.headers.get('origin') !== context.url.origin) {
    throw new ErrorInvitados('Solicitud no autorizada.', 403);
  }
}
export function exigirAdministradorInvitados(locals: App.Locals) {
  if (!locals.user) throw new ErrorInvitados('Sesión requerida.', 401);
  if (locals.rol !== 'administrador') throw new ErrorInvitados('Solo el Administrador puede gestionar Invitados.', 403);
}

export async function registrarSolicitudInvitadoHttp(context: ContextoInvitados, input: unknown) {
  exigirOrigenInvitados(context);
  return solicitarAccesoInvitado(crearRepositorioInvitados(crearClienteInvitados()), solicitudInvitadoSchema.parse(input));
}

export const operacionInvitadoSchema = z.enum(['aprobar', 'rechazar', 'reenviar', 'revocar']);
export async function gestionarInvitadoHttp(context: ContextoInvitados, operacion: unknown, input: unknown) {
  exigirOrigenInvitados(context);
  exigirAdministradorInvitados(context.locals);
  const op = operacionInvitadoSchema.parse(operacion);
  const repo = crearRepositorioInvitados(await clienteAdministradorInvitados(context.locals.supabase));
  const correo = crearCorreoInvitados(import.meta.env.RESEND_API_KEY, import.meta.env.EMAIL_FROM);
  if (op === 'revocar') return revocarAccesoInvitado(repo, input);
  if (op === 'reenviar') return reenviarAccesoInvitado(repo, correo, input, import.meta.env.PUBLIC_SITE_URL);
  const solicitud = gestionarAccesoInvitadoSchema.parse(input);
  return decidirSolicitudInvitado(repo, correo, { ...solicitud, decision: op }, import.meta.env.PUBLIC_SITE_URL);
}

export async function consumirEnlaceInvitadoHttp(context: ContextoInvitados, input: unknown) {
  exigirOrigenInvitados(context);
  const { sesion, secretoSesion } = await consumirEnlaceInvitado(crearClienteInvitados(), input);
  context.cookies.set(COOKIE_INVITADO, secretoSesion, { path: '/invitado', httpOnly: true,
    secure: context.url.protocol === 'https:', sameSite: 'lax', expires: new Date(sesion.vencimiento) });
  // Ni el secreto ni la identidad declarada vuelven en el JSON de la Action.
  return { redirectTo: '/invitado' };
}

export function presentarErrorInvitados(error: unknown) {
  if (error instanceof ErrorInvitados) return { mensaje: error.message, status: error.status };
  if (error instanceof z.ZodError) return { mensaje: error.issues[0]?.message ?? 'Revisa los datos.', status: 400 };
  return { mensaje: 'No se pudo completar la operación. Intenta más tarde.', status: 503 };
}
export function cabecerasInvitados(headers: Headers) {
  for (const nombre of ['Cache-Control', 'CDN-Cache-Control', 'Vercel-CDN-Cache-Control']) headers.set(nombre, 'no-store');
  // Los POST nativos conservan Origin; no-referrer lo convierte en null en Chromium.
  // Fuera del sitio no se transmite Referer y el secreto nunca forma parte de la ruta.
  headers.set('Referrer-Policy', 'same-origin');
  headers.set('X-Robots-Tag', 'noindex, nofollow');
}
