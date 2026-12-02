import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { registrarCotizacionCarritoHttp, registrarCotizacionHttp, type ContextoCotizaciones } from './http';

const dobles = vi.hoisted(() => ({
  crearSolicitud: vi.fn(), crearCarrito: vi.fn(), enviar: vi.fn(), enviarAcuse: vi.fn(),
}));
vi.mock('@/lib/supabase/publico', () => ({ crearClientePublico: () => ({}) }));
vi.mock('./persistencia', () => ({
  crearSolicitudCotizacion: dobles.crearSolicitud, crearSolicitudCarrito: dobles.crearCarrito, actualizarCotizacion: vi.fn(),
}));
vi.mock('./correo', () => ({ crearCorreoCotizaciones: () => ({ enviar: dobles.enviar, enviarAcuse: dobles.enviarAcuse }) }));

const id = '11111111-1111-4111-8111-111111111111';
const contacto = { paisId: id, remitenteNombre: 'Ana', remitenteEmail: 'ANA@example.org', mensaje: 'Solicitud ficticia' };
const casos = [
  { nombre: 'solicitud directa', registrar: registrarCotizacionHttp, entrada: { ...contacto, producto: 'Raciones', cantidadEstimada: 2 } },
  { nombre: 'carrito', registrar: registrarCotizacionCarritoHttp, entrada: { ...contacto, items: [{ productoId: id, cantidad: 2 }] } },
];
function contexto(origin = 'http://localhost:4321'): ContextoCotizaciones {
  const url = new URL('http://localhost:4321/cotizacion/solicitud');
  return { url, request: new Request(url, { method: 'POST', headers: { origin } }) } as ContextoCotizaciones;
}

beforeEach(() => {
  vi.resetAllMocks();
  dobles.crearSolicitud.mockResolvedValue({ id, paisCodigo: 'CL' });
  dobles.crearCarrito.mockResolvedValue({ id, paisCodigo: 'CL', resumen: 'Raciones', cantidad: 2 });
  dobles.enviar.mockResolvedValue({ id: 'aviso-ficticio' });
  dobles.enviarAcuse.mockResolvedValue({ id: 'acuse-ficticio' });
  vi.stubEnv('RESEND_API_KEY', 'clave-ficticia');
  vi.stubEnv('EMAIL_FROM', 'fge@example.org');
  vi.stubEnv('COTIZACIONES_DESTINATARIOS', '{"CL":"coordinacion@example.org"}');
});
afterEach(() => vi.unstubAllEnvs());

describe.each(casos)('correos después de registrar $nombre', ({ registrar, entrada }) => {
  it('guarda primero y envía cada correo a su destinatario, sin crear sesión', async () => {
    const ctx = contexto();
    const resultado = await registrar(ctx, entrada);
    expect(resultado).toEqual({ ok: true, id, estadoCorreo: 'enviado', estadoAcuse: 'enviado' });
    expect(dobles.enviar).toHaveBeenCalledWith({
      destinatario: 'coordinacion@example.org',
      solicitud: expect.objectContaining({ id, remitenteEmail: 'ana@example.org', producto: 'Raciones', cantidadEstimada: 2 }),
    });
    expect(dobles.enviarAcuse).toHaveBeenCalledWith(expect.objectContaining({ id, remitenteEmail: 'ana@example.org' }));
    const creacion = [...dobles.crearSolicitud.mock.invocationCallOrder, ...dobles.crearCarrito.mock.invocationCallOrder][0];
    expect(creacion).toBeLessThan(dobles.enviar.mock.invocationCallOrder[0]);
    expect(creacion).toBeLessThan(dobles.enviarAcuse.mock.invocationCallOrder[0]);
  });

  it('confirma el registro y el acuse aunque falle el aviso al equipo', async () => {
    dobles.enviar.mockRejectedValue(new Error('Fallo ficticio'));
    await expect(registrar(contexto(), entrada)).resolves.toEqual({ ok: true, id, estadoCorreo: 'fallido', estadoAcuse: 'enviado' });
  });

  it('confirma el registro y el aviso aunque falle el acuse', async () => {
    dobles.enviarAcuse.mockRejectedValue(new Error('Fallo ficticio'));
    await expect(registrar(contexto(), entrada)).resolves.toEqual({ ok: true, id, estadoCorreo: 'enviado', estadoAcuse: 'fallido' });
  });

  it('conserva la referencia si fallan ambos correos', async () => {
    dobles.enviar.mockRejectedValue(new Error('Fallo ficticio'));
    dobles.enviarAcuse.mockRejectedValue(new Error('Fallo ficticio'));
    await expect(registrar(contexto(), entrada)).resolves.toEqual({ ok: true, id, estadoCorreo: 'fallido', estadoAcuse: 'fallido' });
  });

  it.each(['RESEND_API_KEY', 'EMAIL_FROM'])('registra sin intentar correos si falta %s', async (variable) => {
    vi.stubEnv(variable, '');
    await expect(registrar(contexto(), entrada)).resolves.toEqual({ ok: true, id, estadoCorreo: 'no_configurado', estadoAcuse: 'no_configurado' });
    expect(dobles.enviar).not.toHaveBeenCalled();
    expect(dobles.enviarAcuse).not.toHaveBeenCalled();
  });

  it.each(['{}', 'JSON inválido', '{"CL":42}'])('envía el acuse aunque no exista un destinatario válido del país', async (mapa) => {
    vi.stubEnv('COTIZACIONES_DESTINATARIOS', mapa);
    await expect(registrar(contexto(), entrada)).resolves.toEqual({ ok: true, id, estadoCorreo: 'no_configurado', estadoAcuse: 'enviado' });
    expect(dobles.enviar).not.toHaveBeenCalled();
  });

  it('no envía correos si falla el registro', async () => {
    dobles.crearSolicitud.mockRejectedValue(new Error('Fallo ficticio de registro'));
    dobles.crearCarrito.mockRejectedValue(new Error('Fallo ficticio de registro'));
    await expect(registrar(contexto(), entrada)).rejects.toThrow('Fallo ficticio de registro');
    expect(dobles.enviar).not.toHaveBeenCalled();
    expect(dobles.enviarAcuse).not.toHaveBeenCalled();
  });

  it('rechaza peticiones de otro origen antes de registrar o enviar', async () => {
    await expect(registrar(contexto('https://ajeno.example.org'), entrada)).rejects.toMatchObject({ status: 403 });
    expect(dobles.crearSolicitud).not.toHaveBeenCalled();
    expect(dobles.crearCarrito).not.toHaveBeenCalled();
    expect(dobles.enviar).not.toHaveBeenCalled();
    expect(dobles.enviarAcuse).not.toHaveBeenCalled();
  });
});
