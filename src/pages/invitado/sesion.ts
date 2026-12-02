import type { APIRoute } from 'astro';
import { consultarSesionInvitado } from '@/modules/invitados/sesion';
import { crearClienteInvitados } from '@/modules/invitados/persistencia';
import { COOKIE_INVITADO } from '@/modules/invitados/secretos';
import { presentarErrorInvitados } from '@/modules/invitados/http';
export const prerender = false;
export const GET: APIRoute = async ({ cookies }) => {
  try {
    await consultarSesionInvitado(crearClienteInvitados(), cookies.get(COOKIE_INVITADO)?.value);
    return new Response(null, { status: 204 });
  } catch (error) {
    const { status } = presentarErrorInvitados(error);
    if (status === 401 || status === 403) cookies.delete(COOKIE_INVITADO, { path: '/invitado' });
    return new Response(null, { status });
  }
};
