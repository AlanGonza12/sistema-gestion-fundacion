import type { APIRoute } from 'astro';
import { cerrarSesion } from '@/modules/auth/session';
import { registrarLogout } from '@/modules/auth/seguridad';
import { parseCookieHeader } from '@supabase/ssr';

export const prerender = false;

function obtenerContextoSeguridad(request: Request) {
  const forwardedFor = request.headers.get('x-forwarded-for');
  const ip = forwardedFor?.split(',')[0]?.trim()
    ?? request.headers.get('x-real-ip')
    ?? null;

  return {
    ip,
    userAgent: request.headers.get('user-agent'),
  };
}

export const GET: APIRoute = async ({ locals, redirect, request, cookies }) => {
  try {
    await registrarLogout(
      locals.supabase,
      locals.user?.email ?? null,
      locals.user?.id ?? null,
      obtenerContextoSeguridad(request)
    );
  } catch (error) {
    console.error('[auth] No se pudo registrar el cierre de sesion:', error);
  }

  try {
    // El cierre local debe ocurrir aunque el registro de auditoria falle.
    await cerrarSesion(locals.supabase);
  } catch (error) {
    console.error('[auth] No se pudo cerrar sesion:', error);
  } finally {
    // Incluso si Auth no responde, el navegador no conserva las credenciales
    // de esta sesión. Incluye todas las partes de una cookie fragmentada.
    for (const { name } of parseCookieHeader(request.headers.get('cookie') ?? '')) {
      if (/^sb-.+-auth-token(?:\.\d+)?$/.test(name)) cookies.delete(name, { path: '/' });
    }
  }

  return redirect('/login');
};
