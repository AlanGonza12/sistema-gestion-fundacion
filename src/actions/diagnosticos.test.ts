import { describe, it, expect, vi } from 'vitest';
import { ActionError, type ActionAPIContext } from 'astro:actions';
import { ROLES } from '@/lib/constants';
import { diagnosticosActions } from './diagnosticos';

vi.mock('@/modules/diagnosticos/mutations', () => ({
  guardarDiagnostico: vi.fn().mockResolvedValue(undefined),
}));

describe('actions/diagnosticos — diagnóstico de organizaciones (RF27, RF28)', () => {
  const diagInput = {
    organizacionId: '00000000-0000-0000-0000-000000000001',
    comedor: true,
    raciones: 150,
    periodicidadRaciones: 'diaria',
    observaciones: 'Sin novedades',
  };

  it('rechaza si no hay usuario en sesión', async () => {
    const ctx = { locals: { user: null } } as unknown as ActionAPIContext;
    await expect((diagnosticosActions.guardar as unknown as { handler: Function }).handler(diagInput, ctx))
      .rejects.toThrow(ActionError);
  });

  it('rechaza si el usuario es Invitado', async () => {
    const ctx = { locals: { user: { id: 'inv-1' }, rol: ROLES.INVITADO } } as unknown as ActionAPIContext;
    await expect((diagnosticosActions.guardar as unknown as { handler: Function }).handler(diagInput, ctx))
      .rejects.toThrow(ActionError);
  });

  it('guarda diagnóstico exitosamente con rol interno', async () => {
    const ctx = { locals: { user: { id: 'coord-1' }, rol: ROLES.COORDINADOR, supabase: {} } } as unknown as ActionAPIContext;
    const res = await (diagnosticosActions.guardar as unknown as { handler: Function }).handler(diagInput, ctx);
    expect(res).toEqual({ ok: true });
  });
});
