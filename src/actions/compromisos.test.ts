import { describe, it, expect, vi } from 'vitest';
import { ActionError, type ActionAPIContext } from 'astro:actions';
import { ROLES } from '@/lib/constants';
import { compromisosActions } from './compromisos';

vi.mock('@/modules/compromisos/mutations', () => ({
  crearCompromiso: vi.fn().mockResolvedValue('comp-1'),
  actualizarCompromiso: vi.fn().mockResolvedValue({ id: 'comp-1', version: 2 }),
  cambiarEstadoCompromiso: vi.fn().mockResolvedValue({ id: 'comp-1', estado: 'cumplido', version: 3 }),
}));

describe('actions/compromisos — gestión interna (RF43-RF45)', () => {
  const compInput = {
    planId: '00000000-0000-0000-0000-000000000001',
    titulo: 'Compromiso de entrega',
    descripcion: 'Detalle del compromiso',
    fechaLimite: '2026-12-01',
    responsableId: '00000000-0000-0000-0000-000000000002',
  };

  it('rechaza si no hay usuario en sesión', async () => {
    const ctx = { locals: { user: null } } as unknown as ActionAPIContext;
    await expect((compromisosActions.crear as unknown as { handler: Function }).handler(compInput, ctx))
      .rejects.toThrow(ActionError);
  });

  it('rechaza si el usuario es Invitado', async () => {
    const ctx = { locals: { user: { id: 'inv-1' }, rol: ROLES.INVITADO } } as unknown as ActionAPIContext;
    await expect((compromisosActions.crear as unknown as { handler: Function }).handler(compInput, ctx))
      .rejects.toThrow(ActionError);
  });

  it('permite crear y actualizar compromiso', async () => {
    const ctx = { locals: { user: { id: 'coord-1' }, rol: ROLES.COORDINADOR, supabase: {} } } as unknown as ActionAPIContext;
    const resCrear = await (compromisosActions.crear as unknown as { handler: Function }).handler(compInput, ctx);
    const resAct = await (compromisosActions.actualizar as unknown as { handler: Function }).handler({
      id: '00000000-0000-0000-0000-000000000001',
      version: 1,
      ...compInput,
    }, ctx);
    expect(resCrear).toBe('comp-1');
    expect(resAct).toEqual({ id: 'comp-1', version: 2 });
  });

  it('permite cambiar estado del compromiso', async () => {
    const ctx = { locals: { user: { id: 'coord-1' }, rol: ROLES.COORDINADOR, supabase: {} } } as unknown as ActionAPIContext;
    const resEst = await (compromisosActions.cambiarEstado as unknown as { handler: Function }).handler({
      id: '00000000-0000-0000-0000-000000000001',
      version: 2,
      estado: 'cumplido',
    }, ctx);
    expect(resEst).toEqual({ id: 'comp-1', estado: 'cumplido', version: 3 });
  });
});
