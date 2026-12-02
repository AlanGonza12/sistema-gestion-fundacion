import { describe, it, expect, vi } from 'vitest';
import { POST } from './salir';
import { COOKIE_INVITADO } from '@/modules/invitados/secretos';

vi.mock('@/modules/invitados/http', () => ({
  exigirOrigenInvitados: vi.fn(),
  presentarErrorInvitados: vi.fn((err: any) => ({
    mensaje: err.message || 'Error',
    status: err.status || 500,
  })),
}));

vi.mock('@/modules/invitados/persistencia', () => ({
  crearClienteInvitados: vi.fn().mockReturnValue({
    rpc: vi.fn().mockReturnValue('rpc_promise'),
  }),
  resultadoRpcInvitados: vi.fn().mockResolvedValue(true),
}));

describe('pages/invitado/salir', () => {
  it('elimina la cookie de invitado y redirige a /solicitar-acceso', async () => {
    const cookies = {
      get: vi.fn().mockReturnValue({ value: 'a'.repeat(64) }),
      delete: vi.fn(),
    };
    const redirect = vi.fn().mockReturnValue(new Response(null, { status: 303 }));

    const res = await (POST as Function)({
      cookies,
      redirect,
      request: new Request('https://fge.test/invitado/salir', { method: 'POST' }),
    });

    expect(cookies.delete).toHaveBeenCalledWith(COOKIE_INVITADO, { path: '/invitado' });
    expect(redirect).toHaveBeenCalledWith('/solicitar-acceso', 303);
    expect(res.status).toBe(303);
  });
});
