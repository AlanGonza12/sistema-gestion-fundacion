import { describe, it, expect, vi } from 'vitest';
import { ActionError, type ActionAPIContext } from 'astro:actions';
import { ROLES } from '@/lib/constants';
import { accionesActions } from './acciones';

vi.mock('@/modules/acciones/mutations', () => ({
  crearAccion: vi.fn().mockResolvedValue('accion-uuid-1'),
  actualizarAccion: vi.fn().mockResolvedValue(3),
}));

describe('actions/acciones — crear y actualizar', () => {
  const inputAccion = {
    planId: '00000000-0000-0000-0000-000000000001',
    titulo: 'Acción comunitaria',
    descripcion: 'Descripción',
    fechaInicio: '2026-11-01',
    fechaTerminoEstimada: '2026-12-01',
    responsableId: '00000000-0000-0000-0000-000000000002',
    lineaAccionId: null,
  };

  it('rechaza si no hay usuario en sesión', async () => {
    const ctx = { locals: { user: null } } as unknown as ActionAPIContext;
    await expect((accionesActions.crear as unknown as { handler: Function }).handler(inputAccion, ctx))
      .rejects.toThrow(ActionError);
  });

  it('rechaza si el rol no es interno (ej. invitado)', async () => {
    const ctx = { locals: { user: { id: 'inv-1' }, rol: ROLES.INVITADO } } as unknown as ActionAPIContext;
    await expect((accionesActions.crear as unknown as { handler: Function }).handler(inputAccion, ctx))
      .rejects.toThrow(ActionError);
  });

  it('permite crear acción con cuenta de Coordinador', async () => {
    const ctx = { locals: { user: { id: 'coord-1' }, rol: ROLES.COORDINADOR, supabase: {} } } as unknown as ActionAPIContext;
    const res = await (accionesActions.crear as unknown as { handler: Function }).handler(inputAccion, ctx);
    expect(res).toEqual({ id: 'accion-uuid-1' });
  });

  it('permite actualizar acción y devuelve nueva versión', async () => {
    const ctx = { locals: { user: { id: 'admin-1' }, rol: ROLES.ADMINISTRADOR, supabase: {} } } as unknown as ActionAPIContext;
    const res = await (accionesActions.actualizar as unknown as { handler: Function }).handler({
      id: '00000000-0000-0000-0000-000000000005',
      version: 2,
      ...inputAccion,
    }, ctx);
    expect(res).toEqual({ ok: true, version: 3 });
  });
});
