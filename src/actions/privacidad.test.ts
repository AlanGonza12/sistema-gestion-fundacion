import { describe, it, expect, vi } from 'vitest';
import { ActionError, type ActionAPIContext } from 'astro:actions';
import { ROLES } from '@/lib/constants';
import { privacidadActions } from './privacidad';

vi.mock('@/modules/privacidad/mutations', () => ({
  crearSolicitudPrivacidad: vi.fn().mockResolvedValue({ id: 'sol-1', version: 1 }),
  resolverSolicitudPrivacidad: vi.fn().mockResolvedValue({ id: 'sol-1', version: 2 }),
}));

describe('actions/privacidad — solicitudes de privacidad (RF64, RF65)', () => {
  const solInput = {
    tipo: 'acceso' as const,
    solicitante: 'Pedro Pascal',
    datosAfectados: 'nombre y correo',
    detalle: 'Detalle de la solicitud',
    paisId: null,
    responsableId: null,
  };

  it('rechaza datos inválidos antes de ejecutar la acción', () => {
    const accion = privacidadActions.crear as unknown as { input: { safeParse: (valor: unknown) => { success: boolean } } };
    expect(accion.input.safeParse({ tipo: 'desconocido', solicitante: '' }).success).toBe(false);
  });

  it('rechaza si no hay usuario en sesión', async () => {
    const ctx = { locals: { user: null } } as unknown as ActionAPIContext;
    await expect((privacidadActions.crear as unknown as { handler: Function }).handler(solInput, ctx))
      .rejects.toThrow(ActionError);
  });

  it('rechaza si el usuario es Invitado', async () => {
    const ctx = { locals: { user: { id: 'inv-1' }, rol: ROLES.INVITADO } } as unknown as ActionAPIContext;
    await expect((privacidadActions.crear as unknown as { handler: Function }).handler(solInput, ctx))
      .rejects.toThrow(ActionError);
  });

  it('permite crear y resolver solicitud con cuenta interna', async () => {
    const ctx = { locals: { user: { id: 'coord-1' }, rol: ROLES.COORDINADOR, supabase: {} } } as unknown as ActionAPIContext;
    const resCrear = await (privacidadActions.crear as unknown as { handler: Function }).handler(solInput, ctx);
    const resResolver = await (privacidadActions.resolver as unknown as { handler: Function }).handler({
      id: '00000000-0000-0000-0000-000000000001',
      version: 1,
      estado: 'resuelta' as const,
      resolucion: 'Entregado',
      responsableId: '00000000-0000-0000-0000-000000000002',
    }, ctx);

    expect(resCrear).toEqual({ id: 'sol-1', version: 1 });
    expect(resResolver).toEqual({ id: 'sol-1', version: 2 });
  });
});
