import { describe, it, expect, vi, afterEach, beforeEach } from 'vitest';
import {
  exigirOrigenCotizaciones,
  exigirGestionCotizaciones,
  presentarErrorCotizaciones,
  cabecerasCotizaciones,
  registrarCotizacionHttp,
  registrarCotizacionCarritoHttp,
  gestionarCotizacionHttp,
} from './http';
import { ErrorCotizaciones } from './errores';
import { z } from 'zod';

beforeEach(() => {
  vi.resetAllMocks();
  vi.stubEnv('RESEND_API_KEY', '');
  vi.stubEnv('EMAIL_FROM', '');
  vi.stubEnv('COTIZACIONES_DESTINATARIOS', '{}');
});

afterEach(() => vi.unstubAllEnvs());

/* ------------------------------------------------------------------ */
/* Mocks de dependencias externas                                      */
/* ------------------------------------------------------------------ */

vi.mock('@/lib/supabase/publico', () => ({
  crearClientePublico: vi.fn(() => ({})),
}));

const persistenciaMocks = vi.hoisted(() => ({
  crearSolicitudCotizacion: vi.fn(),
  crearSolicitudCarrito: vi.fn(),
  actualizarCotizacion: vi.fn(),
}));

vi.mock('./persistencia', () => persistenciaMocks);

// El correo se importa dinámicamente en el módulo; lo interceptamos vía vi.mock
const correoMock = vi.hoisted(() => ({ enviar: vi.fn(), enviarAcuse: vi.fn() }));
vi.mock('./correo', () => ({
  crearCorreoCotizaciones: vi.fn(() => correoMock),
}));

describe('cotizaciones/http (RF68, RF69)', () => {
  it('exigirOrigenCotizaciones valida método POST y coincidencia de origin', () => {
    const url = new URL('https://fge.cl/cotizar');
    const requestValida = new Request('https://fge.cl/cotizar', {
      method: 'POST',
      headers: { origin: 'https://fge.cl' },
    });

    expect(() => exigirOrigenCotizaciones({ request: requestValida, url })).not.toThrow();

    const requestGet = new Request('https://fge.cl/cotizar', { method: 'GET' });
    expect(() => exigirOrigenCotizaciones({ request: requestGet, url })).toThrow(ErrorCotizaciones);

    const requestDistintoOrigen = new Request('https://fge.cl/cotizar', {
      method: 'POST',
      headers: { origin: 'https://atacante.com' },
    });
    expect(() => exigirOrigenCotizaciones({ request: requestDistintoOrigen, url })).toThrow(ErrorCotizaciones);
  });

  it('exigirGestionCotizaciones exige sesión y rol administrador o coordinador', () => {
    expect(() => exigirGestionCotizaciones({ user: null } as any)).toThrow('Sesión requerida.');
    expect(() => exigirGestionCotizaciones({ user: { id: 'u1' }, rol: 'invitado' } as any)).toThrow(
      'No tienes permiso para gestionar cotizaciones.'
    );
    expect(() =>
      exigirGestionCotizaciones({ user: { id: 'u1' }, rol: 'coordinador' } as any)
    ).not.toThrow();
    expect(() =>
      exigirGestionCotizaciones({ user: { id: 'u1' }, rol: 'administrador' } as any)
    ).not.toThrow();
  });

  it('presentarErrorCotizaciones mapea ErrorCotizaciones, ZodError y genéricos', () => {
    const errCot = new ErrorCotizaciones('Mensaje cot', 400);
    expect(presentarErrorCotizaciones(errCot)).toEqual({ mensaje: 'Mensaje cot', status: 400 });

    const zodErr = new z.ZodError([{ code: 'custom', message: 'Campo inválido', path: ['correo'] }]);
    expect(presentarErrorCotizaciones(zodErr)).toEqual({ mensaje: 'Campo inválido', status: 400 });

    const genErr = new Error('Database down');
    expect(presentarErrorCotizaciones(genErr)).toEqual({
      mensaje: 'No se pudo completar la operación. Intenta más tarde.',
      status: 503,
    });
  });

  it('cabecerasCotizaciones fija Cache-Control no-store y directivas de seguridad', () => {
    const headers = new Headers();
    cabecerasCotizaciones(headers);
    expect(headers.get('Cache-Control')).toBe('no-store');
    expect(headers.get('Referrer-Policy')).toBe('same-origin');
    expect(headers.get('X-Robots-Tag')).toBe('noindex, nofollow');
  });
});

/* ------------------------------------------------------------------ */
/* registrarCotizacionHttp                                            */
/* ------------------------------------------------------------------ */

const URL_BASE = 'https://fge.cl';
const PAIS_ID = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';

function contextoValido() {
  return {
    request: new Request(`${URL_BASE}/cotizar`, {
      method: 'POST',
      headers: { origin: URL_BASE },
    }),
    url: new URL(`${URL_BASE}/cotizar`),
    cookies: {} as any,
    locals: {} as any,
  };
}

const solicitudBase = {
  paisId: PAIS_ID,
  remitenteNombre: 'Juan Cliente',
  remitenteEmail: 'juan@ejemplo.test',
  producto: 'Comida',
  mensaje: 'Necesito cotización de canastas',
  cantidadEstimada: null,
};

describe('registrarCotizacionHttp (RF86, RF88)', () => {
  it('rechaza solicitudes con origen incorrecto aunque el input sea válido', async () => {
    const ctx = {
      request: new Request(`${URL_BASE}/cotizar`, {
        method: 'POST',
        headers: { origin: 'https://atacante.com' },
      }),
      url: new URL(`${URL_BASE}/cotizar`),
      cookies: {} as any,
      locals: {} as any,
    };
    await expect(registrarCotizacionHttp(ctx, solicitudBase))
      .rejects.toBeInstanceOf(ErrorCotizaciones);
  });

  it('rechaza cuando el input no tiene los campos requeridos (Zod)', async () => {
    persistenciaMocks.crearSolicitudCotizacion.mockResolvedValue({ id: 'cot-1', paisCodigo: 'CL' });
    const ctx = contextoValido();
    await expect(registrarCotizacionHttp(ctx, { paisId: 'no-es-uuid' }))
      .rejects.toThrow();
  });

  it('crea la solicitud y devuelve ok sin enviar correo si no hay destinatario configurado', async () => {
    persistenciaMocks.crearSolicitudCotizacion.mockResolvedValue({ id: 'cot-1', paisCodigo: 'XX' });
    vi.stubEnv('COTIZACIONES_DESTINATARIOS', '{}');
    const ctx = contextoValido();
    const res = await registrarCotizacionHttp(ctx, solicitudBase);
    expect(res.ok).toBe(true);
    expect(res.estadoCorreo).toBe('no_configurado');
    expect(correoMock.enviar).not.toHaveBeenCalled();
  });

  it('marca estadoCorreo=enviado cuando hay destinatario, RESEND_API_KEY y EMAIL_FROM', async () => {
    persistenciaMocks.crearSolicitudCotizacion.mockResolvedValue({ id: 'cot-2', paisCodigo: 'CL' });
    correoMock.enviar.mockResolvedValue({ id: 'email-1' });
    vi.stubEnv('COTIZACIONES_DESTINATARIOS', JSON.stringify({ CL: 'coord@fge.cl' }));
    vi.stubEnv('RESEND_API_KEY', 'test-key');
    vi.stubEnv('EMAIL_FROM', 'no-reply@fge.cl');
    const ctx = contextoValido();
    const res = await registrarCotizacionHttp(ctx, solicitudBase);
    expect(res.ok).toBe(true);
    expect(res.estadoCorreo).toBe('enviado');
  });

  it('marca estadoCorreo=fallido cuando el envío de correo lanza error', async () => {
    persistenciaMocks.crearSolicitudCotizacion.mockResolvedValue({ id: 'cot-3', paisCodigo: 'CL' });
    correoMock.enviar.mockRejectedValue(new Error('SMTP error'));
    vi.stubEnv('COTIZACIONES_DESTINATARIOS', JSON.stringify({ CL: 'coord@fge.cl' }));
    vi.stubEnv('RESEND_API_KEY', 'test-key');
    vi.stubEnv('EMAIL_FROM', 'no-reply@fge.cl');
    const ctx = contextoValido();
    const res = await registrarCotizacionHttp(ctx, solicitudBase);
    // El correo falla, pero la cotización ya fue creada
    expect(res.ok).toBe(true);
    expect(res.estadoCorreo).toBe('fallido');
  });
});

/* ------------------------------------------------------------------ */
/* gestionarCotizacionHttp                                            */
/* ------------------------------------------------------------------ */

describe('gestionarCotizacionHttp (RF100)', () => {
  it('rechaza cuando el usuario no tiene sesión', async () => {
    const ctx = {
      ...contextoValido(),
      locals: { user: null, rol: null } as any,
    };
    await expect(gestionarCotizacionHttp(ctx, { cotizacionId: PAIS_ID, estado: 'en_gestion' }))
      .rejects.toBeInstanceOf(ErrorCotizaciones);
  });

  it('rechaza cuando el rol es invitado', async () => {
    const ctx = {
      ...contextoValido(),
      locals: { user: { id: 'u1' }, rol: 'invitado', supabase: {} } as any,
    };
    await expect(gestionarCotizacionHttp(ctx, { cotizacionId: PAIS_ID, estado: 'en_gestion' }))
      .rejects.toBeInstanceOf(ErrorCotizaciones);
  });

  it('actualiza el estado cuando el rol es coordinador', async () => {
    const datos = { id: PAIS_ID, estado: 'en_gestion' };
    persistenciaMocks.actualizarCotizacion.mockResolvedValue(datos);
    const ctx = {
      ...contextoValido(),
      locals: { user: { id: 'u1' }, rol: 'coordinador', supabase: {} } as any,
    };
    const res = await gestionarCotizacionHttp(ctx, { cotizacionId: PAIS_ID, estado: 'en_gestion' });
    expect(res).toEqual(datos);
    expect(persistenciaMocks.actualizarCotizacion).toHaveBeenCalledWith(
      {},
      PAIS_ID,
      'en_gestion'
    );
  });

  it('rechaza estado inválido via Zod antes de llamar a Supabase', async () => {
    const ctx = {
      ...contextoValido(),
      locals: { user: { id: 'u1' }, rol: 'administrador', supabase: {} } as any,
    };
    await expect(gestionarCotizacionHttp(ctx, { cotizacionId: PAIS_ID, estado: 'estado-inventado' }))
      .rejects.toThrow();
    expect(persistenciaMocks.actualizarCotizacion).not.toHaveBeenCalled();
  });
});
