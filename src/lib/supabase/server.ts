import { createServerClient, parseCookieHeader, type CookieOptions } from '@supabase/ssr';
import type { AstroCookies } from 'astro';
import type { Database } from '@/types/database.types';

/**
 * Cliente Supabase para el servidor, ligado a las cookies de la peticion.
 * Respeta RLS: actua con la identidad del usuario autenticado.
 *
 * Se instancia una vez por peticion desde src/middleware.ts y queda
 * disponible en Astro.locals.supabase.
 *
 * Nota: AstroCookies no expone getAll(), por eso las cookies entrantes se
 * leen del encabezado Cookie de la peticion y las salientes se escriben
 * con AstroCookies.set().
 */
export function createSupabaseServerClient(request: Request, cookies: AstroCookies) {
  const url = import.meta.env.PUBLIC_SUPABASE_URL;
  const anonKey = import.meta.env.PUBLIC_SUPABASE_ANON_KEY;

  if (!url || !anonKey) {
    throw new Error(
      'Faltan PUBLIC_SUPABASE_URL o PUBLIC_SUPABASE_ANON_KEY. ' +
        'Copia .env.example a .env y ejecuta `npm run db:start` para obtener los valores locales.'
    );
  }

  return createServerClient<Database>(url, anonKey, {
    cookies: {
      getAll() {
        return parseCookieHeader(request.headers.get('Cookie') ?? '').map(
          ({ name, value }) => ({ name, value: value ?? '' })
        );
      },
      setAll(cookiesToSet) {
        cookiesToSet.forEach(({ name, value, options }) => {
          cookies.set(name, value, {
            ...(options as CookieOptions),
            path: '/',
            httpOnly: true,
            sameSite: 'lax',
            secure: import.meta.env.PROD,
          });
        });
      },
    },
  });
}
