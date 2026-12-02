import { describe, it, expect, vi } from 'vitest';
import { ActionError, type ActionAPIContext } from 'astro:actions';
import { ROLES } from '@/lib/constants';
import { actasActions } from './actas';

vi.mock('@/modules/actas/mutations', () => ({
  crearActa: vi.fn().mockResolvedValue({ id: 'acta-uuid-1' }),
  actualizarActa: vi.fn().mockResolvedValue({ id: 'acta-uuid-1' }),
}));

describe('actions/actas — seguridad y mutaciones (RF41, RF42)', () => {
  const actaInput = {
    plan_id: '00000000-0000-0000-0000-000000000001',
    fecha: '2026-11-01',
    temas_tratados: 'Reunión de coordinación',
    acuerdos_generales: 'Acuerdos tomados',
    asistentes_internos: [],
    asistentes_externos: [],
  };

  it('rechaza si no hay usuario autenticado', async () => {
    const ctx = { locals: { user: null } } as unknown as ActionAPIContext;
    await expect((actasActions.crear as unknown as { handler: Function }).handler(actaInput, ctx))
      .rejects.toThrow(ActionError);
  });

  it('rechaza si el usuario tiene rol invitado', async () => {
    const ctx = { locals: { user: { id: 'inv-1' }, rol: ROLES.INVITADO } } as unknown as ActionAPIContext;
    await expect((actasActions.crear as unknown as { handler: Function }).handler(actaInput, ctx))
      .rejects.toThrow(ActionError);
  });

  it('permite crear acta con rol Coordinador', async () => {
    const ctx = { locals: { user: { id: 'coord-1' }, rol: ROLES.COORDINADOR, supabase: {} } } as unknown as ActionAPIContext;
    const res = await (actasActions.crear as unknown as { handler: Function }).handler(actaInput, ctx);
    expect(res).toEqual({ id: 'acta-uuid-1' });
  });

  it('permite actualizar acta con rol Administrador', async () => {
    const ctx = { locals: { user: { id: 'admin-1' }, rol: ROLES.ADMINISTRADOR, supabase: {} } } as unknown as ActionAPIContext;
    const res = await (actasActions.actualizar as unknown as { handler: Function }).handler({
      id: '00000000-0000-0000-0000-000000000001',
      version: 1,
      ...actaInput,
    }, ctx);
    expect(res).toEqual({ id: 'acta-uuid-1' });
  });
});
