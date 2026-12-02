import { defineMiddleware } from 'astro:middleware';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { consultarContextoSesion } from '@/modules/auth/contexto-peticion';
import { esRutaPublica, resolverRedireccionAcceso } from '@/modules/auth/rutas';
import { protegerRespuestaPrivada } from '@/modules/auth/cache-privada';
import {
  PAIS_ACTIVO_COOKIE,
  seleccionarPaisActivo,
} from '@/modules/paises/contexto';

/**
 * Middleware de sesion y control de acceso por ruta.
 *
 * IMPORTANTE: esto NO es la frontera de seguridad del sistema.
 * La autorizacion real vive en las politicas RLS de PostgreSQL (RNF38).
 * Aqui solo se resuelve la experiencia de usuario: a quien se redirige y que
 * se le muestra. Nunca asumir en una pagina que "el middleware ya valido el
 * pais".
 *
 * RF95: toda peticion no autenticada al sistema de gestion se redirige a la
 * pantalla de acceso sin revelar la existencia ni el contenido del registro.
 */

export const onRequest = defineMiddleware(async (context, next) => {
  const { request, cookies, url, redirect, locals } = context;
  const { pathname } = url;

  // Las rutas prerenderizadas (sitio publico, RF92) se generan en tiempo de
  // build, donde no hay peticion ni sesion. Crear un cliente Supabase ahi
  // rompe el build y ademas no tiene sentido: son paginas sin datos personales.
  if (context.isPrerendered) {
    return next();
  }

  const supabase = createSupabaseServerClient(request, cookies);
  locals.supabase = supabase;

  // Si Supabase no responde (sin `supabase start`, red caida, credenciales
  // ausentes) se trata al visitante como anonimo en vez de devolver 500. Asi
  // el sitio publico y /login siguen funcionando; las rutas protegidas
  // simplemente redirigen al login.
  let user = null;
  let perfil: Awaited<ReturnType<typeof consultarContextoSesion>>['perfil'] = null;
  let paises: Awaited<ReturnType<typeof consultarContextoSesion>>['paises'] = [];
  locals.sesionNoDisponible = false;
  try {
    const contextoSesion = await consultarContextoSesion(supabase);
    user = contextoSesion.user;
    perfil = contextoSesion.perfil;
    paises = contextoSesion.paises;
    locals.sesionNoDisponible = 'noDisponible' in contextoSesion && contextoSesion.noDisponible === true;
  } catch (error) {
    locals.sesionNoDisponible = true;
    console.error('[middleware] No se pudo resolver la sesión:', error);
  }

  locals.user = user ?? null;
  locals.rol = null;
  locals.paisId = null;
  locals.paisActivoId = null;
  locals.paises = [];

  if (user) {
    // Sin respaldo en app_metadata: los claims del JWT sobreviven a la
    // desactivacion de la cuenta, asi que una cuenta dada de baja seguiria
    // presentandose con su rol hasta que el token expire (RF03).
    locals.rol = perfil?.rol ?? null;
    locals.paisId = perfil?.pais_id ?? null;

    // RF18: el selector de pais es del Administrador y de los Coordinadores.
    // Elegir un pais decide que se consulta, nunca que se puede modificar.
    if (perfil?.rol === 'administrador' || perfil?.rol === 'coordinador') {
      locals.paises = paises;
      locals.paisActivoId = seleccionarPaisActivo(
        locals.paises,
        cookies.get(PAIS_ACTIVO_COOKIE)?.value,
        perfil.pais_id
      );

      if (locals.paisActivoId) {
        cookies.set(PAIS_ACTIVO_COOKIE, locals.paisActivoId, {
          path: '/',
          httpOnly: true,
          sameSite: 'lax',
          secure: import.meta.env.PROD,
        });
      } else {
        cookies.delete(PAIS_ACTIVO_COOKIE, { path: '/' });
      }
    }
  }

  const destino = resolverRedireccionAcceso({
    pathname,
    method: request.method,
    autenticado: Boolean(user),
    rol: locals.rol,
  });

  if (destino) return protegerRespuestaPrivada(redirect(destino));

  if (
    !esRutaPublica(pathname) &&
    !pathname.startsWith('/app') &&
    !pathname.startsWith('/admin')
  ) {
    // Rutas no clasificadas: dejar pasar, Astro resuelve el 404.
  }

  return protegerRespuestaPrivada(await next());
});
