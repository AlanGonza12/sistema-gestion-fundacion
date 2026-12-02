import { describe, it, expect, vi } from 'vitest';
import { ActionError, type ActionAPIContext } from 'astro:actions';
import { ROLES } from '@/lib/constants';
import { coberturasActions } from './coberturas';

vi.mock('@/modules/coberturas-temporales/mutations', () => ({
  otorgarCobertura: vi.fn().mockResolvedValue({ id: 'cob-1' }),
  extenderCobertura: vi.fn().mockResolvedValue({ id: 'cob-1', fechaFin: '2026-12-31' }),
  revocarCobertura: vi.fn().mockResolvedValue({ id: 'cob-1', revocada: true }),
}));

describe('actions/coberturas — coberturas temporales (RF06, RF08)', () => {
  const otorgarInput = {
    usuarioId: '00000000-0000-0000-0000-000000000001',
    paisId: '00000000-0000-0000-0000-000000000002',
    fechaInicio: '2026-11-01',
    fechaFin: '2026-11-30',
    motivo: 'Cobertura por vacaciones',
  };

  it('rechaza otorgar si no es Administrador', async () => {
    const ctx = { locals: { user: { id: 'u1' }, rol: ROLES.COORDINADOR } } as unknown as ActionAPIContext;
    await expect((coberturasActions.otorgar as unknown as { handler: Function }).handler(otorgarInput, ctx))
      .rejects.toThrow(ActionError);
  });

  it('permite otorgar cobertura como Administrador', async () => {
    const ctx = { locals: { user: { id: 'admin-1' }, rol: ROLES.ADMINISTRADOR, supabase: {} } } as unknown as ActionAPIContext;
    const res = await (coberturasActions.otorgar as unknown as { handler: Function }).handler(otorgarInput, ctx);
    expect(res).toEqual({ id: 'cob-1' });
  });

  it('permite extender y revocar cobertura como Administrador', async () => {
    const ctx = { locals: { user: { id: 'admin-1' }, rol: ROLES.ADMINISTRADOR, supabase: {} } } as unknown as ActionAPIContext;
    const resExt = await (coberturasActions.extender as unknown as { handler: Function }).handler({
      id: '00000000-0000-0000-0000-000000000001',
      nuevaFechaFin: '2026-12-31',
      motivo: 'Extensión de plazo',
    }, ctx);
    const resRev = await (coberturasActions.revocar as unknown as { handler: Function }).handler({
      id: '00000000-0000-0000-0000-000000000001',
      motivo: 'Fin de requerimiento',
    }, ctx);

    expect(resExt).toEqual({ id: 'cob-1', fechaFin: '2026-12-31' });
    expect(resRev).toEqual({ id: 'cob-1', revocada: true });
  });
});
