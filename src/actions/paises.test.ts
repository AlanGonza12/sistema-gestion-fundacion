import { describe, it, expect, vi } from 'vitest';
import { ActionError, type ActionAPIContext } from 'astro:actions';
import { ROLES } from '@/lib/constants';
import { paisesActions } from './paises';

vi.mock('@/modules/paises/mutations', () => ({
  crearPais: vi.fn().mockResolvedValue({ id: 'nuevo-pais' }),
  modificarPais: vi.fn().mockResolvedValue({ id: 'pais-1' }),
  cambiarEstadoPais: vi.fn().mockResolvedValue({ id: 'pais-1', activo: false }),
}));

describe('actions/paises — operaciones de Administrador (RF04)', () => {
  const paisInput = {
    nombre: 'Paraguay',
    codigo: 'PY',
    codigoTelefonico: '+595',
    zonaHoraria: 'America/Asuncion',
  };

  it('rechaza crear si no es Administrador', async () => {
    const ctx = { locals: { user: { id: 'u1' }, rol: ROLES.COORDINADOR } } as unknown as ActionAPIContext;
    await expect((paisesActions.crear as unknown as { handler: Function }).handler(paisInput, ctx))
      .rejects.toThrow(ActionError);
  });

  it('permite crear país como Administrador', async () => {
    const ctx = { locals: { user: { id: 'admin-1' }, rol: ROLES.ADMINISTRADOR, supabase: {} } } as unknown as ActionAPIContext;
    const res = await (paisesActions.crear as unknown as { handler: Function }).handler(paisInput, ctx);
    expect(res).toEqual({ id: 'nuevo-pais' });
  });

  it('permite modificar y cambiar estado', async () => {
    const ctx = { locals: { user: { id: 'admin-1' }, rol: ROLES.ADMINISTRADOR, supabase: {} } } as unknown as ActionAPIContext;
    const resMod = await (paisesActions.modificar as unknown as { handler: Function }).handler({
      id: '00000000-0000-0000-0000-000000000001',
      ...paisInput,
    }, ctx);
    const resEst = await (paisesActions.cambiarEstado as unknown as { handler: Function }).handler({
      id: '00000000-0000-0000-0000-000000000001',
      activo: false,
    }, ctx);

    expect(resMod).toEqual({ id: 'pais-1' });
    expect(resEst).toEqual({ id: 'pais-1', activo: false });
  });
});
