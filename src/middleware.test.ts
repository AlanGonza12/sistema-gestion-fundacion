import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('astro:middleware', () => ({
  defineMiddleware: (fn: any) => fn,
}));

vi.mock('@/lib/supabase/server', () => ({
  createSupabaseServerClient: vi.fn(() => ({ fakeSupabase: true })),
}));

vi.mock('@/modules/auth/contexto-peticion', () => ({
  consultarContextoSesion: vi.fn(),
}));

vi.mock('@/modules/paises/contexto', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/modules/paises/contexto')>();
  return {
    ...actual,
    seleccionarPaisActivo: vi.fn(),
  };
});

import { onRequest } from './middleware';
import { consultarContextoSesion } from '@/modules/auth/contexto-peticion';
import { seleccionarPaisActivo, PAIS_ACTIVO_COOKIE } from '@/modules/paises/contexto';

const consultarSesionMock = vi.mocked(consultarContextoSesion);
const seleccionarPaisMock = vi.mocked(seleccionarPaisActivo);

function crearContexto({
  pathname = '/',
  method = 'GET',
  isPrerendered = false,
  cookiePais = undefined as string | undefined,
} = {}) {
  const cookiesMap = new Map<string, any>();
  if (cookiePais) {
    cookiesMap.set(PAIS_ACTIVO_COOKIE, { value: cookiePais });
  }

  const cookies = {
    get: vi.fn((key: string) => cookiesMap.get(key)),
    set: vi.fn((key: string, value: any, options: any) => {
      cookiesMap.set(key, { value, options });
    }),
    delete: vi.fn((_key: string, _options?: any) => {
      cookiesMap.delete(_key);
    }),
  };

  const locals: Record<string, any> = {};
  const url = new URL(`https://fge.test${pathname}`);
  const request = new Request(url.toString(), { method });
  const redirect = vi.fn((destino: string) => {
    return new Response(null, {
      status: 302,
      headers: { Location: destino },
    });
  });

  return {
    context: {
      request,
      cookies,
      url,
      redirect,
      locals,
      isPrerendered,
    } as any,
    cookies,
    redirect,
    locals,
  };
}

describe('Middleware de sesión, redirecciones y respuestas privadas (src/middleware.ts)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('no ejecuta resolución de sesión ni toca cliente de Supabase si la ruta es prerenderizada', async () => {
    const { context } = crearContexto({ pathname: '/', isPrerendered: true });
    const respuestaProcesada = new Response('estatico');
    const next = vi.fn().mockResolvedValue(respuestaProcesada);

    const res = await onRequest(context, next);

    expect(next).toHaveBeenCalledTimes(1);
    expect(consultarSesionMock).not.toHaveBeenCalled();
    expect(res).toBe(respuestaProcesada);
  });

  it('si consultarContextoSesion arroja una excepción, marca sesionNoDisponible y trata al usuario como anónimo sin 500', async () => {
    consultarSesionMock.mockRejectedValueOnce(new Error('Supabase no responde'));
    const { context, locals } = crearContexto({ pathname: '/' });
    const next = vi.fn().mockResolvedValue(new Response('home'));

    const res = (await onRequest(context, next)) as Response;

    expect(locals.sesionNoDisponible).toBe(true);
    expect(locals.user).toBeNull();
    expect(locals.rol).toBeNull();
    expect(res.headers.get('Cache-Control')).toBe('no-store');
    expect(res.headers.get('X-Content-Type-Options')).toBe('nosniff');
  });

  it('para usuario anónimo intentando acceder a /app, redirige a login preservando la url de destino y respuesta no-store', async () => {
    consultarSesionMock.mockResolvedValueOnce({
      user: null,
      perfil: null,
      paises: [],
    });
    const { context, redirect } = crearContexto({ pathname: '/app/planes' });
    const next = vi.fn();

    const res = (await onRequest(context, next)) as Response;

    expect(next).not.toHaveBeenCalled();
    expect(redirect).toHaveBeenCalledWith('/login?redirect=%2Fapp%2Fplanes');
    expect(res.status).toBe(302);
    expect(res.headers.get('Location')).toBe('/login?redirect=%2Fapp%2Fplanes');
    expect(res.headers.get('Cache-Control')).toBe('no-store');
    expect(res.headers.get('X-Robots-Tag')).toBe('noindex, nofollow');
  });

  it('para un Administrador o Coordinador, sincroniza la cookie de país activo cuando hay país seleccionado', async () => {
    const paises = [{ id: 'cl', codigo: 'CL', nombre: 'Chile' }] as any;
    consultarSesionMock.mockResolvedValueOnce({
      user: { id: 'u-admin' } as any,
      perfil: { rol: 'administrador', pais_id: 'cl', activo: true } as any,
      paises,
    });
    seleccionarPaisMock.mockReturnValueOnce('cl');

    const { context, cookies, locals } = crearContexto({ pathname: '/app' });
    const next = vi.fn().mockResolvedValue(new Response('dashboard'));

    await onRequest(context, next);

    expect(locals.rol).toBe('administrador');
    expect(locals.paisActivoId).toBe('cl');
    expect(cookies.set).toHaveBeenCalledWith(
      PAIS_ACTIVO_COOKIE,
      'cl',
      expect.objectContaining({
        path: '/',
        httpOnly: true,
        sameSite: 'lax',
      })
    );
  });

  it('para Administrador sin país activo resultante, elimina la cookie de país activo', async () => {
    consultarSesionMock.mockResolvedValueOnce({
      user: { id: 'u-admin' } as any,
      perfil: { rol: 'administrador', pais_id: null, activo: true } as any,
      paises: [],
    });
    seleccionarPaisMock.mockReturnValueOnce(null);

    const { context, cookies, locals } = crearContexto({ pathname: '/app' });
    const next = vi.fn().mockResolvedValue(new Response('dashboard'));

    await onRequest(context, next);

    expect(locals.paisActivoId).toBeNull();
    expect(cookies.delete).toHaveBeenCalledWith(PAIS_ACTIVO_COOKIE, { path: '/' });
  });

  it('un Invitado no toca ni sincroniza la cookie de país activo (RF18)', async () => {
    consultarSesionMock.mockResolvedValueOnce({
      user: { id: 'u-invitado' } as any,
      perfil: { rol: 'invitado', pais_id: null, activo: true } as any,
      paises: [],
    });

    const { context, cookies, locals } = crearContexto({ pathname: '/app' });
    const next = vi.fn().mockResolvedValue(new Response('dashboard invitado'));

    await onRequest(context, next);

    expect(locals.rol).toBe('invitado');
    expect(seleccionarPaisMock).not.toHaveBeenCalled();
    expect(cookies.set).not.toHaveBeenCalled();
    expect(cookies.delete).not.toHaveBeenCalled();
  });

  it('redirige a /app a un Invitado que intenta acceder a rutas restringidas de personal (/app/actas)', async () => {
    consultarSesionMock.mockResolvedValueOnce({
      user: { id: 'u-invitado' } as any,
      perfil: { rol: 'invitado', pais_id: null, activo: true } as any,
      paises: [],
    });

    const { context, redirect } = crearContexto({ pathname: '/app/actas' });
    const next = vi.fn();

    const res = (await onRequest(context, next)) as Response;

    expect(next).not.toHaveBeenCalled();
    expect(redirect).toHaveBeenCalledWith('/app');
    expect(res.headers.get('Cache-Control')).toBe('no-store');
  });

  it('protege las respuestas ordinarias no redirigidas con cabeceras anti-caché e indexación privada', async () => {
    consultarSesionMock.mockResolvedValueOnce({
      user: null,
      perfil: null,
      paises: [],
    });
    const { context } = crearContexto({ pathname: '/' });
    const next = vi.fn().mockResolvedValue(new Response('<html>Inicio</html>', {
      status: 200,
      headers: { 'Content-Type': 'text/html' },
    }));

    const res = (await onRequest(context, next)) as Response;

    expect(res.status).toBe(200);
    expect(res.headers.get('Cache-Control')).toBe('no-store');
    expect(res.headers.get('CDN-Cache-Control')).toBe('no-store');
    expect(res.headers.get('Vercel-CDN-Cache-Control')).toBe('no-store');
    expect(res.headers.get('X-Robots-Tag')).toBe('noindex, nofollow');
    expect(res.headers.get('X-Content-Type-Options')).toBe('nosniff');
  });
});
