import { describe, it, expect, vi } from 'vitest';
import { ActionError, type ActionAPIContext } from 'astro:actions';
import { ROLES } from '@/lib/constants';
import { indicadoresActions } from './indicadores';

vi.mock('@/modules/indicadores/mutations', () => ({
  asociarIndicador: vi.fn().mockResolvedValue('ind-asoc-1'),
  actualizarResultadoIndicador: vi.fn().mockResolvedValue('ind-asoc-1'),
  quitarIndicador: vi.fn().mockResolvedValue(undefined),
}));

describe('actions/indicadores — catálogo e indicadores (RF49-RF51)', () => {
  const asocInput = {
    planId: '00000000-0000-0000-0000-000000000001',
    indicadorId: '00000000-0000-0000-0000-000000000002',
    meta: 100,
  };

  it('rechaza asociar si no hay usuario en sesión', async () => {
    const ctx = { locals: { user: null } } as unknown as ActionAPIContext;
    await expect((indicadoresActions.asociar as unknown as { handler: Function }).handler(asocInput, ctx))
      .rejects.toThrow(ActionError);
  });

  it('rechaza si el usuario tiene rol Invitado', async () => {
    const ctx = { locals: { user: { id: 'inv-1' }, rol: ROLES.INVITADO } } as unknown as ActionAPIContext;
    await expect((indicadoresActions.asociar as unknown as { handler: Function }).handler(asocInput, ctx))
      .rejects.toThrow(ActionError);
  });

  it('permite asociar, actualizar resultado y quitar indicador con rol Coordinador', async () => {
    const ctx = { locals: { user: { id: 'coord-1' }, rol: ROLES.COORDINADOR, supabase: {} } } as unknown as ActionAPIContext;
    const resAsoc = await (indicadoresActions.asociar as unknown as { handler: Function }).handler(asocInput, ctx);
    const resRes = await (indicadoresActions.resultado as unknown as { handler: Function }).handler({
      id: '00000000-0000-0000-0000-000000000005',
      resultado: 80,
    }, ctx);
    const resQuit = await (indicadoresActions.quitar as unknown as { handler: Function }).handler({
      id: '00000000-0000-0000-0000-000000000005',
    }, ctx);

    expect(resAsoc).toBe('ind-asoc-1');
    expect(resRes).toBe('ind-asoc-1');
    expect(resQuit).toBeUndefined();
  });
});
