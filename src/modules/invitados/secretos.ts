import { createHash, randomBytes, randomUUID } from 'node:crypto';
import { secretoInvitadoSchema } from './schemas';

export const COOKIE_INVITADO = 'fge_invitado';
export function generarSecretoInvitado() { return randomBytes(32).toString('hex'); }
export function hashSecretoInvitado(secreto: string) {
  return createHash('sha256').update(secretoInvitadoSchema.parse(secreto)).digest('hex');
}
export function nuevaEmisionInvitado() {
  const token = generarSecretoInvitado();
  return { token, tokenHash: hashSecretoInvitado(token), emisionId: randomUUID() };
}

/** El fragmento no se envía en HTTP ni en el Referer de la primera navegación. */
export function enlaceInvitado(siteUrl: string, token: string) {
  const base = new URL(siteUrl);
  if (!['https:', 'http:'].includes(base.protocol) || base.username || base.password) {
    throw new Error('La URL del sitio no es válida.');
  }
  const url = new URL('/invitado/entrar', base);
  url.hash = new URLSearchParams({ token: secretoInvitadoSchema.parse(token) }).toString();
  return url.href;
}
