import type { APIRoute } from 'astro';
import { z } from 'zod';
import { COOKIE_INVITADO } from '@/modules/invitados/secretos';
import { secretoInvitadoSchema } from '@/modules/invitados/schemas';
import { crearClienteInvitados, resultadoRpcInvitados } from '@/modules/invitados/persistencia';
import { exigirOrigenInvitados, presentarErrorInvitados } from '@/modules/invitados/http';
export const prerender = false;
export const POST: APIRoute = async (context) => {
  try {
    exigirOrigenInvitados(context);
    const secreto = context.cookies.get(COOKIE_INVITADO)?.value;
    if (secretoInvitadoSchema.safeParse(secreto).success) {
      await resultadoRpcInvitados(crearClienteInvitados().rpc('cerrar_sesion_invitado', {
        p_sesion: secreto!,
      }), z.literal(true));
    }
    context.cookies.delete(COOKIE_INVITADO, { path: '/invitado' });
    return context.redirect('/solicitar-acceso', 303);
  } catch (error) {
    const r = presentarErrorInvitados(error);
    return new Response(r.mensaje, { status: r.status, headers: { 'Cache-Control': 'no-store' } });
  }
};
