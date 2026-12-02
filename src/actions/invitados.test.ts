import { describe, it, expect, vi } from 'vitest';
import { ActionError, type ActionAPIContext } from 'astro:actions';
import { invitadosActions } from './invitados';

vi.mock('@/modules/invitados/http', () => ({
  registrarSolicitudInvitadoHttp: vi.fn().mockImplementation((_ctx, input) => {
    if (input.email === 'error@test.cl') throw new Error('fallo');
    return Promise.resolve({ ok: true, id: 'sol-inv-1' });
  }),
  gestionarInvitadoHttp: vi.fn().mockResolvedValue({ ok: true }),
  consumirEnlaceInvitadoHttp: vi.fn().mockResolvedValue({ ok: true }),
  presentarErrorInvitados: vi.fn().mockReturnValue({ status: 403, mensaje: 'Acceso no autorizado' }),
}));

describe('actions/invitados — acceso de invitados (RF09-RF12)', () => {
  it('registra solicitud de invitado correctamente', async () => {
    const ctx = { locals: {} } as unknown as ActionAPIContext;
    const res = await (invitadosActions.solicitar as unknown as { handler: Function }).handler({
      email: 'invitado@test.cl',
      nombre: 'Invitado Test',
      organizacionId: '00000000-0000-0000-0000-000000000001',
      motivo: 'Revisión institucional',
    }, ctx);
    expect(res).toEqual({ ok: true, id: 'sol-inv-1' });
  });

  it('captura errores y los convierte a ActionError con código correspondiente', async () => {
    const ctx = { locals: {} } as unknown as ActionAPIContext;
    await expect((invitadosActions.solicitar as unknown as { handler: Function }).handler({
      email: 'error@test.cl',
      nombre: 'Error',
      organizacionId: '00000000-0000-0000-0000-000000000001',
      motivo: 'Motivo',
    }, ctx)).rejects.toThrow(ActionError);
  });
});
