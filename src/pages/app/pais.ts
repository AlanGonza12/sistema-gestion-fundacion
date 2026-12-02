import type { APIRoute } from 'astro';
import { normalizarRedirect } from '@/modules/auth/session';
import { PAIS_ACTIVO_COOKIE } from '@/modules/paises/contexto';

/**
 * Cambio del pais consultado desde el selector del encabezado (RF18).
 *
 * Acepta cualquier pais activo, tambien uno de solo consulta: la lectura es
 * multipais (RF05c). La cookie no concede nada; la escritura la decide RLS
 * con puede_escribir_pais() en cada peticion.
 */
export const POST: APIRoute = async ({ request, cookies, locals, redirect }) => {
  const form = await request.formData();
  const paisId = form.get('paisId');
  // Mismo filtro que el login: solo rutas internas. Comprobar solo que empiece
  // con "/" dejaba pasar "/\dominio.externo", que el navegador trata como "//".
  const retorno = normalizarRedirect(
    typeof form.get('retorno') === 'string' ? (form.get('retorno') as string) : undefined
  );

  if (typeof paisId !== 'string' || !locals.paises.some((pais) => pais.id === paisId)) {
    return new Response('País no disponible', { status: 403 });
  }

  cookies.set(PAIS_ACTIVO_COOKIE, paisId, {
    path: '/',
    httpOnly: true,
    sameSite: 'lax',
    secure: import.meta.env.PROD,
  });

  return redirect(retorno, 303);
};
