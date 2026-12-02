import { describe, it, expect, vi } from 'vitest';
import { ActionError, type ActionAPIContext } from 'astro:actions';
import { cotizacionesActions } from './cotizaciones';

vi.mock('@/modules/cotizaciones/http', () => ({
  registrarCotizacionHttp: vi.fn().mockImplementation((_ctx, input) => {
    if (input.email === 'error@test.cl') throw new Error('fallo');
    return Promise.resolve({ ok: true });
  }),
  registrarCotizacionCarritoHttp: vi.fn().mockResolvedValue({ ok: true }),
  gestionarCotizacionHttp: vi.fn().mockResolvedValue({ ok: true }),
  presentarErrorCotizaciones: vi.fn().mockReturnValue({ status: 400, mensaje: 'Error al cotizar' }),
}));

describe('actions/cotizaciones — solicitudes de cotización', () => {
  const inputCot = {
    email: 'contacto@org.cl',
    nombre: 'Contacto',
    organizacion: 'Org',
    paisId: '00000000-0000-0000-0000-000000000001',
    mensaje: 'Consulta',
  };

  it('procesa solicitud de cotización exitosamente', async () => {
    const ctx = { locals: {} } as unknown as ActionAPIContext;
    const res = await (cotizacionesActions.solicitar as unknown as { handler: Function }).handler(inputCot, ctx);
    expect(res).toEqual({ ok: true });
  });

  it('captura errores y los convierte en ActionError', async () => {
    const ctx = { locals: {} } as unknown as ActionAPIContext;
    await expect((cotizacionesActions.solicitar as unknown as { handler: Function }).handler({
      ...inputCot,
      email: 'error@test.cl',
    }, ctx)).rejects.toThrow(ActionError);
  });
});
