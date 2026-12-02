import { beforeEach, describe, expect, it, vi } from 'vitest';
import { contenidoAcuseCotizacion, contenidoCorreoCotizacion, crearCorreoCotizaciones } from './correo';

const { enviar } = vi.hoisted(() => ({ enviar: vi.fn() }));
vi.mock('resend', () => ({ Resend: class { emails = { send: enviar }; } }));

const solicitud = {
  id: 'referencia-ficticia', remitenteNombre: 'Ana', remitenteEmail: 'ana@example.org',
  producto: 'Raciones', mensaje: 'Detalle privado', cantidadEstimada: 3,
};

beforeEach(() => { enviar.mockReset().mockResolvedValue({ data: { id: 'correo-ficticio' }, error: null }); });

describe('correo de cotización', () => {
  it('incluye trazabilidad de la solicitud y no expone secretos', () => {
    const contenido = contenidoCorreoCotizacion({ id: 'abc', remitenteNombre: 'Ana', remitenteEmail: 'ana@example.org', producto: 'Raciones', mensaje: 'Detalle', cantidadEstimada: null });
    expect(contenido.subject).toContain('Raciones'); expect(contenido.text).toContain('abc'); expect(contenido.text).toContain('ana@example.org'); expect(contenido.text).not.toContain('service_role');
  });

  it('el acuse identifica la solicitud y no incluye el mensaje privado ni contactos internos', () => {
    const contenido = contenidoAcuseCotizacion(solicitud);
    expect(contenido.subject).toBe('Recibimos tu solicitud de cotización · FGE');
    expect(contenido.text).toContain('Hola, Ana.');
    expect(contenido.text).toContain('Referencia: referencia-ficticia');
    expect(contenido.text).toContain('Productos o servicios: Raciones');
    expect(contenido.text).not.toContain(solicitud.mensaje);
  });

  it('envía mensajes separados con destinatarios y claves de idempotencia propios', async () => {
    const correo = crearCorreoCotizaciones('clave-ficticia', 'FGE <fge@example.org>');
    await correo.enviar({ destinatario: 'coordinacion@example.org', solicitud });
    await correo.enviarAcuse(solicitud);
    expect(enviar).toHaveBeenNthCalledWith(1, {
      from: 'FGE <fge@example.org>', to: 'coordinacion@example.org', ...contenidoCorreoCotizacion(solicitud),
    }, { idempotencyKey: 'cotizaciones/referencia-ficticia' });
    expect(enviar).toHaveBeenNthCalledWith(2, {
      from: 'FGE <fge@example.org>', to: 'ana@example.org', ...contenidoAcuseCotizacion(solicitud),
    }, { idempotencyKey: 'cotizaciones/referencia-ficticia/acuse' });
  });

  it.each([[undefined, 'fge@example.org'], ['clave-ficticia', undefined]])('no contacta al proveedor sin configuración completa', async (clave, remitente) => {
    const correo = crearCorreoCotizaciones(clave, remitente);
    await expect(correo.enviarAcuse(solicitud)).rejects.toMatchObject({ status: 503 });
    expect(enviar).not.toHaveBeenCalled();
  });

  it.each([{ data: null, error: { message: 'fallo interno' } }, { data: null, error: null }])('rechaza un acuse que el proveedor no confirmó', async (respuesta) => {
    enviar.mockResolvedValue(respuesta);
    await expect(crearCorreoCotizaciones('clave-ficticia', 'fge@example.org').enviarAcuse(solicitud))
      .rejects.toMatchObject({ status: 503, message: 'No se pudo enviar el correo.' });
  });
  it('lanza ErrorCotizaciones si falta apiKey o remitente', async () => {
    const cliente = crearCorreoCotizaciones(undefined, 'contacto@fge.cl');
    await expect(
      cliente.enviar({
        destinatario: 'ventas@fge.cl',
        solicitud: {
          id: '1',
          remitenteNombre: 'Ana',
          remitenteEmail: 'ana@org.cl',
          producto: 'Talleres',
          mensaje: 'Info',
          cantidadEstimada: 10,
        },
      })
    ).rejects.toThrow('El correo no está configurado.');
  });

  it('envía correo mediante Resend con idempotencia', async () => {
    enviar.mockResolvedValue({ data: { id: 'email-resend-1' }, error: null });

    const cliente = crearCorreoCotizaciones('api_key_123', 'contacto@fge.cl');
    const res = await cliente.enviar({
      destinatario: 'ventas@fge.cl',
      solicitud: {
        id: 'cot-99',
        remitenteNombre: 'Carlos',
        remitenteEmail: 'carlos@org.cl',
        producto: 'Módulos',
        mensaje: 'Consulta',
        cantidadEstimada: 5,
      },
    });

    expect(res).toEqual({ id: 'email-resend-1' });
    expect(enviar).toHaveBeenCalledWith(
      expect.objectContaining({
        from: 'contacto@fge.cl',
        to: 'ventas@fge.cl',
      }),
      { idempotencyKey: 'cotizaciones/cot-99' }
    );
  });
});
